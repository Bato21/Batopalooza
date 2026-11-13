"use client";

import { useState } from "react";
import { AnimatePresence, motion, type Transition, type Variants } from "framer-motion";
import { BarraProgreso } from "@/components/onboarding/barra-progreso";
import { EtapaNombre } from "@/components/onboarding/etapa-nombre";
import { EtapaApodo } from "@/components/onboarding/etapa-apodo";
import { EtapaConocemos } from "@/components/onboarding/etapa-conocemos";
import { EtapaAcompanante } from "@/components/onboarding/etapa-acompanante";
import { EtapaTrago } from "@/components/onboarding/etapa-trago";
import { EtapaCancion } from "@/components/onboarding/etapa-cancion";
import { EtapaInvitacion } from "@/components/onboarding/etapa-invitacion";
import type { Resultado } from "@/app/onboarding/acciones";
import type { Cancion, ConfigEvento, Invitado } from "@/lib/tipos";
import type { EleccionTrago } from "@/lib/tragos";
import { ETAPA_MAX, ETAPA_MIN } from "@/lib/tipos";

/**
 * Cómo avanza una etapa.
 *
 * `guardado` es la promesa del guardado ya lanzado, sin esperar. Si viene, la
 * diapositiva se mueve al instante y el guardado corre por detrás: en un
 * teléfono con mala señal la diferencia entre tocar y ver la etapa siguiente
 * deja de depender de la red. Si el guardado falla se vuelve a la etapa,
 * con lo escrito intacto y el error a la vista.
 *
 * Elegir cada canción no lo usa a propósito: ahí el servidor puede rechazar
 * la pista porque otro se adelantó, y no se puede decir "listo" antes de
 * saberlo. El "Continuar" de esa etapa sí, porque ya no hay nada que
 * rechazar.
 */
export type Avanzar = (
  invitado: Invitado,
  opciones?: {
    guardado?: Promise<Resultado>;
    nombreAcompanante?: string | null;
  },
) => void;

type Props = {
  invitadoInicial: Invitado;
  correo: string;
  nombreAcompananteInicial: string | null;
  cancionesIniciales: Cancion[];
  totalCanciones: number;
  elecciones: EleccionTrago[];
  evento: ConfigEvento;
  enlaceCalendario: string;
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
  cancionesIniciales,
  totalCanciones,
  elecciones,
  evento,
  enlaceCalendario,
}: Props) {
  const [invitado, setInvitado] = useState(invitadoInicial);
  const [canciones, setCanciones] = useState(cancionesIniciales);
  const [nombreAcompanante, setNombreAcompanante] = useState(
    nombreAcompananteInicial,
  );
  const [etapa, setEtapa] = useState(() =>
    Math.min(ETAPA_MAX, Math.max(ETAPA_MIN, invitadoInicial.etapa_actual)),
  );
  const [direccion, setDireccion] = useState(1);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);

  const avanzar: Avanzar = (actualizado, opciones) => {
    const desde = etapa;

    setInvitado(actualizado);
    if (opciones?.nombreAcompanante !== undefined) {
      setNombreAcompanante(opciones.nombreAcompanante);
    }
    setErrorGuardado(null);
    setDireccion(1);
    setEtapa((actual) => Math.min(ETAPA_MAX, actual + 1));

    if (!opciones?.guardado) return;

    void opciones.guardado.then(
      (resultado) => {
        if (resultado.ok) {
          // La fila de verdad manda: trae `etapa_actual` y lo que normalizó
          // el servidor (espacios, mayúsculas) sobre lo que supusimos aquí.
          setInvitado(resultado.invitado);
          return;
        }
        volverPorError(desde, resultado.error);
      },
      () => volverPorError(desde, "Se cayó la conexión. Inténtalo de nuevo."),
    );
  };

  /**
   * Deshace el avance optimista. No toca `invitado`: lo que el invitado
   * escribió sigue ahí y la etapa se vuelve a montar con el campo lleno.
   */
  function volverPorError(desde: number, mensaje: string) {
    setErrorGuardado(mensaje);
    setDireccion(-1);
    setEtapa(desde);
  }

  function retroceder() {
    setDireccion(-1);
    setErrorGuardado(null);
    setEtapa((actual) => Math.max(ETAPA_MIN, actual - 1));
  }

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      {/* La invitación no lleva barra: ahí el onboarding ya terminó y un
          "7/7" lleno no informa nada. Su propia cabecera trae la navegación
          y el botón de cambiar las canciones, que era lo único que se hacía
          con la flecha de volver. */}
      {/* Se colapsa en vez de desaparecer de golpe: la etapa 6 todavía se
          está yendo cuando la etapa ya vale 7, y sin esto pegaría un salto
          hacia arriba del alto de la barra a mitad de la transición. */}
      <AnimatePresence initial={false}>
        {etapa < ETAPA_MAX && (
          <motion.div
            key="barra"
            className="shrink-0 overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <BarraProgreso
              etapa={etapa}
              puedeVolver={etapa > ETAPA_MIN}
              alVolver={retroceder}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* El error del guardado de fondo se muestra aquí y no dentro de la
          etapa: cuando aparece, la etapa ya se remontó y su estado local se
          perdió. */}
      {errorGuardado && (
        <p
          role="alert"
          className="revelar shrink-0 px-6 pb-2 text-sm font-medium text-error"
        >
          {errorGuardado}
        </p>
      )}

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
              <EtapaTrago
                invitado={invitado}
                elecciones={elecciones}
                avanzar={avanzar}
              />
            )}
            {etapa === 6 && (
              <EtapaCancion
                invitado={invitado}
                canciones={canciones}
                totalCanciones={totalCanciones}
                alCambiar={setCanciones}
                avanzar={avanzar}
              />
            )}
            {etapa === 7 && (
              <EtapaInvitacion
                invitado={invitado}
                correo={correo}
                nombreAcompanante={nombreAcompanante}
                canciones={canciones}
                evento={evento}
                enlaceCalendario={enlaceCalendario}
                alCambiarCanciones={retroceder}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
