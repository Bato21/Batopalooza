"use client";

import { useState } from "react";
import { guardarTrago } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import type { Avanzar } from "@/components/onboarding/motor";
import { Boton } from "@/components/ui/boton";
import { SelectorTrago } from "@/components/ui/selector-trago";
import type { Invitado } from "@/lib/tipos";
import { obtenerTrago, type EleccionTrago, type TragoId } from "@/lib/tragos";

type Props = {
  invitado: Invitado;
  elecciones: EleccionTrago[];
  avanzar: Avanzar;
};

export function EtapaTrago({ invitado, elecciones, avanzar }: Props) {
  const [seleccion, setSeleccion] = useState<TragoId | null>(invitado.trago);

  // Tocar un trago solo lo marca, no avanza: la idea es que alcance a ver
  // quién más lo quiere antes de seguir.
  function guardar(trago: TragoId | null) {
    avanzar({ ...invitado, trago }, { guardado: guardarTrago(trago) });
  }

  const elegido = obtenerTrago(seleccion);

  return (
    <MarcoSlide
      volanta="Para la vaquita"
      titulo="¿Qué vas a tomar?"
      descripcion="Opcional. Si alguien más quiere lo mismo, lo ven aquí y se ponen de acuerdo en el grupo para traer el copete, el hielo y la bebida."
      centrado={false}
      pie={
        <div className="flex flex-col gap-3">
          <Boton
            type="button"
            variante="acento"
            disabled={!seleccion}
            onClick={() => guardar(seleccion)}
            className="w-full"
          >
            {elegido ? `Voy con ${elegido.nombre}` : "Elige un trago"}
          </Boton>
          <Boton
            type="button"
            variante="fantasma"
            onClick={() => guardar(null)}
            className="w-full"
          >
            Saltar, no voy a elegir
          </Boton>
        </div>
      }
    >
      <SelectorTrago
        elegido={seleccion}
        elecciones={elecciones}
        guestId={invitado.id}
        alElegir={(trago) => setSeleccion((actual) => (actual === trago ? null : trago))}
      />
    </MarcoSlide>
  );
}
