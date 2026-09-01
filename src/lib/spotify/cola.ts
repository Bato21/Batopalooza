import "server-only";

import { crearClienteAdmin } from "@/lib/supabase/admin";
import { agregarPistaAPlaylist } from "@/lib/spotify/servidor";

const MAX_INTENTOS = 8;

/**
 * Cola de reintento: recorre las canciones que quedaron guardadas en la DB
 * pero que no se alcanzaron a agregar a la playlist real de Spotify.
 * Se llama sola cada vez que alguien elige canción, y a mano desde /admin.
 */
export async function procesarPendientes(
  limite = 5,
): Promise<{ intentadas: number; agregadas: number }> {
  const supabase = crearClienteAdmin();

  const { data: pendientes } = await supabase
    .from("songs")
    .select("id, spotify_track_id, intentos_playlist")
    .eq("agregada_a_playlist", false)
    .lt("intentos_playlist", MAX_INTENTOS)
    .order("created_at", { ascending: true })
    .limit(limite);

  if (!pendientes?.length) return { intentadas: 0, agregadas: 0 };

  let agregadas = 0;

  for (const cancion of pendientes) {
    const trackId = cancion.spotify_track_id as string;

    // Si otra persona ya la pidió y sí entró, no la duplicamos.
    const { data: gemela } = await supabase
      .from("songs")
      .select("id")
      .eq("spotify_track_id", trackId)
      .eq("agregada_a_playlist", true)
      .limit(1)
      .maybeSingle();

    if (gemela) {
      await supabase
        .from("songs")
        .update({ agregada_a_playlist: true, ultimo_error: null })
        .eq("id", cancion.id);
      agregadas += 1;
      continue;
    }

    const resultado = await agregarPistaAPlaylist(trackId);

    await supabase
      .from("songs")
      .update({
        agregada_a_playlist: resultado.ok,
        intentos_playlist: (cancion.intentos_playlist as number) + 1,
        ultimo_error: resultado.ok ? null : (resultado.error ?? "error desconocido"),
      })
      .eq("id", cancion.id);

    if (resultado.ok) agregadas += 1;
  }

  return { intentadas: pendientes.length, agregadas };
}
