"use server";

import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { ComoNosConocemos, Invitado } from "@/lib/tipos";
import { ETAPA_MAX, ETAPA_MIN } from "@/lib/tipos";

export type Resultado =
  | { ok: true; invitado: Invitado }
  | { ok: false; error: string };

const OPCIONES_VALIDAS: ComoNosConocemos[] = [
  "colegio",
  "universidad",
  "trabajo",
  "familia",
  "barrio",
  "otro",
];

const SIN_SESION = "Tu sesión expiró. Recarga la página y vuelve a entrar.";
const SIN_GUARDAR = "No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.";

function limpiar(texto: string): string {
  return texto.trim().replace(/\s+/g, " ");
}

/**
 * Escribe los cambios en la fila del invitado y deja `etapa_actual` en la
 * etapa más lejana que ha alcanzado (nunca retrocede, así al volver
 * después de cerrar el navegador aterriza donde quedó).
 */
async function actualizarInvitado(
  cambios: Partial<Invitado>,
  etapaSiguiente: number,
): Promise<Resultado> {
  const supabase = await crearClienteServidor();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: SIN_SESION };

  const { data: actual } = await supabase
    .from("guests")
    .select("etapa_actual")
    .eq("user_id", user.id)
    .maybeSingle();

  const etapa = Math.min(
    ETAPA_MAX,
    Math.max(actual?.etapa_actual ?? ETAPA_MIN, etapaSiguiente),
  );

  const { data, error } = await supabase
    .from("guests")
    .update({ ...cambios, etapa_actual: etapa })
    .eq("user_id", user.id)
    .select("*")
    .single<Invitado>();

  if (error || !data) return { ok: false, error: SIN_GUARDAR };

  return { ok: true, invitado: data };
}

/** Etapa 1 · Nombre */
export async function guardarNombre(valor: string): Promise<Resultado> {
  const nombre = limpiar(valor);

  if (nombre.length < 2) {
    return { ok: false, error: "Escribe tu nombre, aunque sea corto." };
  }
  if (nombre.length > 60) {
    return { ok: false, error: "Ese nombre es demasiado largo." };
  }

  return actualizarInvitado({ nombre }, 2);
}

/** Etapa 2 · Apodo (opcional) */
export async function guardarApodo(valor: string | null): Promise<Resultado> {
  const apodo = valor === null ? null : limpiar(valor);

  if (apodo && apodo.length > 40) {
    return { ok: false, error: "Ese apodo es demasiado largo." };
  }

  return actualizarInvitado({ apodo: apodo || null }, 3);
}

/** Etapa 3 · ¿De dónde nos conocemos? */
export async function guardarConocemos(
  opcion: ComoNosConocemos,
  otro: string | null,
): Promise<Resultado> {
  if (!OPCIONES_VALIDAS.includes(opcion)) {
    return { ok: false, error: "Esa opción no existe." };
  }

  if (opcion === "otro") {
    const detalle = limpiar(otro ?? "");
    if (detalle.length < 2) {
      return { ok: false, error: "Cuéntanos de dónde nos conocemos." };
    }
    if (detalle.length > 80) {
      return { ok: false, error: "Resúmelo un poco más." };
    }
    return actualizarInvitado(
      { como_nos_conocemos: "otro", como_nos_conocemos_otro: detalle },
      4,
    );
  }

  return actualizarInvitado(
    { como_nos_conocemos: opcion, como_nos_conocemos_otro: null },
    4,
  );
}

/** Etapa 4 · ¿Vienes con alguien? */
export async function guardarAcompanante(
  eleccion:
    | { tipo: "solo" }
    | { tipo: "invitado"; invitadoId: string }
    | { tipo: "texto"; texto: string },
): Promise<Resultado> {
  if (eleccion.tipo === "solo") {
    return actualizarInvitado(
      { acompanante_de_id: null, acompanante_de_texto: null },
      5,
    );
  }

  if (eleccion.tipo === "invitado") {
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { ok: false, error: SIN_SESION };

    const { data: propio } = await supabase
      .from("guests")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (propio?.id === eleccion.invitadoId) {
      return { ok: false, error: "No puedes venir contigo mismo." };
    }

    return actualizarInvitado(
      { acompanante_de_id: eleccion.invitadoId, acompanante_de_texto: null },
      5,
    );
  }

  const texto = limpiar(eleccion.texto);
  if (texto.length < 2) {
    return { ok: false, error: "Escribe el nombre de la persona." };
  }
  if (texto.length > 60) {
    return { ok: false, error: "Ese nombre es demasiado largo." };
  }

  return actualizarInvitado(
    { acompanante_de_id: null, acompanante_de_texto: texto },
    5,
  );
}
