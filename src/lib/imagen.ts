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
const CALIDAD = 0.82;

const MAX_LADO_MINIATURA = 480;
const CALIDAD_MINIATURA = 0.7;

/** Bajo esto no vale la pena recomprimir la grande. */
const YA_ES_LIVIANA = 400 * 1024;

function cambiarExtension(nombre: string, sufijo: string): string {
  const base = nombre.replace(/\.[^.]+$/, "") || "foto";
  return `${base.slice(0, 60)}${sufijo}.jpg`;
}

/** Dibuja el bitmap escalado y lo devuelve como JPEG. */
async function aJpeg(
  bitmap: ImageBitmap,
  maxLado: number,
  calidad: number,
  nombre: string,
): Promise<File | null> {
  const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height));
  const ancho = Math.max(1, Math.round(bitmap.width * escala));
  const alto = Math.max(1, Math.round(bitmap.height * escala));

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;

  const pincel = lienzo.getContext("2d");
  if (!pincel) return null;

  pincel.drawImage(bitmap, 0, 0, ancho, alto);

  const blob = await new Promise<Blob | null>((resolver) =>
    lienzo.toBlob(resolver, "image/jpeg", calidad),
  );
  if (!blob) return null;

  return new File([blob], nombre, {
    type: "image/jpeg",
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
      : await aJpeg(bitmap, MAX_LADO, CALIDAD, cambiarExtension(archivo.name, ""));

    const miniatura = await aJpeg(
      bitmap,
      MAX_LADO_MINIATURA,
      CALIDAD_MINIATURA,
      cambiarExtension(archivo.name, "-mini"),
    );

    // Si recomprimir no ganó nada, se queda el original.
    const foto = grande && grande.size < archivo.size ? grande : archivo;

    return { foto, miniatura };
  } finally {
    bitmap.close();
  }
}
