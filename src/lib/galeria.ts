import "server-only";

import { crearClienteServidor } from "@/lib/supabase/servidor";
import {
  BUCKET_FOTOS,
  FIRMA_SEGUNDOS,
  FOTOS_POR_PAGINA,
  type CancionPlaylist,
  type FotoGaleria,
  type Fotografo,
} from "@/lib/tipos";

type FilaGaleria = {
  id: string;
  guest_id: string;
  storage_path: string;
  thumb_path: string | null;
  subida_por: string;
  created_at: string;
};

type FilaFotografo = {
  guest_id: string;
  nombre_visible: string;
  total: number;
};

type FilaPlaylist = {
  id: string;
  spotify_track_id: string;
  titulo: string;
  artista: string;
  album: string | null;
  cover_url: string | null;
  preview_url: string | null;
  pedida_por: string;
};

/**
 * Una página de la galería, ya con las URLs firmadas.
 *
 * `galeria()` es SECURITY DEFINER y comprueba por dentro que el invitado tenga
 * el onboarding completado, así que aquí no hace falta volver a chequearlo.
 */
export async function obtenerFotos(
  guestId: string | null = null,
  offset = 0,
): Promise<FotoGaleria[]> {
  const supabase = await crearClienteServidor();

  const { data } = await supabase.rpc("galeria", {
    p_guest_id: guestId,
    p_limit: FOTOS_POR_PAGINA,
    p_offset: offset,
  });

  const filas = (data ?? []) as FilaGaleria[];
  if (filas.length === 0) return [];

  // Se firman las dos rutas de una vez: la grande para el visor y la miniatura
  // para la grilla.
  const rutas = [
    ...filas.map((fila) => fila.storage_path),
    ...filas.flatMap((fila) => (fila.thumb_path ? [fila.thumb_path] : [])),
  ];

  const { data: firmadas } = await supabase.storage
    .from(BUCKET_FOTOS)
    .createSignedUrls(rutas, FIRMA_SEGUNDOS);

  const porRuta = new Map(
    (firmadas ?? [])
      .filter((firma) => firma.path && firma.signedUrl)
      .map((firma) => [firma.path as string, firma.signedUrl]),
  );

  // Si una firma falla (archivo borrado a mano, por ejemplo), esa foto
  // simplemente no aparece en vez de romper la grilla entera.
  return filas.flatMap((fila) => {
    const url = porRuta.get(fila.storage_path);
    if (!url) return [];

    const miniatura = fila.thumb_path ? porRuta.get(fila.thumb_path) : null;

    return [
      {
        id: fila.id,
        guestId: fila.guest_id,
        subidaPor: fila.subida_por,
        url,
        // Las fotos anteriores a las miniaturas caen al original.
        urlMiniatura: miniatura ?? url,
        createdAt: fila.created_at,
      },
    ];
  });
}

/** Quién subió fotos y cuántas, para los filtros. */
export async function obtenerFotografos(): Promise<Fotografo[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("fotografos");

  return ((data ?? []) as FilaFotografo[]).map((fila) => ({
    guestId: fila.guest_id,
    nombre: fila.nombre_visible,
    total: Number(fila.total),
  }));
}

/** La playlist entera, con el nombre de quien pidió cada canción. */
export async function obtenerPlaylist(): Promise<CancionPlaylist[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("playlist_completa");

  return ((data ?? []) as FilaPlaylist[]).map((fila) => ({
    id: fila.id,
    spotifyTrackId: fila.spotify_track_id,
    titulo: fila.titulo,
    artista: fila.artista,
    album: fila.album,
    coverUrl: fila.cover_url,
    previewUrl: fila.preview_url,
    pedidaPor: fila.pedida_por,
  }));
}
