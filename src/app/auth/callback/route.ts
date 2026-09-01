import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Aterrizaje del magic link (flujo PKCE): cambia el `code` por una sesión.
 * Solo funciona en el mismo navegador que pidió el enlace.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const proximo = searchParams.get("proximo");
  const destino = proximo?.startsWith("/") ? proximo : "/onboarding";

  if (!code) {
    return NextResponse.redirect(`${origin}/?error=enlace_invalido`);
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/?error=enlace_expirado`);
  }

  return NextResponse.redirect(`${origin}${destino}`);
}
