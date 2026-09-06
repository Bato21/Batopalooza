import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { identidadDesdeJwt } from "@/lib/jwt";

/**
 * Autocompletado de "vengo con...".
 * Devuelve solo id, nombre y apodo (la función de Postgres no expone más).
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (q.length < 2) {
    return NextResponse.json({ resultados: [] });
  }

  const supabase = await crearClienteServidor();
  const identidad = await identidadDesdeJwt(supabase);

  if (!identidad) {
    return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  }

  // 40 búsquedas por minuto por invitado
  const { data: permitido } = await supabase.rpc("chequear_rate_limit", {
    p_clave: `buscar_invitados:${identidad.userId}`,
    p_limite: 40,
    p_ventana_seg: 60,
  });

  if (permitido === false) {
    return NextResponse.json(
      { error: "Demasiadas búsquedas seguidas. Espera unos segundos." },
      { status: 429 },
    );
  }

  const { data, error } = await supabase.rpc("buscar_invitados", { q });

  if (error) {
    return NextResponse.json({ error: "Error al buscar" }, { status: 500 });
  }

  return NextResponse.json({ resultados: data ?? [] });
}
