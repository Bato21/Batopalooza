"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { guardarAcompanante } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import { Boton } from "@/components/ui/boton";
import type { Invitado, InvitadoMinimo } from "@/lib/tipos";
import { nombreVisible } from "@/lib/tipos";

type Props = {
  invitado: Invitado;
  nombreAcompanante: string | null;
  avanzar: (invitado: Invitado, nombreAcompanante?: string | null) => void;
};

type Modo = "sin_elegir" | "solo" | "acompanante";

const RETARDO_BUSQUEDA = 300;

export function EtapaAcompanante({ invitado, nombreAcompanante, avanzar }: Props) {
  const yaEligioAcompanante =
    Boolean(invitado.acompanante_de_id) || Boolean(invitado.acompanante_de_texto);

  const [modo, setModo] = useState<Modo>(
    yaEligioAcompanante ? "acompanante" : "sin_elegir",
  );
  const [consulta, setConsulta] = useState(
    nombreAcompanante ?? invitado.acompanante_de_texto ?? "",
  );
  const [resultados, setResultados] = useState<InvitadoMinimo[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [busco, setBusco] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Al desmontar: corta el debounce y la petición en vuelo.
  useEffect(
    () => () => {
      if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  async function buscar(termino: string) {
    abortRef.current?.abort();
    const control = new AbortController();
    abortRef.current = control;

    try {
      const respuesta = await fetch(
        `/api/invitados/buscar?q=${encodeURIComponent(termino)}`,
        { signal: control.signal },
      );

      if (!respuesta.ok) {
        if (respuesta.status === 429) {
          setError("Vas muy rápido. Espera unos segundos.");
        }
        setResultados([]);
        return;
      }

      const datos = (await respuesta.json()) as { resultados: InvitadoMinimo[] };
      setResultados(datos.resultados ?? []);
      setError(null);
    } catch (fallo) {
      if ((fallo as Error).name === "AbortError") return;
      setResultados([]);
    } finally {
      if (!control.signal.aborted) {
        setBuscando(false);
        setBusco(true);
      }
    }
  }

  /** Debounce de 300 ms sobre cada tecla. */
  function alEscribir(valor: string) {
    setConsulta(valor);

    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    const termino = valor.trim();

    if (termino.length < 2) {
      abortRef.current?.abort();
      setResultados([]);
      setBusco(false);
      setBuscando(false);
      return;
    }

    setBuscando(true);
    temporizadorRef.current = setTimeout(() => {
      void buscar(termino);
    }, RETARDO_BUSQUEDA);
  }

  async function guardar(
    eleccion: Parameters<typeof guardarAcompanante>[0],
    marca: string,
    nombreElegido: string | null,
  ) {
    if (guardando) return;

    setGuardando(marca);
    setError(null);

    const resultado = await guardarAcompanante(eleccion);

    if (!resultado.ok) {
      setError(resultado.error);
      setGuardando(null);
      return;
    }

    avanzar(resultado.invitado, nombreElegido);
  }

  const termino = consulta.trim();
  const sinResultados =
    busco && !buscando && termino.length >= 2 && resultados.length === 0;

  return (
    <MarcoSlide
      volanta="Casi"
      titulo="¿Vienes con alguien?"
      error={error}
      centrado={modo !== "acompanante"}
      pie={
        modo === "acompanante" ? (
          <button
            type="button"
            onClick={() => {
              setModo("sin_elegir");
              setConsulta("");
              setResultados([]);
              setBusco(false);
              setError(null);
            }}
            className="w-full text-center text-sm font-medium text-texto-tenue underline underline-offset-4 hover:text-texto"
          >
            Mejor cambio de opción
          </button>
        ) : null
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {modo !== "acompanante" ? (
          <motion.div
            key="opciones"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col gap-3"
          >
            <button
              type="button"
              onClick={() => guardar({ tipo: "solo" }, "solo", null)}
              disabled={Boolean(guardando)}
              className="flex items-center gap-4 rounded-3xl border-2 border-borde bg-superficie/60 p-5 text-left transition-all duration-200 hover:border-borde-fuerte active:scale-[0.98] disabled:opacity-60"
            >
              <span className="text-4xl" aria-hidden="true">
                🕺
              </span>
              <span className="flex-1">
                <span className="titulo block text-2xl">Vengo solo</span>
                <span className="text-sm text-texto-tenue">
                  Llego por mi cuenta
                </span>
              </span>
              {guardando === "solo" && (
                <span
                  aria-hidden="true"
                  className="size-5 animate-spin rounded-full border-2 border-acento border-t-transparent"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setModo("acompanante")}
              disabled={Boolean(guardando)}
              className="flex items-center gap-4 rounded-3xl border-2 border-borde bg-superficie/60 p-5 text-left transition-all duration-200 hover:border-borde-fuerte active:scale-[0.98] disabled:opacity-60"
            >
              <span className="text-4xl" aria-hidden="true">
                👯
              </span>
              <span className="flex-1">
                <span className="titulo block text-2xl">Soy acompañante de…</span>
                <span className="text-sm text-texto-tenue">
                  Vengo con alguien que ya está invitado
                </span>
              </span>
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="busqueda"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col gap-4"
          >
            <input
              autoFocus
              type="text"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={60}
              placeholder="Nombre o apodo"
              value={consulta}
              onChange={(evento) => alEscribir(evento.target.value)}
              className="campo text-2xl"
              aria-label="Busca a la persona con la que vienes"
            />

            <div className="min-h-[8rem]">
              {buscando && (
                <p className="px-1 py-3 text-sm text-texto-tenue">Buscando…</p>
              )}

              {!buscando && resultados.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {resultados.map((persona) => (
                    <li key={persona.id}>
                      <button
                        type="button"
                        onClick={() =>
                          guardar(
                            { tipo: "invitado", invitadoId: persona.id },
                            persona.id,
                            nombreVisible(persona),
                          )
                        }
                        disabled={Boolean(guardando)}
                        className="flex w-full items-center gap-3 rounded-2xl border border-borde bg-superficie/60 px-4 py-3 text-left transition-all duration-150 hover:border-acento active:scale-[0.98] disabled:opacity-60"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primario/20 text-lg font-bold text-primario-suave">
                          {nombreVisible(persona).charAt(0).toUpperCase()}
                        </span>
                        <span className="flex-1">
                          <span className="block font-semibold">
                            {nombreVisible(persona)}
                          </span>
                          {persona.apodo && persona.nombre && (
                            <span className="block text-sm text-texto-tenue">
                              {persona.nombre}
                            </span>
                          )}
                        </span>
                        {guardando === persona.id && (
                          <span
                            aria-hidden="true"
                            className="size-4 animate-spin rounded-full border-2 border-acento border-t-transparent"
                          />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {sinResultados && (
                <div className="rounded-2xl border border-dashed border-borde-fuerte p-4">
                  <p className="text-sm text-texto-tenue">
                    Nadie con ese nombre se ha registrado todavía. Puedes
                    escribirlo igual.
                  </p>
                  <Boton
                    type="button"
                    variante="borde"
                    cargando={guardando === "texto"}
                    onClick={() =>
                      guardar({ tipo: "texto", texto: consulta }, "texto", null)
                    }
                    className="mt-3 h-12 w-full"
                  >
                    Vengo con “{termino}”
                  </Boton>
                </div>
              )}

              {!buscando && !busco && termino.length < 2 && (
                <p className="px-1 py-3 text-sm text-texto-tenue">
                  Escribe al menos dos letras.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MarcoSlide>
  );
}
