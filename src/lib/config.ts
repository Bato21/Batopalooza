import "server-only";

import { crearClienteAdmin } from "@/lib/supabase/admin";

/** Lee una clave de `config` saltando RLS (sirve para las privadas). */
export async function leerConfig(clave: string): Promise<string | null> {
  const supabase = crearClienteAdmin();
  const { data } = await supabase
    .from("config")
    .select("valor")
    .eq("clave", clave)
    .maybeSingle();

  return data?.valor?.trim() || null;
}

export async function leerVariasConfig(
  claves: string[],
): Promise<Record<string, string | null>> {
  const supabase = crearClienteAdmin();
  const { data } = await supabase
    .from("config")
    .select("clave, valor")
    .in("clave", claves);

  const salida: Record<string, string | null> = {};
  for (const clave of claves) salida[clave] = null;
  for (const fila of data ?? []) {
    salida[fila.clave as string] = (fila.valor as string | null)?.trim() || null;
  }
  return salida;
}

/** Escribe una clave de `config`. `publico` decide si el navegador puede leerla. */
export async function escribirConfig(
  clave: string,
  valor: string | null,
  publico = true,
): Promise<void> {
  const supabase = crearClienteAdmin();
  await supabase
    .from("config")
    .upsert(
      { clave, valor, publico, updated_at: new Date().toISOString() },
      { onConflict: "clave" },
    );
}
