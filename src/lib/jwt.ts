import type { SupabaseClient } from "@supabase/supabase-js";

export type Identidad = {
  userId: string;
  email: string;
};

/**
 * Quién pide, leído de su token.
 *
 * `getClaims()` y no `getUser()`: el proyecto firma los JWT con claves
 * asimétricas (ES256), así que la firma se verifica aquí mismo con WebCrypto
 * en vez de preguntarle al servidor de Auth. Eso quita una ida y vuelta a
 * Supabase de *cada* request — el proxy corre en todas.
 *
 * Sigue siendo seguro: se valida la firma, no se confía en la cookie. Y si el
 * token está por caducar refresca la sesión antes de validarlo, que es lo que
 * el proxy necesita que siga ocurriendo.
 *
 * El juego de claves (`jwks.json`) se cachea en el proceso; en un arranque en
 * frío se baja una vez.
 */
export async function identidadDesdeJwt(
  supabase: SupabaseClient,
): Promise<Identidad | null> {
  const { data, error } = await supabase.auth.getClaims();

  const sub = data?.claims?.sub;
  if (error || !sub) return null;

  return { userId: sub, email: data.claims.email ?? "" };
}
