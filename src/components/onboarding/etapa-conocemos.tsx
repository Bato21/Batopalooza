"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { guardarConocemos } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import { Boton } from "@/components/ui/boton";
import type { ComoNosConocemos, Invitado } from "@/lib/tipos";

type Props = {
  invitado: Invitado;
  avanzar: (invitado: Invitado) => void;
};

const OPCIONES: { valor: ComoNosConocemos; etiqueta: string; emoji: string }[] = [
  { valor: "colegio", etiqueta: "Del colegio", emoji: "🎒" },
  { valor: "universidad", etiqueta: "De la U", emoji: "🎓" },
  { valor: "trabajo", etiqueta: "Del trabajo", emoji: "💼" },
  { valor: "familia", etiqueta: "Familia", emoji: "🫂" },
  { valor: "barrio", etiqueta: "Del barrio", emoji: "🏙️" },
  { valor: "otro", etiqueta: "Otra historia", emoji: "✨" },
];

export function EtapaConocemos({ invitado, avanzar }: Props) {
  const [seleccion, setSeleccion] = useState<ComoNosConocemos | null>(
    invitado.como_nos_conocemos,
  );
  const [otro, setOtro] = useState(invitado.como_nos_conocemos_otro ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(opcion: ComoNosConocemos, detalle: string | null) {
    if (guardando) return;

    setGuardando(true);
    setError(null);

    const resultado = await guardarConocemos(opcion, detalle);

    if (!resultado.ok) {
      setError(resultado.error);
      setGuardando(false);
      return;
    }

    avanzar(resultado.invitado);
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
      error={error}
      centrado={false}
      pie={
        seleccion === "otro" ? (
          <Boton
            type="button"
            variante="acento"
            cargando={guardando}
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
          const cargandoEsta = guardando && activa && opcion.valor !== "otro";

          return (
            <button
              key={opcion.valor}
              type="button"
              onClick={() => elegir(opcion.valor)}
              disabled={guardando}
              aria-pressed={activa}
              className={`relative flex aspect-4/3 flex-col items-start justify-end gap-1 rounded-3xl border-2 p-4 text-left transition-all duration-200 active:scale-[0.97] disabled:cursor-not-allowed ${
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
              {cargandoEsta && (
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-3 size-4 animate-spin rounded-full border-2 border-acento border-t-transparent"
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {seleccion === "otro" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <input
              autoFocus
              type="text"
              maxLength={80}
              enterKeyHint="done"
              placeholder="Del gimnasio, de un viaje, de internet..."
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
              className="campo mt-2 text-xl"
              aria-label="Cuéntanos de dónde nos conocemos"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </MarcoSlide>
  );
}
