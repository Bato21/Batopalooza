import "server-only";

import { crearClienteAdmin } from "@/lib/supabase/admin";
import { nombreVisible } from "@/lib/tipos";
import { esTragoValido, type EleccionTrago } from "@/lib/tragos";

/**
 * Quién eligió qué trago. Va con service_role porque RLS solo deja leer la
 * fila propia, y aquí la gracia es ver las de los demás; se devuelve solo el
 * nombre visible, nunca el correo.
 *
 * No exige el onboarding completo, a diferencia de la galería: quien está
 * eligiendo su trago es justamente quien necesita ver quién más lo quiere.
 */
export async function leerElecciones(): Promise<EleccionTrago[]> {
  const { data } = await crearClienteAdmin()
    .from("guests")
    .select("id, nombre, apodo, trago")
    .not("trago", "is", null)
    .order("created_at", { ascending: true })
    .returns<{ id: string; nombre: string | null; apodo: string | null; trago: string }[]>();

  return (data ?? [])
    .filter((fila) => esTragoValido(fila.trago))
    .map((fila) => ({
      guestId: fila.id,
      nombre: nombreVisible(fila),
      trago: fila.trago as EleccionTrago["trago"],
    }));
}
