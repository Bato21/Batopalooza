"use client";

import { useState, useTransition } from "react";
import { cambiarTrago } from "@/app/onboarding/acciones";
import { Boton } from "@/components/ui/boton";
import { IconoTrago } from "@/components/ui/icono-trago";
import { SelectorTrago } from "@/components/ui/selector-trago";
import {
  TRAGOS,
  agruparPorTrago,
  obtenerTrago,
  type EleccionTrago,
  type TragoId,
} from "@/lib/tragos";

type Props = {
  guestId: string;
  miTrago: TragoId | null;
  elecciones: EleccionTrago[];
  /**
   * El estado vive en la galería y no aquí: cambiar de pestaña desmonta esta
   * lista, y al volver se armaba con lo que traía la página al cargar, como
   * si el cambio no se hubiera guardado.
   */
  alCambiar: (miTrago: TragoId | null, elecciones: EleccionTrago[]) => void;
};

/**
 * Quién toma qué, agrupado por trago y con los más pedidos arriba: es lo que
 * se mira para ver con quién juntarse en el grupo. Desde aquí también se
 * cambia el propio, sin volver al onboarding.
 */
export function ListaTragos({
  guestId,
  miTrago: mio,
  elecciones: lista,
  alCambiar,
}: Props) {
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, empezar] = useTransition();

  const actual = obtenerTrago(mio);
  const grupos = agruparPorTrago(lista);
  const conGente = TRAGOS.filter((trago) => grupos.has(trago.id)).sort(
    (a, b) => (grupos.get(b.id)?.length ?? 0) - (grupos.get(a.id)?.length ?? 0),
  );

  function guardar(trago: TragoId | null) {
    setError(null);
    empezar(async () => {
      const resultado = await cambiarTrago(trago);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      alCambiar(resultado.invitado.trago, resultado.elecciones);
      setEditando(false);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex items-center gap-4 rounded-3xl border-2 border-borde bg-superficie/60 p-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-superficie-2 text-texto">
          {actual ? (
            <IconoTrago trago={actual.id} className="size-14" />
          ) : (
            <span className="text-2xl" aria-hidden="true">
              🥂
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-acento">
            Tu trago
          </p>
          <p className="titulo mt-1 text-xl">{actual ? actual.nombre : "Sin elegir"}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditando((valor) => !valor)}
          className="inline-flex h-11 shrink-0 items-center rounded-full border border-borde px-4 text-sm font-semibold text-texto-tenue transition-colors hover:border-borde-fuerte hover:text-texto"
        >
          {editando ? "Listo" : actual ? "Cambiar" : "Elegir"}
        </button>
      </section>

      {error && (
        <p role="alert" className="revelar text-sm font-medium text-error">
          {error}
        </p>
      )}

      {editando ? (
        <div className="revelar flex flex-col gap-3">
          <SelectorTrago
            elegido={mio}
            elecciones={lista}
            guestId={guestId}
            alElegir={(trago) => guardar(trago)}
            deshabilitado={guardando}
          />
          {mio && (
            <Boton
              type="button"
              variante="fantasma"
              onClick={() => guardar(null)}
              disabled={guardando}
              className="w-full"
            >
              Quitar el mío
            </Boton>
          )}
        </div>
      ) : conGente.length === 0 ? (
        <p className="py-12 text-center text-sm text-texto-tenue">
          Nadie ha elegido trago todavía.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-texto-tenue">
            Si alguien quiere lo mismo que tú, escríbele en el grupo y armen la
            vaquita.
          </p>
          {conGente.map((trago) => {
            const gente = grupos.get(trago.id) ?? [];
            const esMio = trago.id === mio;

            return (
              <article
                key={trago.id}
                className={`flex items-center gap-4 rounded-3xl border-2 p-3 pr-4 ${
                  esMio ? "border-acento bg-acento/10" : "border-borde bg-superficie/60"
                }`}
              >
                <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-superficie-2 text-texto">
                  <IconoTrago trago={trago.id} className="size-14" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-2">
                    <span className={`font-semibold ${esMio ? "text-acento" : "text-texto"}`}>
                      {trago.nombre}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-texto-tenue">
                      {gente.length}
                    </span>
                  </p>
                  <p className="mt-1 text-sm leading-snug text-texto-tenue">
                    {gente
                      .map((eleccion) => (eleccion.guestId === guestId ? "Tú" : eleccion.nombre))
                      .join(", ")}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
