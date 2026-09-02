"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { haceCuanto } from "@/lib/fechas";
import type { FotoGaleria } from "@/lib/tipos";

type Props = {
  fotos: FotoGaleria[];
  /** Índice dentro de `fotos`, o null si el visor está cerrado. */
  indice: number | null;
  alCerrar: () => void;
  alMover: (indice: number) => void;
};

export function VisorFoto({ fotos, indice, alCerrar, alMover }: Props) {
  const abierto = indice !== null;
  const foto = abierto ? fotos[indice] : null;

  useEffect(() => {
    if (!abierto) return;

    function alTeclear(evento: KeyboardEvent) {
      if (evento.key === "Escape") alCerrar();
      if (evento.key === "ArrowRight" && indice! < fotos.length - 1) {
        alMover(indice! + 1);
      }
      if (evento.key === "ArrowLeft" && indice! > 0) alMover(indice! - 1);
    }

    window.addEventListener("keydown", alTeclear);
    // El fondo no debe scrollear detrás del visor.
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierto, indice, fotos.length, alCerrar, alMover]);

  return (
    <AnimatePresence>
      {foto && (
        <motion.div
          key="visor"
          role="dialog"
          aria-modal="true"
          aria-label={`Foto de ${foto.subidaPor}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={alCerrar}
          className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-sm"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-[calc(env(safe-area-inset-top)+1rem)]">
            <div className="min-w-0">
              <p className="truncate font-semibold">{foto.subidaPor}</p>
              <p className="text-sm text-texto-tenue">
                {haceCuanto(foto.createdAt)} · {indice! + 1} de {fotos.length}
              </p>
            </div>
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-borde-fuerte text-texto transition-colors hover:border-acento hover:text-acento"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="size-5"
                aria-hidden="true"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <motion.img
              key={foto.id}
              src={foto.url}
              alt={`Foto subida por ${foto.subidaPor}`}
              // De lado se cambia de foto y hacia abajo se cierra: los dos
              // gestos que ya trae aprendidos cualquiera que use el teléfono.
              drag
              dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
              dragElastic={0.18}
              dragDirectionLock
              onClick={(evento) => evento.stopPropagation()}
              onDragEnd={(_, info) => {
                const horizontal = Math.abs(info.offset.x) > Math.abs(info.offset.y);

                if (!horizontal) {
                  if (info.offset.y > 110 || info.velocity.y > 700) alCerrar();
                  return;
                }

                if (info.offset.x < -80 && indice! < fotos.length - 1) {
                  alMover(indice! + 1);
                } else if (info.offset.x > 80 && indice! > 0) {
                  alMover(indice! - 1);
                }
              }}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
              // `touch-pinch-zoom` deja el arrastre de un dedo para nosotros y
              // el pellizco para el navegador, que es como se acerca una foto.
              className="max-h-full max-w-full cursor-grab touch-pinch-zoom rounded-xl object-contain active:cursor-grabbing"
            />

            <Flecha
              lado="izquierda"
              visible={indice! > 0}
              alPulsar={() => alMover(indice! - 1)}
            />
            <Flecha
              lado="derecha"
              visible={indice! < fotos.length - 1}
              alPulsar={() => alMover(indice! + 1)}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Flecha({
  lado,
  visible,
  alPulsar,
}: {
  lado: "izquierda" | "derecha";
  visible: boolean;
  alPulsar: () => void;
}) {
  if (!visible) return null;

  return (
    <button
      type="button"
      aria-label={lado === "izquierda" ? "Foto anterior" : "Foto siguiente"}
      onClick={(evento) => {
        evento.stopPropagation();
        alPulsar();
      }}
      className={`absolute top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full border border-borde-fuerte bg-fondo/70 text-texto transition-colors hover:border-acento hover:text-acento sm:grid ${
        lado === "izquierda" ? "left-4" : "right-4"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-6"
        aria-hidden="true"
      >
        <path d={lado === "izquierda" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
      </svg>
    </button>
  );
}
