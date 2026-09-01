import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Aterrizaje alternativo con `token_hash`. A diferencia de /auth/callback,
 * este SÍ funciona si el invitado abre el correo en otro dispositivo.
 * Requiere personalizar la plantilla de correo en Supabase (ver README).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const proximo = searchParams.get("proximo");
  const destino = proximo?.startsWith("/") ? proximo : "/onboarding";

  if (!token_hash || !type) {
    return NextResponse.redirect(`${origin}/?error=enlace_invalido`);
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash });

  if (error) {
    return NextResponse.redirect(`${origin}/?error=enlace_expirado`);
  }

  return NextResponse.redirect(`${origin}${destino}`);
}
