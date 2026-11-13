"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

type Props = {
  volanta?: string;
  titulo: ReactNode;
  descripcion?: ReactNode;
  error?: string | null;
  children?: ReactNode;
  pie?: ReactNode;
  /**
   * Fila fija arriba del todo, hermana del `pie`. Solo la usa la etapa 7, que
   * es la única sin barra de progreso: ahí va su navegación, y con ella el
   * `safe-area-inset-top` que normalmente pone la barra.
   */
  encabezado?: ReactNode;
  /** Centra el contenido verticalmente (por defecto sí). */
  centrado?: boolean;
};

/**
 * Estructura común de todas las etapas: cabecera, contenido y pie fijo.
 * El contenido scrollea por dentro para que el pie nunca se mueva.
 */
export function MarcoSlide({
  volanta,
  titulo,
  descripcion,
  error,
  children,
  pie,
  encabezado,
  centrado = true,
}: Props) {
  return (
    <div className="flex h-full flex-col px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
      {encabezado && <div className="shrink-0">{encabezado}</div>}

      <div
        className={`sin-scrollbar flex flex-1 flex-col gap-7 overflow-y-auto overflow-x-hidden py-4 ${
          centrado ? "justify-center" : "justify-start pt-8"
        }`}
      >
        <div>
          {volanta && (
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-acento">
              {volanta}
            </p>
          )}
          <h2 className="titulo text-[clamp(2rem,9vw,3.25rem)]">{titulo}</h2>
          {descripcion && (
            <p className="mt-3 text-base leading-snug text-texto-tenue">
              {descripcion}
            </p>
          )}
        </div>

        {children}
      </div>

      <div className="shrink-0 pt-3">
        <AnimatePresence initial={false}>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden text-sm font-medium text-error"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>
        {pie}
      </div>
    </div>
  );
}
