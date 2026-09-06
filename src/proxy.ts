import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { identidadDesdeJwt } from "@/lib/jwt";

const RUTAS_PRIVADAS = ["/onboarding", "/galeria"];

/**
 * Refresca la sesión de Supabase en cada request (los tokens caducan)
 * y bloquea las rutas privadas para quien no ha iniciado sesión.
 */
export default async function proxy(request: NextRequest) {
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          respuesta = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            respuesta.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Importante: no meter lógica entre createServerClient y la lectura del
  // token, que es la que refresca la sesión.
  const identidad = await identidadDesdeJwt(supabase);

  const ruta = request.nextUrl.pathname;
  const esPrivada = RUTAS_PRIVADAS.some(
    (base) => ruta === base || ruta.startsWith(`${base}/`),
  );

  if (!identidad && esPrivada) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.searchParams.set("proximo", ruta);
    return NextResponse.redirect(url);
  }

  return respuesta;
}

export const config = {
  matcher: [
    /*
     * Todo excepto archivos estáticos e imágenes.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
