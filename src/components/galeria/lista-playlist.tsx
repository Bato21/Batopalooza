"use client";

import { FilaCancion } from "@/components/ui/fila-cancion";
import { useReproductor } from "@/components/ui/use-reproductor";
import { estilosBoton } from "@/components/ui/boton";
import type { CancionPlaylist } from "@/lib/tipos";

type Props = {
  canciones: CancionPlaylist[];
  /** La playlist real de Spotify, si el host ya conectó su cuenta. */
  playlistUrl: string | null;
  /**
   * La pista de quien está mirando, para marcarla como suya.
   * `playlist_completa()` no devuelve `guest_id`, así que se compara por pista.
   */
  miTrackId: string | null;
};

export function ListaPlaylist({ canciones, playlistUrl, miTrackId }: Props) {
  const reproductor = useReproductor();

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
          ? "1 canción, una por persona."
          : `${canciones.length} canciones, una por persona.`}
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
            esMia={cancion.spotifyTrackId === miTrackId}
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
