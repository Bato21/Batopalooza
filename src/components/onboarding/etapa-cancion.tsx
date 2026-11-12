"use client";

import { useEffect, useRef, useState } from "react";
import {
  agregarCancion,
  confirmarCanciones,
  quitarCancion,
} from "@/app/onboarding/acciones";
import type { Avanzar } from "@/components/onboarding/motor";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import { FilaCancion } from "@/components/ui/fila-cancion";
import { useReproductor } from "@/components/ui/use-reproductor";
import { Boton } from "@/components/ui/boton";
import type { Cancion, Invitado } from "@/lib/tipos";
import { MAX_CANCIONES } from "@/lib/tipos";

type CancionSpotify = {
  id: string;
  titulo: string;
  artista: string;
  album: string | null;
  coverUrl: string | null;
  previewUrl: string | null;
  /** Nombre de quien ya la eligió, si otra persona se adelantó. */
  tomadaPor: string | null;
  esMia: boolean;
};

type Props = {
  invitado: Invitado;
  canciones: Cancion[];
  totalCanciones: number;
  /** Avisa al motor de cada cambio, para que la invitación muestre la lista al día. */
  alCambiar: (canciones: Cancion[]) => void;
  avanzar: Avanzar;
};

const RETARDO_BUSQUEDA = 300;

export function EtapaCancion({
  invitado,
  canciones,
  totalCanciones,
  alCambiar,
  avanzar,
}: Props) {
  const [suyas, setSuyas] = useState<Cancion[]>(canciones);
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState<CancionSpotify[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [busco, setBusco] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [quitando, setQuitando] = useState<string | null>(null);
  const [total, setTotal] = useState(totalCanciones);

  const reproductor = useReproductor();
  const abortRef = useRef<AbortController | null>(null);
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const llena = suyas.length >= MAX_CANCIONES;
  const ocupado = Boolean(guardando || quitando);

  useEffect(
    () => () => {
      if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  async function buscar(termino: string) {
    abortRef.current?.abort();
    const control = new AbortController();
    abortRef.current = control;

    try {
      const respuesta = await fetch(
        `/api/spotify/buscar?q=${encodeURIComponent(termino)}`,
        { signal: control.signal },
      );

      if (!respuesta.ok) {
        const datos = (await respuesta.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(datos?.error ?? "No pudimos buscar en Spotify.");
        setResultados([]);
        return;
      }

      const datos = (await respuesta.json()) as { resultados: CancionSpotify[] };
      setResultados(datos.resultados ?? []);
      setError(null);
    } catch (fallo) {
      if ((fallo as Error).name === "AbortError") return;
      setError("Se cayó la conexión con Spotify.");
      setResultados([]);
    } finally {
      if (!control.signal.aborted) {
        setBuscando(false);
        setBusco(true);
      }
    }
  }

  function alEscribir(valor: string) {
    setConsulta(valor);

    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    const termino = valor.trim();

    if (termino.length < 2) {
      abortRef.current?.abort();
      setResultados([]);
      setBusco(false);
      setBuscando(false);
      return;
    }

    setBuscando(true);
    temporizadorRef.current = setTimeout(() => {
      void buscar(termino);
    }, RETARDO_BUSQUEDA);
  }

  function aplicar(nuevas: Cancion[], nuevoTotal: number) {
    setSuyas(nuevas);
    setTotal(nuevoTotal);
    alCambiar(nuevas);
  }

  // Sin avance optimista: el servidor puede rechazar la pista porque otro se
  // adelantó, y no se puede mostrar como elegida antes de saberlo.
  async function elegir(pista: CancionSpotify) {
    if (ocupado || llena) return;

    reproductor.pausar();
    setGuardando(pista.id);
    setError(null);

    const resultado = await agregarCancion(pista.id);
    setGuardando(null);

    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }

    aplicar(resultado.canciones, resultado.total);
  }

  async function quitar(cancion: Cancion) {
    if (ocupado) return;

    if (reproductor.sonando === cancion.spotify_track_id) reproductor.pausar();
    setQuitando(cancion.id);
    setError(null);

    const resultado = await quitarCancion(cancion.id);
    setQuitando(null);

    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }

    aplicar(resultado.canciones, resultado.total);
  }

  function continuar() {
    reproductor.pausar();
    // Aquí sí puede ser optimista: con al menos una canción guardada, lo único
    // que puede fallar es la red, y el motor vuelve a la etapa si pasa.
    avanzar(invitado, { guardado: confirmarCanciones() });
  }

  const termino = consulta.trim();
  const sinResultados =
    busco && !buscando && termino.length >= 2 && resultados.length === 0;
  const idsSuyos = new Set(suyas.map((c) => c.spotify_track_id));

  return (
    <MarcoSlide
      volanta="Lo importante"
      titulo="Tus canciones"
      descripcion={`De una a ${MAX_CANCIONES}. Las que tienen que sonar sí o sí.`}
      error={error}
      centrado={false}
      pie={
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm font-medium text-texto-tenue">
            {total === 0
              ? "Sé el primero en la playlist"
              : total === 1
                ? "ya va 1 canción en la playlist"
                : `ya van ${total} canciones en la playlist`}
          </p>
          {suyas.length > 0 && (
            <Boton
              type="button"
              variante="acento"
              onClick={continuar}
              disabled={ocupado}
              className="revelar w-full"
            >
              Continuar
            </Boton>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {suyas.length > 0 && (
          <section className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-acento">
              Elegiste {suyas.length} de {MAX_CANCIONES}
            </p>
            {suyas.map((cancion) => (
              <div key={cancion.id} className="revelar">
                <FilaCancion
                  pista={{
                    id: cancion.spotify_track_id,
                    titulo: cancion.titulo,
                    artista: cancion.artista,
                    album: cancion.album,
                    coverUrl: cancion.cover_url,
                    previewUrl: cancion.preview_url,
                  }}
                  seleccionada
                  sonando={reproductor.sonando === cancion.spotify_track_id}
                  cargandoPreview={reproductor.cargando === cancion.spotify_track_id}
                  sinPreview={reproductor.sinPreview === cancion.spotify_track_id}
                  alReproducir={() =>
                    reproductor.alternar({
                      id: cancion.spotify_track_id,
                      titulo: cancion.titulo,
                      artista: cancion.artista,
                      previewUrl: cancion.preview_url,
                    })
                  }
                  alQuitar={() => quitar(cancion)}
                  quitando={quitando === cancion.id}
                />
              </div>
            ))}
          </section>
        )}

        {llena ? (
          <p className="px-1 text-sm text-texto-tenue">
            Ya tienes tus {MAX_CANCIONES}. Si quieres otra, quita una de arriba.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <input
              autoFocus={suyas.length === 0}
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={100}
              placeholder={suyas.length === 0 ? "Canción o artista" : "Otra canción o artista"}
              value={consulta}
              onChange={(evento) => alEscribir(evento.target.value)}
              className="campo text-2xl"
              aria-label="Busca una canción"
            />

            <div className="min-h-[14rem] space-y-2">
              {buscando && (
                <p className="px-1 py-3 text-sm text-texto-tenue">Buscando…</p>
              )}

              {!buscando &&
                resultados.map((pista) => (
                  <FilaCancion
                    key={pista.id}
                    pista={pista}
                    tomadaPor={pista.tomadaPor}
                    esMia={idsSuyos.has(pista.id)}
                    guardando={guardando === pista.id}
                    sonando={reproductor.sonando === pista.id}
                    cargandoPreview={reproductor.cargando === pista.id}
                    sinPreview={reproductor.sinPreview === pista.id}
                    alElegir={() => elegir(pista)}
                    alReproducir={() => reproductor.alternar(pista)}
                  />
                ))}

              {!buscando && resultados.some((pista) => pista.tomadaPor) && (
                <p className="px-1 pt-1 text-xs text-texto-tenue">
                  Las canciones apagadas ya las pidió alguien. Puedes
                  escucharlas, pero para la playlist elige otra.
                </p>
              )}

              {sinResultados && (
                <p className="px-1 py-3 text-sm text-texto-tenue">
                  No encontramos nada con “{termino}”. Prueba con el nombre del
                  artista.
                </p>
              )}

              {!buscando && !busco && termino.length < 2 && (
                <p className="px-1 py-3 text-sm text-texto-tenue">
                  Escribe el nombre de la canción o del artista.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </MarcoSlide>
  );
}
