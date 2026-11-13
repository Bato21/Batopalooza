"use client";

import { useMemo, useState } from "react";
import { IconoTrago } from "@/components/ui/icono-trago";
import {
  agruparPorTrago,
  filtrarTragos,
  type EleccionTrago,
  type TragoId,
} from "@/lib/tragos";

type Props = {
  elegido: TragoId | null;
  elecciones: EleccionTrago[];
  /** Para no listarse a uno mismo entre "los que quieren este". */
  guestId: string;
  alElegir: (trago: TragoId) => void;
  deshabilitado?: boolean;
};

/**
 * La lista completa de tragos con un buscador encima. Cada opción dice
 * quiénes ya la eligieron: ese es el dato que sirve para armar la vaquita.
 */
export function SelectorTrago({
  elegido,
  elecciones,
  guestId,
  alElegir,
  deshabilitado = false,
}: Props) {
  const [consulta, setConsulta] = useState("");

  const visibles = useMemo(() => filtrarTragos(consulta), [consulta]);
  const grupos = useMemo(() => agruparPorTrago(elecciones), [elecciones]);

  return (
    <div className="flex flex-col gap-4">
      <input
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={40}
        placeholder="Busca tu trago"
        value={consulta}
        onChange={(evento) => setConsulta(evento.target.value)}
        className="campo text-2xl"
        aria-label="Busca tu trago"
      />

      <div className="flex flex-col gap-2">
        {visibles.map((trago) => {
          const activo = elegido === trago.id;
          const otros = (grupos.get(trago.id) ?? []).filter(
            (eleccion) => eleccion.guestId !== guestId,
          );

          return (
            <button
              key={trago.id}
              type="button"
              onClick={() => alElegir(trago.id)}
              disabled={deshabilitado}
              aria-pressed={activo}
              className={`flex w-full items-center gap-4 rounded-3xl border-2 p-3 pr-4 text-left transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed ${
                activo
                  ? "border-acento bg-acento/10 shadow-[0_0_30px_-10px_var(--acento)]"
                  : "border-borde bg-superficie/60 hover:border-borde-fuerte"
              }`}
            >
              <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-superficie-2 text-texto">
                <IconoTrago trago={trago.id} className="size-14" />
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={`block font-semibold leading-tight ${activo ? "text-acento" : "text-texto"}`}
                >
                  {trago.nombre}
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-texto-tenue">
                  {trago.descripcion}
                </span>
                {otros.length > 0 && (
                  <span className="mt-1.5 inline-flex max-w-full items-center rounded-full bg-primario/20 px-2 py-0.5 text-xs font-semibold text-primario-suave">
                    <span className="truncate">{textoOtros(otros)}</span>
                  </span>
                )}
              </span>

              {activo && (
                <span
                  aria-hidden="true"
                  className="grid size-7 shrink-0 place-items-center rounded-full bg-acento text-sm font-bold text-[#0b0b10]"
                >
                  ✓
                </span>
              )}
            </button>
          );
        })}

        {visibles.length === 0 && (
          <p className="px-1 py-3 text-sm text-texto-tenue">
            No hay ningún trago con “{consulta.trim()}”. La lista es fija: si el
            tuyo no está, elige el más parecido o salta este paso.
          </p>
        )}
      </div>
    </div>
  );
}

/** "Martín lo quiere", "Martín y Cata lo quieren", "Martín, Cata y 3 más lo quieren". */
function textoOtros(otros: EleccionTrago[]): string {
  const nombres = otros.map((eleccion) => eleccion.nombre);

  if (nombres.length === 1) return `${nombres[0]} lo quiere`;
  if (nombres.length === 2) return `${nombres[0]} y ${nombres[1]} lo quieren`;
  if (nombres.length === 3) {
    return `${nombres[0]}, ${nombres[1]} y ${nombres[2]} lo quieren`;
  }
  return `${nombres[0]}, ${nombres[1]} y ${nombres.length - 2} más lo quieren`;
}
