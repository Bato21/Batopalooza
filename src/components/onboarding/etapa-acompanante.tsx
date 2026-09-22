"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { guardarAcompanante } from "@/app/onboarding/acciones";
import { MarcoSlide } from "@/components/onboarding/marco-slide";
import type { Avanzar } from "@/components/onboarding/motor";
import { Boton } from "@/components/ui/boton";
import type { Invitado, InvitadoMinimo } from "@/lib/tipos";
import { MAX_ACOMPANANTES, nombreVisible } from "@/lib/tipos";

type Props = {
  invitado: Invitado;
  nombreAcompanante: string | null;
  avanzar: Avanzar;
};

type Modo = "sin_elegir" | "solo" | "acompanante";

/**
 * Etapa 4 · Quién te trae.
 *
 * Hay dos formas de estar en la fiesta: te invitó Bato, o vienes como el +1 de
 * alguien a quien sí invitó (una pareja, un grupo de amigos). El segundo caso
 * casi nunca conoce a Bato, así que el buscador no puede ser la única salida:
 * la persona que lo trae puede no haberse registrado todavía.
 *
 * Nadie puede traer más de `MAX_ACOMPANANTES`: quien llegó al tope sigue
 * apareciendo en la búsqueda, pero apagado y con el motivo a la vista.
 */

const RETARDO_BUSQUEDA = 300;

export function EtapaAcompanante({ invitado, nombreAcompanante, avanzar }: Props) {
  const yaEligioAcompanante =
    Boolean(invitado.acompanante_de_id) || Boolean(invitado.acompanante_de_texto);

  const consultaInicial = (
    nombreAcompanante ??
    invitado.acompanante_de_texto ??
    ""
  ).trim();

  const [modo, setModo] = useState<Modo>(
    yaEligioAcompanante ? "acompanante" : "sin_elegir",
  );
  const [consulta, setConsulta] = useState(consultaInicial);
  const [resultados, setResultados] = useState<InvitadoMinimo[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [busco, setBusco] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  function guardar(
    eleccion: Parameters<typeof guardarAcompanante>[0],
    nombreElegido: string | null,
  ) {
    if (eleccion.tipo === "texto" && eleccion.texto.trim().length < 2) {
      setError("Escribe el nombre de la persona.");
      return;
    }

    const optimista: Invitado = {
      ...invitado,
      acompanante_de_id:
        eleccion.tipo === "invitado" ? eleccion.invitadoId : null,
      acompanante_de_texto:
        eleccion.tipo === "texto"
          ? eleccion.texto.trim().replace(/\s+/g, " ")
          : null,
    };

    avanzar(optimista, {
      guardado: guardarAcompanante(eleccion),
      nombreAcompanante: nombreElegido,
    });
  }

  const termino = consulta.trim();
  const sinResultados =
    busco && !buscando && termino.length >= 2 && resultados.length === 0;

  return (
    <MarcoSlide
      volanta="Casi"
      titulo={
        modo === "acompanante" ? "¿De quién eres el +1?" : "¿Quién te invitó?"
      }
      descripcion={
        modo === "acompanante"
          ? "Búscala por nombre o apodo. Si todavía no se ha registrado, escríbelo igual."
          : "Si te trajo un amigo, no hace falta que conozcas a Bato."
      }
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
              onClick={() => guardar({ tipo: "solo" }, null)}
              className="flex items-center gap-4 rounded-3xl border-2 border-borde bg-superficie/60 p-5 text-left transition-all duration-200 hover:border-borde-fuerte active:scale-[0.98]"
            >
              <span className="text-4xl" aria-hidden="true">
                🕺
              </span>
              <span className="flex-1">
                <span className="titulo block text-2xl">Me invitó Bato</span>
                <span className="text-sm text-texto-tenue">
                  Vengo por mi cuenta
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setModo("acompanante")}
              className="flex items-center gap-4 rounded-3xl border-2 border-borde bg-superficie/60 p-5 text-left transition-all duration-200 hover:border-borde-fuerte active:scale-[0.98]"
            >
              <span className="text-4xl" aria-hidden="true">
                👯
              </span>
              <span className="flex-1">
                <span className="titulo block text-2xl">Soy el +1 de alguien</span>
                <span className="text-sm text-texto-tenue">
                  Vengo con un invitado: su pareja, su grupo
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
              placeholder="Nombre o apodo de esa persona"
              value={consulta}
              onChange={(evento) => alEscribir(evento.target.value)}
              className="campo text-2xl"
              aria-label="Busca a la persona que te trae"
            />

            <div className="min-h-[8rem]">
              {buscando && (
                <p className="px-1 py-3 text-sm text-texto-tenue">Buscando…</p>
              )}

              {!buscando && resultados.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {resultados.map((persona) => {
                    const lleno = persona.acompanantes >= MAX_ACOMPANANTES;

                    return (
                      <li key={persona.id}>
                        <button
                          type="button"
                          disabled={lleno}
                          onClick={() =>
                            guardar(
                              { tipo: "invitado", invitadoId: persona.id },
                              nombreVisible(persona),
                            )
                          }
                          className={
                            lleno
                              ? "flex w-full cursor-not-allowed items-center gap-3 rounded-2xl border border-dashed border-borde bg-superficie/30 px-4 py-3 text-left opacity-60"
                              : "flex w-full items-center gap-3 rounded-2xl border border-borde bg-superficie/60 px-4 py-3 text-left transition-all duration-150 hover:border-acento active:scale-[0.98]"
                          }
                        >
                          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primario/20 text-lg font-bold text-primario-suave">
                            {nombreVisible(persona).charAt(0).toUpperCase()}
                          </span>
                          <span className="flex-1">
                            <span className="block font-semibold">
                              {nombreVisible(persona)}
                            </span>
                            {/* Quien está lleno igual se muestra: si desapareciera
                                de la lista, el invitado pensaría que no se ha
                                registrado y lo escribiría a mano. */}
                            {lleno ? (
                              <span className="block text-sm text-texto-tenue">
                                Ya viene con {MAX_ACOMPANANTES} +1
                              </span>
                            ) : (
                              persona.apodo &&
                              persona.nombre && (
                                <span className="block text-sm text-texto-tenue">
                                  {persona.nombre}
                                </span>
                              )
                            )}
                          </span>
                          {lleno && (
                            <span className="shrink-0 rounded-full border border-borde px-2.5 py-1 text-xs font-medium text-texto-tenue">
                              Sin cupo
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* El buscador solo ve a quien ya se registró, así que escribir
                  el nombre a mano tiene que estar siempre a mano: la persona
                  que te trae puede no haber entrado todavía, o llamarse igual
                  que alguien de la lista. */}
              {!buscando && busco && termino.length >= 2 && (
                <div
                  className={
                    sinResultados
                      ? "rounded-2xl border border-dashed border-borde-fuerte p-4"
                      : "mt-3 border-t border-borde pt-3"
                  }
                >
                  <p className="text-sm text-texto-tenue">
                    {sinResultados
                      ? "Nadie con ese nombre se ha registrado todavía. Da lo mismo: escríbelo y seguimos."
                      : "¿No es ninguno de esos?"}
                  </p>
                  <Boton
                    type="button"
                    variante="borde"
                    onClick={() =>
                      guardar({ tipo: "texto", texto: consulta }, null)
                    }
                    className="mt-3 h-12 w-full"
                  >
                    Soy el +1 de “{termino}”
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
