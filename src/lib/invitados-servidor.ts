import "server-only";

import { crearClienteAdmin } from "@/lib/supabase/admin";
import {
  nombreVisible,
  type ComoNosConocemos,
  type InvitadoConfirmado,
} from "@/lib/tipos";

/**
 * Quién viene. Va con service_role por lo mismo que `leerElecciones`: RLS
 * solo deja leer la fila propia. Sale el nombre visible y de dónde nos
 * conocemos, nunca el correo ni el texto libre de "otro".
 *
 * Solo cuenta a quien terminó el onboarding: el que se quedó a medias todavía
 * no confirmó.
 */
export async function leerInvitados(): Promise<InvitadoConfirmado[]> {
  const { data } = await crearClienteAdmin()
    .from("guests")
    .select("id, nombre, apodo, como_nos_conocemos, acompanante_de_id, acompanante_de_texto")
    .eq("completado", true)
    .order("created_at", { ascending: true })
    .returns<
      {
        id: string;
        nombre: string | null;
        apodo: string | null;
        como_nos_conocemos: ComoNosConocemos | null;
        acompanante_de_id: string | null;
        acompanante_de_texto: string | null;
      }[]
    >();

  return (data ?? []).map((fila) => ({
    guestId: fila.id,
    nombre: nombreVisible(fila),
    comoNosConocemos: fila.como_nos_conocemos,
    acompananteDeId: fila.acompanante_de_id,
    acompananteDeTexto: fila.acompanante_de_texto?.trim() || null,
  }));
}
