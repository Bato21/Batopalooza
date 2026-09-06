import "server-only";

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { identidadDesdeJwt } from "@/lib/jwt";
import type { Invitado } from "@/lib/tipos";

export type SesionInvitado = {
  userId: string;
  email: string;
  invitado: Invitado;
};

/**
 * Devuelve la sesión con su fila de `guests`.
 * Si el trigger de auth no alcanzó a crear la fila, la crea aquí.
 * Devuelve null si no hay sesión.
 */
export async function obtenerSesionInvitado(): Promise<SesionInvitado | null> {
  const supabase = await crearClienteServidor();

  const identidad = await identidadDesdeJwt(supabase);

  if (!identidad) return null;

  const { data: existente } = await supabase
    .from("guests")
    .select("*")
    .eq("user_id", identidad.userId)
    .maybeSingle<Invitado>();

  if (existente) {
    return {
      userId: identidad.userId,
      email: identidad.email || existente.email,
      invitado: existente,
    };
  }

  const { data: creado, error } = await supabase
    .from("guests")
    .insert({ user_id: identidad.userId, email: identidad.email })
    .select("*")
    .single<Invitado>();

  if (error || !creado) return null;

  return { userId: identidad.userId, email: identidad.email, invitado: creado };
}
