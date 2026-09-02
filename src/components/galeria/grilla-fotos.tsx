"use client";

import { motion } from "framer-motion";
import type { FotoGaleria, Fotografo } from "@/lib/tipos";

type Props = {
  fotos: FotoGaleria[];
  fotografos: Fotografo[];
  filtro: string | null;
  hayMas: boolean;
  cargando: boolean;
  alFiltrar: (guestId: string | null) => void;
  alCargarMas: () => void;
  alAbrir: (indice: number) => void;
};

export function GrillaFotos({
  fotos,
  fotografos,
  filtro,
  hayMas,
  cargando,
  alFiltrar,
  alCargarMas,
  alAbrir,
}: Props) {
  const total = fotografos.reduce((suma, uno) => suma + uno.total, 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Sangra hasta el borde para que se note que hay más fichas al lado.
          Los márgenes negativos tienen que igualar el padding del `main`. */}
      {fotografos.length > 1 && (
        <div className="sin-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          <Ficha
            activa={filtro === null}
            alPulsar={() => alFiltrar(null)}
            etiqueta="Todas"
            total={total}
          />
          {fotografos.map((uno) => (
            <Ficha
              key={uno.guestId}
              activa={filtro === uno.guestId}
              alPulsar={() => alFiltrar(uno.guestId)}
              etiqueta={uno.nombre}
              total={uno.total}
            />
          ))}
        </div>
      )}

      {fotos.length === 0 ? (
        <p className="py-12 text-center text-sm text-texto-tenue">
          {cargando
            ? "Cargando…"
            : filtro
              ? "Esta persona todavía no ha subido nada."
              : "Todavía no hay fotos. Sé el primero."}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {fotos.map((foto, indice) => (
            <motion.button
              key={foto.id}
              type="button"
              onClick={() => alAbrir(indice)}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="group relative aspect-square overflow-hidden rounded-lg bg-superficie-2"
              aria-label={`Ver foto de ${foto.subidaPor}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={foto.urlMiniatura}
                alt={`Foto subida por ${foto.subidaPor}`}
                loading="lazy"
                decoding="async"
                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-1.5 pb-1 pt-5 text-left text-[0.65rem] font-semibold text-white/90">
                {foto.subidaPor}
              </span>
            </motion.button>
          ))}
        </div>
      )}

      {hayMas && (
        <button
          type="button"
          onClick={alCargarMas}
          disabled={cargando}
          className="mx-auto inline-flex h-12 items-center gap-2 rounded-full border-2 border-borde-fuerte px-6 text-sm font-semibold text-texto transition-all duration-200 hover:border-acento hover:text-acento disabled:opacity-50"
        >
          {cargando && (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
          )}
          {cargando ? "Cargando…" : "Cargar más"}
        </button>
      )}
    </div>
  );
}

function Ficha({
  activa,
  etiqueta,
  total,
  alPulsar,
}: {
  activa: boolean;
  etiqueta: string;
  total: number;
  alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-pressed={activa}
      className={`inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-all duration-200 ${
        activa
          ? "border-acento bg-acento/15 text-acento"
          : "border-borde text-texto-tenue hover:border-borde-fuerte hover:text-texto"
      }`}
    >
      {etiqueta}
      <span className="ml-1.5 tabular-nums opacity-60">{total}</span>
    </button>
  );
}
