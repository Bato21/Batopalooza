"use client";

/**
 * Las fotos salen del teléfono pesando varios MB. Subirlas tal cual llena el
 * bucket y hace que la grilla tarde una eternidad con datos móviles, así que
 * se reducen en el navegador antes de subirlas.
 *
 * Si el navegador no sabe decodificar el archivo (HEIC fuera de Safari, por
 * ejemplo), se sube el original: el bucket acepta HEIC igual.
 */

const MAX_LADO = 1600;
const CALIDAD = 0.82;

/** Bajo esto no vale la pena recomprimir. */
const YA_ES_LIVIANA = 400 * 1024;

function cambiarExtension(nombre: string, extension: string): string {
  const base = nombre.replace(/\.[^.]+$/, "") || "foto";
  return `${base.slice(0, 60)}.${extension}`;
}

export async function reducirImagen(archivo: File): Promise<File> {
  try {
    // `from-image` respeta la orientación EXIF; sin eso las fotos verticales
    // del iPhone quedan acostadas.
    const bitmap = await createImageBitmap(archivo, {
      imageOrientation: "from-image",
    });

    const ladoMayor = Math.max(bitmap.width, bitmap.height);
    const escala = Math.min(1, MAX_LADO / ladoMayor);

    if (escala === 1 && archivo.size <= YA_ES_LIVIANA) {
      bitmap.close();
      return archivo;
    }

    const ancho = Math.max(1, Math.round(bitmap.width * escala));
    const alto = Math.max(1, Math.round(bitmap.height * escala));

    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;

    const pincel = lienzo.getContext("2d");
    if (!pincel) {
      bitmap.close();
      return archivo;
    }

    pincel.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolver) =>
      lienzo.toBlob(resolver, "image/jpeg", CALIDAD),
    );

    // Si recomprimir no ganó nada, se queda el original.
    if (!blob || blob.size >= archivo.size) return archivo;

    return new File([blob], cambiarExtension(archivo.name, "jpg"), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return archivo;
  }
}
