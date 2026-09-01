"use client";

import { useState, type FormEvent } from "react";
import { guardarNombre } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import { Boton } from "@/components/ui/boton";
import type { Invitado } from "@/lib/tipos";

type Props = {
  invitado: Invitado;
  avanzar: (invitado: Invitado) => void;
};

export function EtapaNombre({ invitado, avanzar }: Props) {
  const [valor, setValor] = useState(invitado.nombre ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (guardando) return;

    setGuardando(true);
    setError(null);

    const resultado = await guardarNombre(valor);

    if (!resultado.ok) {
      setError(resultado.error);
      setGuardando(false);
      return;
    }

    avanzar(resultado.invitado);
  }

  return (
    <form onSubmit={enviar} className="h-full">
      <MarcoSlide
        volanta="Empecemos"
        titulo="¿Cómo te llamas?"
        descripcion="Tu nombre, el de verdad. El apodo viene en la siguiente."
        error={error}
        pie={
          <Boton
            type="submit"
            variante="acento"
            cargando={guardando}
            disabled={valor.trim().length < 2}
            className="w-full"
          >
            Continuar
          </Boton>
        }
      >
        <input
          autoFocus
          name="nombre"
          type="text"
          autoComplete="given-name"
          autoCapitalize="words"
          enterKeyHint="next"
          maxLength={60}
          placeholder="Tu nombre"
          value={valor}
          onChange={(evento) => {
            setValor(evento.target.value);
            if (error) setError(null);
          }}
          className="campo text-[clamp(1.75rem,7vw,2.5rem)]"
          aria-label="Tu nombre"
        />
      </MarcoSlide>
    </form>
  );
}
