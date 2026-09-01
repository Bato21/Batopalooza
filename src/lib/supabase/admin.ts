import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con service_role: SALTA RLS por completo.
 * Solo para rutas de admin y server actions de confianza. Nunca en el cliente.
 */
export function crearClienteAdmin() {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) {
    throw new Error(
      "Falta SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.",
    );
  }

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
