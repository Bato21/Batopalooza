"use client";

import { motion } from "framer-motion";
import { ETAPA_MAX } from "@/lib/tipos";

type Props = {
  etapa: number;
  puedeVolver: boolean;
  alVolver: () => void;
};

export function BarraProgreso({ etapa, puedeVolver, alVolver }: Props) {
  return (
    <header className="flex shrink-0 items-center gap-4 px-6 pb-4 pt-[calc(env(safe-area-inset-top)+1.25rem)]">
      <button
        type="button"
        onClick={alVolver}
        aria-label="Volver a la etapa anterior"
        className={`grid size-10 shrink-0 place-items-center rounded-full border border-borde text-texto-tenue transition-all duration-200 hover:border-borde-fuerte hover:text-texto ${
          puedeVolver ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-5"
          aria-hidden="true"
        >
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>

      <div
        className="flex flex-1 gap-1.5"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={ETAPA_MAX}
        aria-valuenow={etapa}
        aria-label={`Etapa ${etapa} de ${ETAPA_MAX}`}
      >
        {Array.from({ length: ETAPA_MAX }, (_, indice) => {
          const numero = indice + 1;
          const completada = numero < etapa;
          const activa = numero === etapa;

          return (
            <div
              key={numero}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-borde"
            >
              <motion.div
                className="h-full rounded-full"
                style={{
                  background: activa
                    ? "var(--acento)"
                    : "color-mix(in oklab, var(--primario) 85%, white)",
                }}
                initial={false}
                animate={{ width: completada || activa ? "100%" : "0%" }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          );
        })}
      </div>

      <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-texto-tenue">
        {etapa}/{ETAPA_MAX}
      </span>
    </header>
  );
}
