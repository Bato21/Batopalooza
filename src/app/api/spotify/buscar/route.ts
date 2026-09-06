import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { buscarCanciones } from "@/lib/spotify/servidor";
import { identidadDesdeJwt } from "@/lib/jwt";

/** Buscador de canciones. Client Credentials del lado del servidor. */
export async function GET(request: NextRequest) {
  const consulta = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (consulta.length < 2) {
    return NextResponse.json({ resultados: [] });
  }

  const supabase = await crearClienteServidor();
  const identidad = await identidadDesdeJwt(supabase);

  if (!identidad) {
    return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  }

  // 30 búsquedas por minuto por invitado
  const { data: permitido } = await supabase.rpc("chequear_rate_limit", {
    p_clave: `buscar_spotify:${identidad.userId}`,
    p_limite: 30,
    p_ventana_seg: 60,
  });

  if (permitido === false) {
    return NextResponse.json(
      { error: "Demasiadas búsquedas seguidas. Espera unos segundos." },
      { status: 429 },
    );
  }

  try {
    const resultados = await buscarCanciones(consulta.slice(0, 100));

    // Marcamos las que ya pidió alguien, para que no se repitan en la playlist.
    const { data: tomadas } = await supabase.rpc("canciones_tomadas", {
      p_ids: resultados.map((pista) => pista.id),
    });

    const porPista = new Map(
      ((tomadas ?? []) as { spotify_track_id: string; pedida_por: string; es_mia: boolean }[]).map(
        (fila) => [fila.spotify_track_id, fila],
      ),
    );

    return NextResponse.json({
      resultados: resultados.map((pista) => {
        const tomada = porPista.get(pista.id);
        return {
          ...pista,
          tomadaPor: tomada && !tomada.es_mia ? tomada.pedida_por : null,
          esMia: Boolean(tomada?.es_mia),
        };
      }),
    });
  } catch {
    return NextResponse.json(
      { error: "Spotify no respondió. Inténtalo de nuevo." },
      { status: 502 },
    );
  }
}
