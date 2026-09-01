"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { guardarCancion } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import { FilaCancion } from "@/components/ui/fila-cancion";
import { useReproductor } from "@/components/ui/use-reproductor";
import { Boton } from "@/components/ui/boton";
import type { Cancion, Invitado } from "@/lib/tipos";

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
  cancion: Cancion | null;
  totalCanciones: number;
  avanzar: (invitado: Invitado, cancion: Cancion) => void;
};

const RETARDO_BUSQUEDA = 300;

export function EtapaCancion({ invitado, cancion, totalCanciones, avanzar }: Props) {
  const [suya, setSuya] = useState<Cancion | null>(cancion);
  const [cambiando, setCambiando] = useState(!cancion);
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState<CancionSpotify[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [busco, setBusco] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [total, setTotal] = useState(totalCanciones);

  const reproductor = useReproductor();
  const abortRef = useRef<AbortController | null>(null);
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  async function elegir(pista: CancionSpotify) {
    if (guardando) return;

    reproductor.pausar();
    setGuardando(pista.id);
    setError(null);

    const resultado = await guardarCancion(pista.id);

    if (!resultado.ok) {
      setError(resultado.error);
      setGuardando(null);
      return;
    }

    setSuya(resultado.cancion);
    setTotal(resultado.total);
    avanzar(resultado.invitado, resultado.cancion);
  }

  const termino = consulta.trim();
  const sinResultados =
    busco && !buscando && termino.length >= 2 && resultados.length === 0;

  return (
    <MarcoSlide
      volanta="Lo importante"
      titulo="Tu canción"
      descripcion="Una por persona. La que tiene que sonar sí o sí."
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
          {suya && !cambiando && (
            <Boton
              type="button"
              variante="acento"
              onClick={() => avanzar(invitado, suya)}
              className="w-full"
            >
              Continuar
            </Boton>
          )}
        </div>
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {suya && !cambiando ? (
          <motion.div
            key="suya"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col gap-3"
          >
            <p className="text-sm font-semibold text-acento">Ya elegiste esta:</p>
            <FilaCancion
              pista={{
                id: suya.spotify_track_id,
                titulo: suya.titulo,
                artista: suya.artista,
                album: suya.album,
                coverUrl: suya.cover_url,
                previewUrl: suya.preview_url,
              }}
              seleccionada
              sonando={reproductor.sonando === suya.spotify_track_id}
              cargandoPreview={reproductor.cargando === suya.spotify_track_id}
              sinPreview={reproductor.sinPreview === suya.spotify_track_id}
              alReproducir={() =>
                reproductor.alternar({
                  id: suya.spotify_track_id,
                  titulo: suya.titulo,
                  artista: suya.artista,
                  previewUrl: suya.preview_url,
                })
              }
            />
            <button
              type="button"
              onClick={() => {
                setCambiando(true);
                setConsulta("");
                setResultados([]);
                setBusco(false);
              }}
              className="self-start text-sm font-medium text-texto-tenue underline underline-offset-4 hover:text-texto"
            >
              Cambiarla por otra
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="buscador"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col gap-4"
          >
            <input
              autoFocus
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={100}
              placeholder="Canción o artista"
              value={consulta}
              onChange={(evento) => alEscribir(evento.target.value)}
              className="campo text-2xl"
              aria-label="Busca tu canción"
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
                    esMia={pista.esMia}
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

            {suya && (
              <button
                type="button"
                onClick={() => {
                  setCambiando(false);
                  reproductor.pausar();
                }}
                className="self-start text-sm font-medium text-texto-tenue underline underline-offset-4 hover:text-texto"
              >
                Mejor me quedo con la que tenía
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </MarcoSlide>
  );
}
