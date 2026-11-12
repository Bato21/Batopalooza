"use client";

import { FilaCancion } from "@/components/ui/fila-cancion";
import { useReproductor } from "@/components/ui/use-reproductor";
import { estilosBoton } from "@/components/ui/boton";
import type { CancionPlaylist } from "@/lib/tipos";
import { MAX_CANCIONES } from "@/lib/tipos";

type Props = {
  canciones: CancionPlaylist[];
  /** La playlist real de Spotify, si el host ya conectó su cuenta. */
  playlistUrl: string | null;
  /**
   * Las pistas de quien está mirando, para marcarlas como suyas.
   * `playlist_completa()` no devuelve `guest_id`, así que se compara por pista.
   */
  misTrackIds: string[];
};

export function ListaPlaylist({ canciones, playlistUrl, misTrackIds }: Props) {
  const reproductor = useReproductor();
  const mias = new Set(misTrackIds);

  if (canciones.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-texto-tenue">
        Todavía no hay canciones.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-texto-tenue">
        {canciones.length === 1
          ? `1 canción. Cada uno elige hasta ${MAX_CANCIONES}.`
          : `${canciones.length} canciones. Cada uno elige hasta ${MAX_CANCIONES}.`}
      </p>

      <div className="space-y-2">
        {canciones.map((cancion) => (
          <FilaCancion
            key={cancion.id}
            pista={{
              id: cancion.spotifyTrackId,
              titulo: cancion.titulo,
              artista: cancion.artista,
              album: cancion.album,
              coverUrl: cancion.coverUrl,
              previewUrl: cancion.previewUrl,
            }}
            pie={`La pidió ${cancion.pedidaPor}`}
            esMia={mias.has(cancion.spotifyTrackId)}
            sonando={reproductor.sonando === cancion.spotifyTrackId}
            cargandoPreview={reproductor.cargando === cancion.spotifyTrackId}
            sinPreview={reproductor.sinPreview === cancion.spotifyTrackId}
            alReproducir={() =>
              reproductor.alternar({
                id: cancion.spotifyTrackId,
                titulo: cancion.titulo,
                artista: cancion.artista,
                previewUrl: cancion.previewUrl,
              })
            }
          />
        ))}
      </div>

      {playlistUrl && (
        <a
          href={playlistUrl}
          target="_blank"
          rel="noreferrer"
          className={estilosBoton("borde", "w-full")}
        >
          Abrirla en Spotify
        </a>
      )}
    </div>
  );
}
