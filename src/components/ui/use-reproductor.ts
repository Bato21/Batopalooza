"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type PistaReproducible = {
  id: string;
  titulo: string;
  artista: string;
  previewUrl: string | null;
};

/**
 * Reproductor único para toda una lista: solo suena una pista a la vez.
 * Si Spotify no entrega preview (lo normal en apps nuevas), lo busca en
 * iTunes a través de /api/preview y lo cachea.
 */
export function useReproductor() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewsRef = useRef(new Map<string, string | null>());

  const [sonando, setSonando] = useState<string | null>(null);
  const [cargando, setCargando] = useState<string | null>(null);
  const [sinPreview, setSinPreview] = useState<string | null>(null);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      audioRef.current = null;
    },
    [],
  );

  const pausar = useCallback(() => {
    audioRef.current?.pause();
    setSonando(null);
  }, []);

  const alternar = useCallback(
    async (pista: PistaReproducible) => {
      if (sonando === pista.id) {
        pausar();
        return;
      }

      setSinPreview(null);

      let url: string | null | undefined = pista.previewUrl;

      if (!url) {
        url = previewsRef.current.get(pista.id);

        if (url === undefined) {
          setCargando(pista.id);
          try {
            const respuesta = await fetch(
              `/api/preview?titulo=${encodeURIComponent(pista.titulo)}&artista=${encodeURIComponent(pista.artista)}`,
            );
            const datos = (await respuesta.json()) as { previewUrl: string | null };
            url = datos.previewUrl;
          } catch {
            url = null;
          }
          previewsRef.current.set(pista.id, url ?? null);
          setCargando(null);
        }
      }

      if (!url) {
        setSinPreview(pista.id);
        return;
      }

      // El elemento se crea con el primer toque: iOS solo deja sonar así.
      audioRef.current ??= new Audio();
      const audio = audioRef.current;

      audio.pause();
      audio.src = url;
      audio.volume = 0.85;
      audio.onended = () => setSonando(null);

      try {
        await audio.play();
        setSonando(pista.id);
      } catch {
        setSinPreview(pista.id);
        setSonando(null);
      }
    },
    [pausar, sonando],
  );

  return { sonando, cargando, sinPreview, alternar, pausar };
}
