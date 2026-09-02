import "server-only";

import type { crearClienteServidor } from "@/lib/supabase/servidor";
import { BUCKET_FOTOS, FIRMA_SEGUNDOS } from "@/lib/tipos";

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

/**
 * Caché de URLs firmadas.
 *
 * El bucket es privado, así que cada foto se sirve por un enlace temporal. El
 * problema es que `createSignedUrls` devuelve un token nuevo en cada llamada:
 * la URL cambia, y para el navegador una URL distinta es una imagen distinta.
 * Sin esto, cada refresco de `/galeria` se volvía a bajar las mismas
 * miniaturas — el egress crecía con las visitas, no con las fotos.
 *
 * Guardando la firma mientras siga viva, todo el mundo recibe exactamente la
 * misma URL y la caché del navegador acierta. Vive en memoria del proceso, como
 * el token de Spotify: si la instancia se recicla, lo peor que pasa es volver a
 * firmar.
 */

/** No se reparte una firma a punto de caducar: la galería se quedaría a medias. */
const MARGEN_MS = 30 * 60 * 1000;

/** Tope para que la caché no crezca sin fin en una instancia de larga vida. */
const MAX_ENTRADAS = 5000;

const cache = new Map<string, { url: string; expira: number }>();

function podar(ahora: number) {
  for (const [ruta, firma] of cache) {
    if (firma.expira <= ahora) cache.delete(ruta);
  }

  // El Map conserva el orden de inserción, así que las primeras son las más
  // viejas.
  if (cache.size > MAX_ENTRADAS) {
    const sobran = cache.size - MAX_ENTRADAS;
    let quitadas = 0;
    for (const ruta of cache.keys()) {
      cache.delete(ruta);
      quitadas += 1;
      if (quitadas >= sobran) break;
    }
  }
}

/**
 * Devuelve la URL firmada de cada ruta. Solo pide firmas nuevas para las que
 * no están en caché o están por caducar.
 */
export async function firmarRutas(
  supabase: Cliente,
  rutas: string[],
): Promise<Map<string, string>> {
  const ahora = Date.now();
  const encontradas = new Map<string, string>();
  const faltan: string[] = [];

  for (const ruta of new Set(rutas)) {
    const guardada = cache.get(ruta);
    if (guardada && guardada.expira - MARGEN_MS > ahora) {
      encontradas.set(ruta, guardada.url);
    } else {
      faltan.push(ruta);
    }
  }

  if (faltan.length === 0) return encontradas;

  const { data } = await supabase.storage
    .from(BUCKET_FOTOS)
    .createSignedUrls(faltan, FIRMA_SEGUNDOS);

  const expira = ahora + FIRMA_SEGUNDOS * 1000;

  for (const firma of data ?? []) {
    if (!firma.path || !firma.signedUrl) continue;

    // Borrar antes de escribir deja la entrada al final de la cola de poda.
    cache.delete(firma.path);
    cache.set(firma.path, { url: firma.signedUrl, expira });
    encontradas.set(firma.path, firma.signedUrl);
  }

  podar(ahora);

  return encontradas;
}
