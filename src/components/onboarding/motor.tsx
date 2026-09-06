"use client";

import { useState } from "react";
import { AnimatePresence, motion, type Transition, type Variants } from "framer-motion";
import { BarraProgreso } from "@/components/onboarding/barra-progreso";
import { EtapaNombre } from "@/components/onboarding/etapa-nombre";
import { EtapaApodo } from "@/components/onboarding/etapa-apodo";
import { EtapaConocemos } from "@/components/onboarding/etapa-conocemos";
import { EtapaAcompanante } from "@/components/onboarding/etapa-acompanante";
import { EtapaCancion } from "@/components/onboarding/etapa-cancion";
import { EtapaInvitacion } from "@/components/onboarding/etapa-invitacion";
import type { Cancion, ConfigEvento, Invitado } from "@/lib/tipos";
import { ETAPA_MAX, ETAPA_MIN } from "@/lib/tipos";

type Props = {
  invitadoInicial: Invitado;
  correo: string;
  nombreAcompananteInicial: string | null;
  cancionInicial: Cancion | null;
  totalCanciones: number;
  evento: ConfigEvento;
};

const VARIANTES: Variants = {
  entra: (direccion: number) => ({
    x: direccion > 0 ? "100%" : "-100%",
    opacity: 0,
  }),
  centro: { x: 0, opacity: 1 },
  sale: (direccion: number) => ({
    x: direccion > 0 ? "-35%" : "35%",
    opacity: 0,
  }),
};

const TRANSICION: Transition = {
  x: { type: "spring", stiffness: 320, damping: 34, mass: 0.9 },
  opacity: { duration: 0.18 },
};

export function MotorOnboarding({
  invitadoInicial,
  correo,
  nombreAcompananteInicial,
  cancionInicial,
  totalCanciones,
  evento,
}: Props) {
  const [invitado, setInvitado] = useState(invitadoInicial);
  const [cancion, setCancion] = useState(cancionInicial);
  const [nombreAcompanante, setNombreAcompanante] = useState(
    nombreAcompananteInicial,
  );
  const [etapa, setEtapa] = useState(() =>
    Math.min(ETAPA_MAX, Math.max(ETAPA_MIN, invitadoInicial.etapa_actual)),
  );
  const [direccion, setDireccion] = useState(1);

  function avanzar(actualizado: Invitado, nombreAcomp?: string | null) {
    setInvitado(actualizado);
    if (nombreAcomp !== undefined) setNombreAcompanante(nombreAcomp);
    setDireccion(1);
    setEtapa((actual) => Math.min(ETAPA_MAX, actual + 1));
  }

  function retroceder() {
    setDireccion(-1);
    setEtapa((actual) => Math.max(ETAPA_MIN, actual - 1));
  }

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      {/* Desde la invitación también se puede volver: es la única forma de
          cambiar la canción una vez terminado el onboarding. */}
      <BarraProgreso
        etapa={etapa}
        puedeVolver={etapa > ETAPA_MIN}
        alVolver={retroceder}
      />

      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence initial={false} custom={direccion}>
          <motion.div
            key={etapa}
            custom={direccion}
            variants={VARIANTES}
            initial="entra"
            animate="centro"
            exit="sale"
            transition={TRANSICION}
            className="absolute inset-0 will-change-transform"
          >
            {etapa === 1 && (
              <EtapaNombre invitado={invitado} avanzar={avanzar} />
            )}
            {etapa === 2 && <EtapaApodo invitado={invitado} avanzar={avanzar} />}
            {etapa === 3 && (
              <EtapaConocemos invitado={invitado} avanzar={avanzar} />
            )}
            {etapa === 4 && (
              <EtapaAcompanante
                invitado={invitado}
                nombreAcompanante={nombreAcompanante}
                avanzar={avanzar}
              />
            )}
            {etapa === 5 && (
              <EtapaCancion
                invitado={invitado}
                cancion={cancion}
                totalCanciones={totalCanciones}
                avanzar={(actualizado, elegida) => {
                  setCancion(elegida);
                  avanzar(actualizado);
                }}
              />
            )}
            {etapa === 6 && (
              <EtapaInvitacion
                invitado={invitado}
                correo={correo}
                nombreAcompanante={nombreAcompanante}
                cancion={cancion}
                evento={evento}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
