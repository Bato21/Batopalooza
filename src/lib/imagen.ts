"use client";

/**
 * Las fotos salen del teléfono pesando varios MB. Subirlas tal cual llena el
 * bucket y hace que la grilla tarde una eternidad con datos móviles, así que
 * se reducen en el navegador antes de subirlas.
 *
 * De cada foto salen dos archivos: la grande para el visor a pantalla completa
 * y una miniatura para la grilla. Sin la miniatura, la grilla descargaría el
 * original de 400 KB para pintarlo a 120 px, y con 150 invitados eso se come
 * el egress del plan gratuito en una noche.
 *
 * Si el navegador no sabe decodificar el archivo (HEIC fuera de Safari, por
 * ejemplo), se sube el original sin miniatura: el bucket acepta HEIC igual.
 */

const MAX_LADO = 1600;
/** WebP rinde más que JPEG a igual número, así que 0.80 se ve como el 0.82 de antes. */
const CALIDAD = 0.8;

/** La grilla las pinta a ~160 px; 480 cubre pantallas de 3x. */
const MAX_LADO_MINIATURA = 480;

/**
 * Escalera de calidad de la miniatura. Se baja solo si el archivo no cabe en
 * el tope: una foto con mucho detalle se disparaba a 60 KB con calidad fija.
 */
const CALIDADES_MINIATURA = [0.72, 0.6, 0.5];
const MAX_BYTES_MINIATURA = 30 * 1024;

/** Bajo esto no vale la pena recomprimir la grande. */
const YA_ES_LIVIANA = 400 * 1024;

function nombreBase(nombre: string, sufijo: string): string {
  const base = nombre.replace(/\.[^.]+$/, "") || "foto";
  return `${base.slice(0, 60)}${sufijo}`;
}

function aBlob(
  lienzo: HTMLCanvasElement,
  tipo: string,
  calidad: number,
): Promise<Blob | null> {
  return new Promise((resolver) => lienzo.toBlob(resolver, tipo, calidad));
}

/**
 * Un navegador que no sabe codificar WebP no falla: devuelve un PNG. Y un PNG
 * de una foto pesa varias veces lo que el JPEG que queríamos evitar, así que
 * hay que preguntar antes en vez de descubrirlo por el peso.
 *
 * Se pregunta una sola vez con un lienzo de 1×1: Safari recién sabe hacerlo en
 * versiones recientes, y sin esto cada foto de la tanda pagaría una
 * codificación PNG entera para tirarla a la basura.
 */
let soportaWebp: boolean | null = null;

function puedeWebp(): boolean {
  if (soportaWebp === null) {
    const prueba = document.createElement("canvas");
    prueba.width = 1;
    prueba.height = 1;
    soportaWebp = prueba.toDataURL("image/webp").startsWith("data:image/webp");
  }
  return soportaWebp;
}

/** WebP pesa un cuarto menos que JPEG a la misma calidad percibida. */
async function codificar(
  lienzo: HTMLCanvasElement,
  calidad: number,
): Promise<{ blob: Blob; tipo: string } | null> {
  if (puedeWebp()) {
    const webp = await aBlob(lienzo, "image/webp", calidad);
    // El tipo se vuelve a mirar por si acaso: es gratis y evita subir un PNG.
    if (webp && webp.type === "image/webp") return { blob: webp, tipo: "image/webp" };
  }

  const jpeg = await aBlob(lienzo, "image/jpeg", calidad);
  return jpeg ? { blob: jpeg, tipo: "image/jpeg" } : null;
}

function dibujar(bitmap: ImageBitmap, maxLado: number): HTMLCanvasElement | null {
  const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height));
  const ancho = Math.max(1, Math.round(bitmap.width * escala));
  const alto = Math.max(1, Math.round(bitmap.height * escala));

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;

  const pincel = lienzo.getContext("2d");
  if (!pincel) return null;

  pincel.drawImage(bitmap, 0, 0, ancho, alto);
  return lienzo;
}

/**
 * Escala el bitmap y lo codifica probando las calidades en orden hasta que el
 * archivo cabe en `topeBytes`. Sin tope, se usa la primera y ya.
 */
async function comprimir(
  bitmap: ImageBitmap,
  maxLado: number,
  calidades: number[],
  topeBytes: number | null,
  nombre: string,
): Promise<File | null> {
  const lienzo = dibujar(bitmap, maxLado);
  if (!lienzo) return null;

  let ultima: { blob: Blob; tipo: string } | null = null;

  for (const calidad of calidades) {
    const salida = await codificar(lienzo, calidad);
    if (!salida) break;

    ultima = salida;
    if (topeBytes === null || salida.blob.size <= topeBytes) break;
  }

  if (!ultima) return null;

  const extension = ultima.tipo === "image/webp" ? "webp" : "jpg";

  return new File([ultima.blob], `${nombre}.${extension}`, {
    type: ultima.tipo,
    lastModified: Date.now(),
  });
}

export type FotoPreparada = {
  foto: File;
  /** Null si el navegador no supo decodificar el archivo. */
  miniatura: File | null;
};

export async function prepararFoto(archivo: File): Promise<FotoPreparada> {
  let bitmap: ImageBitmap;

  try {
    // `from-image` respeta la orientación EXIF; sin eso las fotos verticales
    // del iPhone quedan acostadas.
    bitmap = await createImageBitmap(archivo, {
      imageOrientation: "from-image",
    });
  } catch {
    return { foto: archivo, miniatura: null };
  }

  try {
    const cabeEntera =
      Math.max(bitmap.width, bitmap.height) <= MAX_LADO &&
      archivo.size <= YA_ES_LIVIANA;

    const grande = cabeEntera
      ? null
      : await comprimir(bitmap, MAX_LADO, [CALIDAD], null, nombreBase(archivo.name, ""));

    const miniatura = await comprimir(
      bitmap,
      MAX_LADO_MINIATURA,
      CALIDADES_MINIATURA,
      MAX_BYTES_MINIATURA,
      nombreBase(archivo.name, "-mini"),
    );

    // Si recomprimir no ganó nada, se queda el original.
    const foto = grande && grande.size < archivo.size ? grande : archivo;

    return { foto, miniatura };
  } finally {
    bitmap.close();
  }
}
