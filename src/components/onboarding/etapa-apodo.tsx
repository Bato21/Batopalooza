"use client";

import { useState, type FormEvent } from "react";
import { guardarApodo } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import type { Avanzar } from "@/components/onboarding/motor";
import { Boton } from "@/components/ui/boton";
import type { Invitado } from "@/lib/tipos";

type Props = {
  invitado: Invitado;
  avanzar: Avanzar;
};

export function EtapaApodo({ invitado, avanzar }: Props) {
  const [valor, setValor] = useState(invitado.apodo ?? "");
  const [error, setError] = useState<string | null>(null);

  function guardar(apodo: string | null) {
    if (apodo && apodo.length > 40) {
      setError("Ese apodo es demasiado largo.");
      return;
    }

    avanzar({ ...invitado, apodo }, { guardado: guardarApodo(apodo) });
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const limpio = valor.trim().replace(/\s+/g, " ");
    guardar(limpio.length > 0 ? limpio : null);
  }

  return (
    <form onSubmit={enviar} className="h-full">
      <MarcoSlide
        volanta={`Bien, ${invitado.nombre?.split(" ")[0] ?? "listo"}`}
        titulo="¿Cómo te dicen?"
        descripcion="Así apareces en toda la app, en la invitación y en la playlist. Si no tienes apodo, salta."
        error={error}
        pie={
          <div className="flex flex-col gap-3">
            <Boton
              type="submit"
              variante="acento"
              disabled={valor.trim().length === 0}
              className="w-full"
            >
              Ese es mi apodo
            </Boton>
            <Boton
              type="button"
              variante="fantasma"
              onClick={() => guardar(null)}
              className="w-full"
            >
              Saltar, usa mi nombre
            </Boton>
          </div>
        }
      >
        <input
          autoFocus
          name="apodo"
          type="text"
          autoComplete="nickname"
          enterKeyHint="next"
          maxLength={40}
          placeholder="Tu apodo"
          value={valor}
          onChange={(evento) => {
            setValor(evento.target.value);
            if (error) setError(null);
          }}
          className="campo text-[clamp(1.75rem,7vw,2.5rem)]"
          aria-label="Tu apodo"
        />
      </MarcoSlide>
    </form>
  );
}
