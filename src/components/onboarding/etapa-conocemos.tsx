"use client";

import { useState } from "react";
import { guardarConocemos } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import type { Avanzar } from "@/components/onboarding/motor";
import { Boton } from "@/components/ui/boton";
import type { ComoNosConocemos, Invitado } from "@/lib/tipos";

type Props = {
  invitado: Invitado;
  avanzar: Avanzar;
};

const OPCIONES: { valor: ComoNosConocemos; etiqueta: string; emoji: string }[] = [
  { valor: "colegio", etiqueta: "Del colegio", emoji: "🎒" },
  { valor: "scout", etiqueta: "Del scout", emoji: "⚜️" },
  { valor: "universidad", etiqueta: "De la U", emoji: "🎓" },
  { valor: "otro", etiqueta: "De otro lado", emoji: "✨" },
];

export function EtapaConocemos({ invitado, avanzar }: Props) {
  const [seleccion, setSeleccion] = useState<ComoNosConocemos | null>(
    invitado.como_nos_conocemos,
  );
  const [otro, setOtro] = useState(invitado.como_nos_conocemos_otro ?? "");
  const [error, setError] = useState<string | null>(null);

  function guardar(opcion: ComoNosConocemos, detalle: string | null) {
    const limpio = detalle?.trim().replace(/\s+/g, " ") ?? null;

    if (opcion === "otro" && (limpio === null || limpio.length < 2)) {
      setError("Cuéntanos de dónde nos conocemos.");
      return;
    }

    avanzar(
      {
        ...invitado,
        como_nos_conocemos: opcion,
        como_nos_conocemos_otro: opcion === "otro" ? limpio : null,
      },
      { guardado: guardarConocemos(opcion, detalle) },
    );
  }

  function elegir(opcion: ComoNosConocemos) {
    setSeleccion(opcion);
    setError(null);
    if (opcion !== "otro") guardar(opcion, null);
  }

  return (
    <MarcoSlide
      volanta="Contexto"
      titulo="¿De dónde nos conocemos?"
      descripcion="¿Vienes como el +1 de alguien y no nos conocemos? Marca «De otro lado»."
      error={error}
      centrado={false}
      pie={
        seleccion === "otro" ? (
          <Boton
            type="button"
            variante="acento"
            disabled={otro.trim().length < 2}
            onClick={() => guardar("otro", otro)}
            className="w-full"
          >
            Continuar
          </Boton>
        ) : null
      }
    >
      <div className="grid grid-cols-2 gap-3">
        {OPCIONES.map((opcion) => {
          const activa = seleccion === opcion.valor;

          return (
            <button
              key={opcion.valor}
              type="button"
              onClick={() => elegir(opcion.valor)}
              aria-pressed={activa}
              className={`relative flex aspect-4/3 flex-col items-start justify-end gap-1 rounded-3xl border-2 p-4 text-left transition-all duration-200 active:scale-[0.97] ${
                activa
                  ? "border-acento bg-acento/10 shadow-[0_0_30px_-10px_var(--acento)]"
                  : "border-borde bg-superficie/60 hover:border-borde-fuerte"
              }`}
            >
              <span className="text-3xl" aria-hidden="true">
                {opcion.emoji}
              </span>
              <span
                className={`titulo text-xl ${activa ? "text-acento" : "text-texto"}`}
              >
                {opcion.etiqueta}
              </span>
            </button>
          );
        })}
      </div>

      {seleccion === "otro" && (
        <div className="revelar">
          <input
            autoFocus
            type="text"
            maxLength={80}
            enterKeyHint="done"
            placeholder="Del trabajo, del barrio, de un viaje..."
            value={otro}
            onChange={(evento) => {
              setOtro(evento.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(evento) => {
              if (evento.key === "Enter" && otro.trim().length >= 2) {
                evento.preventDefault();
                guardar("otro", otro);
              }
            }}
            className="campo text-xl"
            aria-label="Cuéntanos de dónde nos conocemos"
          />
        </div>
      )}
    </MarcoSlide>
  );
}
