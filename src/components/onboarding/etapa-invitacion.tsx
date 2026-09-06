"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { completarOnboarding } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import { FilaCancion } from "@/components/ui/fila-cancion";
import { useReproductor } from "@/components/ui/use-reproductor";
import { estilosBoton } from "@/components/ui/boton";
import { Identidad } from "@/components/ui/identidad";
import { restanteHasta, ventanaEvento, type Restante } from "@/lib/fechas";
import { nombreVisible } from "@/lib/tipos";
import type { Cancion, ConfigEvento, Invitado } from "@/lib/tipos";

type Props = {
  invitado: Invitado;
  correo: string;
  /** A quién acompaña, si vino como +1 de alguien. */
  nombreAcompanante: string | null;
  cancion: Cancion | null;
  evento: ConfigEvento;
};

type Pulso =
  | { fase: "falta"; restante: Restante }
  | { fase: "ahora" }
  | { fase: "paso" };

const TARJETA: Variants = {
  oculta: { opacity: 0, y: 28, scale: 0.96, rotate: -1.2 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    rotate: 0,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 26,
      staggerChildren: 0.06,
      delayChildren: 0.18,
    },
  },
};

const LINEA: Variants = {
  oculta: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
  },
};

const SIN_MOVIMIENTO: Variants = {
  oculta: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
};

export function EtapaInvitacion({
  invitado,
  correo,
  nombreAcompanante,
  cancion,
  evento,
}: Props) {
  const reducido = useReducedMotion();
  const reproductor = useReproductor();

  const ventana = useMemo(() => ventanaEvento(evento), [evento]);

  // El reloj arranca recién en el cliente: si lo pintáramos en el servidor,
  // la hidratación llegaría con un segundo de desfase.
  const [pulso, setPulso] = useState<Pulso | null>(null);

  useEffect(() => {
    if (!ventana) return;

    function latir() {
      const ahora = Date.now();
      const restante = restanteHasta(ventana!.inicio, ahora);

      if (restante) setPulso({ fase: "falta", restante });
      else if (ahora < ventana!.fin.getTime()) setPulso({ fase: "ahora" });
      else setPulso({ fase: "paso" });
    }

    latir();
    const reloj = setInterval(latir, 1000);
    return () => clearInterval(reloj);
  }, [ventana]);

  // Esto es lo que le abre la galería. Si falla, se reintenta solo la próxima
  // vez que abra la etapa, así que no vale la pena molestarlo con un error.
  useEffect(() => {
    if (invitado.completado) return;
    void completarOnboarding();
  }, [invitado.completado]);

  const nombre = nombreVisible(invitado);
  const codigo = invitado.id.replace(/-/g, "").slice(0, 4).toUpperCase();

  // El +1 aparece en el ticket para que quien no conoce a Bato vea, ahí mismo,
  // que su entrada está colgada de la persona correcta.
  const traidoPor = nombreAcompanante ?? invitado.acompanante_de_texto;
  const variantes = reducido ? SIN_MOVIMIENTO : TARJETA;
  const linea = reducido ? SIN_MOVIMIENTO : LINEA;

  return (
    <MarcoSlide
      volanta="Listo"
      titulo="Estás dentro"
      descripcion="Esta es tu entrada. No hay que mostrarla en la puerta, solo llegar."
      centrado={false}
      pie={
        <div className="flex flex-col gap-3">
          <a
            href="/api/calendario"
            download="batopalooza.ics"
            className={estilosBoton("acento", "w-full")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
              aria-hidden="true"
            >
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M8 3v4M16 3v4M3 11h18M12 15v3M10.5 16.5h3" />
            </svg>
            Agregar al calendario
          </a>

          <div className="flex items-center justify-center gap-5 text-sm font-medium text-texto-tenue">
            {evento.playlistUrl && (
              <a
                href={evento.playlistUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 transition-colors hover:text-texto"
              >
                La playlist
              </a>
            )}
            <Link
              href="/galeria"
              className="underline underline-offset-4 transition-colors hover:text-texto"
            >
              Ir a la galería
            </Link>
          </div>
        </div>
      }
    >
      <motion.div
        variants={variantes}
        initial="oculta"
        animate="visible"
        className="relative rounded-3xl border border-borde-fuerte bg-superficie/80 p-5 shadow-[0_24px_70px_-30px_#000]"
      >
        <motion.div
          variants={linea}
          className="flex items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.3em] text-acento">
              Batopalooza
            </p>
            <p className="titulo mt-1 truncate text-2xl">{evento.titulo}</p>
          </div>
          <span className="shrink-0 rounded-full border border-borde px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-texto-tenue">
            Pase {codigo}
          </span>
        </motion.div>

        {/* Perforación de ticket: la línea punteada y las dos muescas. */}
        <div className="relative my-5" aria-hidden="true">
          <span className="absolute -left-7 top-1/2 size-4 -translate-y-1/2 rounded-full bg-fondo" />
          <span className="absolute -right-7 top-1/2 size-4 -translate-y-1/2 rounded-full bg-fondo" />
          <div className="border-t-2 border-dashed border-borde" />
        </div>

        <motion.div variants={linea}>
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-texto-tenue">
            A nombre de
          </p>
          <p className="titulo degradado mt-1 text-[clamp(1.75rem,8vw,2.5rem)]">
            {nombre}
          </p>
          {traidoPor && (
            <p className="mt-1 text-sm font-semibold text-texto-tenue">
              +1 de {traidoPor}
            </p>
          )}
        </motion.div>

        <motion.dl
          variants={linea}
          className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4"
        >
          <Dato
            etiqueta="Cuándo"
            valor={evento.fechaTexto}
            detalle={`${evento.horaInicio} — ${evento.horaFin}`}
          />
          <Dato
            etiqueta="Dónde"
            valor={evento.lugarNombre}
            detalle={evento.direccion}
          />
          <div className="col-span-2">
            <Dato etiqueta="Dress code" valor={evento.dressCode} />
          </div>
        </motion.dl>

        {cancion && (
          <motion.div variants={linea} className="mt-5">
            <p className="mb-2 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-texto-tenue">
              La que pediste
            </p>
            <FilaCancion
              pista={{
                id: cancion.spotify_track_id,
                titulo: cancion.titulo,
                artista: cancion.artista,
                coverUrl: cancion.cover_url,
                previewUrl: cancion.preview_url,
              }}
              seleccionada
              sonando={reproductor.sonando === cancion.spotify_track_id}
              cargandoPreview={reproductor.cargando === cancion.spotify_track_id}
              sinPreview={reproductor.sinPreview === cancion.spotify_track_id}
              alReproducir={() =>
                reproductor.alternar({
                  id: cancion.spotify_track_id,
                  titulo: cancion.titulo,
                  artista: cancion.artista,
                  previewUrl: cancion.preview_url,
                })
              }
            />
          </motion.div>
        )}
      </motion.div>

      <CuentaRegresiva pulso={pulso} />

      {/* Aquí es donde se pilla el correo equivocado: la tarjeta ya está a la
          vista y todavía no hay fotos que rescatar de la cuenta duplicada. */}
      <Identidad correo={correo} className="justify-center" />
    </MarcoSlide>
  );
}

function Dato({
  etiqueta,
  valor,
  detalle,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-texto-tenue">
        {etiqueta}
      </dt>
      <dd className="mt-1 text-sm font-semibold leading-snug text-texto">
        {valor}
        {detalle && (
          <span className="mt-0.5 block font-normal text-texto-tenue">
            {detalle}
          </span>
        )}
      </dd>
    </div>
  );
}

/** Reserva su alto siempre, para que la tarjeta no salte al montar el reloj. */
function CuentaRegresiva({ pulso }: { pulso: Pulso | null }) {
  return (
    <div className="flex min-h-[4.5rem] flex-col items-center justify-center gap-2">
      {pulso?.fase === "falta" && (
        <>
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.28em] text-texto-tenue">
            Falta
          </p>
          <div className="flex items-end gap-2">
            <Casilla valor={pulso.restante.dias} etiqueta="días" />
            <Casilla valor={pulso.restante.horas} etiqueta="hrs" />
            <Casilla valor={pulso.restante.minutos} etiqueta="min" />
            <Casilla valor={pulso.restante.segundos} etiqueta="seg" />
          </div>
        </>
      )}

      {pulso?.fase === "ahora" && (
        <p className="titulo text-2xl text-acento">Está pasando ahora mismo</p>
      )}

      {pulso?.fase === "paso" && (
        <p className="text-sm text-texto-tenue">
          Ya pasó. Gracias por venir — las fotos quedaron en la galería.
        </p>
      )}
    </div>
  );
}

function Casilla({ valor, etiqueta }: { valor: number; etiqueta: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="titulo text-3xl tabular-nums">
        {String(valor).padStart(2, "0")}
      </span>
      <span className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-texto-tenue">
        {etiqueta}
      </span>
    </div>
  );
}
