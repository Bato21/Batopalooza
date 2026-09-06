import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { identidadDesdeJwt } from "@/lib/jwt";

/**
 * Spotify dejó de entregar `preview_url` a las apps nuevas, así que cuando
 * viene null buscamos el preview de 30 s en iTunes por título + artista.
 * Cacheamos en memoria para no golpear a iTunes en cada play.
 */
const cache = new Map<string, { url: string | null; expira: number }>();
const DURACION_CACHE = 1000 * 60 * 60 * 6;

type ResultadoITunes = {
  results?: { previewUrl?: string; trackName?: string; artistName?: string }[];
};

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const titulo = searchParams.get("titulo")?.trim() ?? "";
  const artista = searchParams.get("artista")?.trim() ?? "";

  if (!titulo) {
    return NextResponse.json({ previewUrl: null });
  }

  const supabase = await crearClienteServidor();
  const identidad = await identidadDesdeJwt(supabase);

  if (!identidad) {
    return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  }

  const clave = `${titulo}|${artista}`.toLowerCase();
  const enCache = cache.get(clave);

  if (enCache && Date.now() < enCache.expira) {
    return NextResponse.json({ previewUrl: enCache.url, origen: "cache" });
  }

  const { data: permitido } = await supabase.rpc("chequear_rate_limit", {
    p_clave: `preview:${identidad.userId}`,
    p_limite: 40,
    p_ventana_seg: 60,
  });

  if (permitido === false) {
    return NextResponse.json({ previewUrl: null, error: "rate_limit" }, { status: 429 });
  }

  try {
    const url = new URL("https://itunes.apple.com/search");
    url.searchParams.set("term", `${titulo} ${artista}`.slice(0, 180));
    url.searchParams.set("entity", "song");
    url.searchParams.set("limit", "3");
    url.searchParams.set("country", "CL");

    const respuesta = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });

    if (!respuesta.ok) throw new Error(String(respuesta.status));

    const datos = (await respuesta.json()) as ResultadoITunes;
    const previewUrl =
      datos.results?.find((pista) => Boolean(pista.previewUrl))?.previewUrl ?? null;

    cache.set(clave, { url: previewUrl, expira: Date.now() + DURACION_CACHE });

    return NextResponse.json({ previewUrl, origen: "itunes" });
  } catch {
    return NextResponse.json({ previewUrl: null, error: "itunes_falló" });
  }
}
