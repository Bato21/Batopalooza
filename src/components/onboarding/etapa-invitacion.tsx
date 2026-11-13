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
  canciones: Cancion[];
  evento: ConfigEvento;
  /** `/api/calendario` con firma: el teléfono lo pide sin la cookie de sesión. */
  enlaceCalendario: string;
  /** Devuelve a la etapa 6 (canciones). Es la única edición que queda a mano desde aquí. */
  alCambiarCanciones: () => void;
};

/** Las dos salidas de arriba: mismo peso, mismo tamaño, se reparten el ancho. */
const ENLACE_NAV =
  "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-borde bg-superficie/60 px-4 text-sm font-semibold text-texto transition-colors hover:border-borde-fuerte hover:bg-superficie";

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
  canciones,
  evento,
  enlaceCalendario,
  alCambiarCanciones,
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
      encabezado={
        <nav
          aria-label="Secciones de la fiesta"
          className="flex items-center gap-2 pb-4 pt-[calc(env(safe-area-inset-top)+1.25rem)]"
        >
          {evento.playlistUrl && (
            <a
              href={evento.playlistUrl}
              target="_blank"
              rel="noreferrer"
              className={ENLACE_NAV}
            >
              <IconoPlaylist />
              La playlist
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-3.5 text-texto-tenue"
                role="img"
                aria-label="(se abre en Spotify)"
              >
                <path d="M7 17L17 7M9 7h8v8" />
              </svg>
            </a>
          )}
          <Link href="/galeria" className={ENLACE_NAV}>
            <IconoGaleria />
            La galería
          </Link>
        </nav>
      }
      pie={
        <a
          href={enlaceCalendario}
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

        {/* Perforación de ticket: la línea punteada y las dos muescas. Las
            muescas sobresalen 8 px de la tarjeta a propósito (la mitad de
            afuera se funde con el fondo); el overflow-x-hidden de MarcoSlide
            es lo que impide que esos 8 px abran un scroll horizontal. */}
        <div className="relative my-5" aria-hidden="true">
          <span className="absolute -left-7 top-1/2 size-4 -translate-y-1/2 rounded-full bg-fondo" />
          <span className="absolute -right-7 top-1/2 size-4 -translate-y-1/2 rounded-full bg-fondo" />
          <div className="border-t-2 border-dashed border-borde" />
        </div>

        <motion.div variants={linea}>
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-texto-tenue">
            A nombre de
          </p>
          <p className="titulo degradado mt-1 break-words text-[clamp(1.75rem,8vw,2.5rem)]">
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

        {/* Cambiar las canciones era lo único que se hacía volviendo con la
            flecha. Ahora el control dice lo que hace y está pegado a las
            canciones, en vez de ser una flecha genérica arriba. */}
        {canciones.length > 0 ? (
          <motion.div variants={linea} className="mt-5">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-texto-tenue">
                {canciones.length === 1 ? "La que pediste" : "Las que pediste"}
              </p>
              <button
                type="button"
                onClick={alCambiarCanciones}
                className="shrink-0 text-sm font-medium text-texto-tenue underline underline-offset-4 transition-colors hover:text-texto"
              >
                {canciones.length === 1 ? "Cambiarla" : "Cambiarlas"}
              </button>
            </div>
            <div className="space-y-2">
              {canciones.map((cancion) => (
                <FilaCancion
                  key={cancion.id}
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
              ))}
            </div>
          </motion.div>
        ) : (
          /* Sin canción no habría ningún control aquí, y sin la flecha de
             volver la etapa quedaría sin salida. */
          <motion.div variants={linea} className="mt-5">
            <button
              type="button"
              onClick={alCambiarCanciones}
              className="w-full rounded-2xl border border-dashed border-borde-fuerte px-4 py-3 text-sm font-semibold text-texto-tenue transition-colors hover:text-texto"
            >
              Te faltan tus canciones
            </button>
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

function IconoPlaylist() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0 text-acento"
      aria-hidden="true"
    >
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function IconoGaleria() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0 text-acento"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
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
