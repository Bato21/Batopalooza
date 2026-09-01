"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { cargarFotos, refrescarFotografos } from "@/app/galeria/acciones";
import { GrillaFotos } from "@/components/galeria/grilla-fotos";
import { ListaPlaylist } from "@/components/galeria/lista-playlist";
import { SubirFotos } from "@/components/galeria/subir-fotos";
import { VisorFoto } from "@/components/galeria/visor-foto";
import {
  FOTOS_POR_PAGINA,
  type CancionPlaylist,
  type FotoGaleria,
  type Fotografo,
} from "@/lib/tipos";

type Props = {
  userId: string;
  guestId: string;
  nombre: string;
  fotosIniciales: FotoGaleria[];
  fotografosIniciales: Fotografo[];
  playlist: CancionPlaylist[];
  playlistUrl: string | null;
  miTrackId: string | null;
};

type Pestana = "fotos" | "playlist";

export function VistaGaleria({
  userId,
  guestId,
  nombre,
  fotosIniciales,
  fotografosIniciales,
  playlist,
  playlistUrl,
  miTrackId,
}: Props) {
  const [pestana, setPestana] = useState<Pestana>("fotos");
  const [fotos, setFotos] = useState(fotosIniciales);
  const [fotografos, setFotografos] = useState(fotografosIniciales);
  const [filtro, setFiltro] = useState<string | null>(null);
  const [hayMas, setHayMas] = useState(
    fotosIniciales.length >= FOTOS_POR_PAGINA,
  );
  const [visor, setVisor] = useState<number | null>(null);
  const [cargando, empezar] = useTransition();

  function filtrar(guestIdFiltro: string | null) {
    if (guestIdFiltro === filtro) return;

    setFiltro(guestIdFiltro);
    setVisor(null);

    empezar(async () => {
      const pagina = await cargarFotos(guestIdFiltro, 0);
      setFotos(pagina);
      setHayMas(pagina.length >= FOTOS_POR_PAGINA);
    });
  }

  function cargarMas() {
    empezar(async () => {
      const pagina = await cargarFotos(filtro, fotos.length);

      // Puede haber fotos nuevas desde que se cargó la primera página; sin
      // esto, las repetidas romperían las keys de React.
      setFotos((previas) => {
        const vistas = new Set(previas.map((foto) => foto.id));
        return [...previas, ...pagina.filter((foto) => !vistas.has(foto.id))];
      });

      setHayMas(pagina.length >= FOTOS_POR_PAGINA);
    });
  }

  function agregarSubidas(nuevas: FotoGaleria[]) {
    // Solo entran a la grilla si el filtro actual las incluye.
    if (filtro === null || filtro === guestId) {
      setFotos((previas) => [...nuevas, ...previas]);
    }

    empezar(async () => {
      setFotografos(await refrescarFotografos());
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-acento">
            Batopalooza
          </p>
          <h1 className="titulo mt-1 text-4xl">
            Hola, <span className="degradado">{nombre}</span>
          </h1>
        </div>
        <Link
          href="/onboarding"
          className="shrink-0 pt-2 text-sm font-medium text-texto-tenue underline underline-offset-4 transition-colors hover:text-texto"
        >
          Mi invitación
        </Link>
      </header>

      <div
        role="tablist"
        aria-label="Secciones de la galería"
        className="flex gap-1 rounded-full border border-borde bg-superficie/60 p-1"
      >
        <Pestania
          activa={pestana === "fotos"}
          etiqueta="Fotos"
          alPulsar={() => setPestana("fotos")}
        />
        <Pestania
          activa={pestana === "playlist"}
          etiqueta="Playlist"
          alPulsar={() => setPestana("playlist")}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pestana}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col gap-4"
        >
          {pestana === "fotos" ? (
            <>
              <SubirFotos
                userId={userId}
                guestId={guestId}
                nombre={nombre}
                alSubir={agregarSubidas}
              />
              <GrillaFotos
                fotos={fotos}
                fotografos={fotografos}
                filtro={filtro}
                hayMas={hayMas}
                cargando={cargando}
                alFiltrar={filtrar}
                alCargarMas={cargarMas}
                alAbrir={setVisor}
              />
            </>
          ) : (
            <ListaPlaylist
              canciones={playlist}
              playlistUrl={playlistUrl}
              miTrackId={miTrackId}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <VisorFoto
        fotos={fotos}
        indice={visor}
        alCerrar={() => setVisor(null)}
        alMover={setVisor}
      />
    </main>
  );
}

function Pestania({
  activa,
  etiqueta,
  alPulsar,
}: {
  activa: boolean;
  etiqueta: string;
  alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={activa}
      onClick={alPulsar}
      className={`relative flex-1 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors duration-200 ${
        activa ? "text-[#0b0b10]" : "text-texto-tenue hover:text-texto"
      }`}
    >
      {activa && (
        <motion.span
          layoutId="pestana-activa"
          className="absolute inset-0 rounded-full bg-acento"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
        />
      )}
      <span className="relative">{etiqueta}</span>
    </button>
  );
}
