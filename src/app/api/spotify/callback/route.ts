import { NextResponse, type NextRequest } from "next/server";
import { esAdmin } from "@/lib/admin-auth";
import { leerConfig } from "@/lib/config";
import { asegurarPlaylist, canjearCodigo } from "@/lib/spotify/servidor";
import { calcularRedirectUri } from "@/lib/spotify/redirect";

export async function GET(request: NextRequest) {
  const origen = request.nextUrl.origin;
  const destino = (parametros: string) =>
    NextResponse.redirect(`${origen}/admin/spotify?${parametros}`);

  if (!(await esAdmin())) {
    return NextResponse.redirect(`${origen}/admin/login`);
  }

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const estado = searchParams.get("state");
  const errorSpotify = searchParams.get("error");

  if (errorSpotify) {
    return destino(`error=${encodeURIComponent(errorSpotify)}`);
  }

  const estadoGuardado = request.cookies.get("spotify_estado")?.value;

  if (!code || !estado || !estadoGuardado || estado !== estadoGuardado) {
    return destino("error=estado_invalido");
  }

  const canje = await canjearCodigo(code, calcularRedirectUri(request));

  if (!canje.ok) {
    return destino(`error=${encodeURIComponent(canje.error ?? "canje_fallido")}`);
  }

  const titulo = (await leerConfig("evento_titulo")) ?? "Bato cumple 24";
  const playlist = await asegurarPlaylist(titulo);

  const respuesta = playlist.ok
    ? destino("estado=conectado")
    : destino(`error=${encodeURIComponent(playlist.error ?? "playlist_fallida")}`);

  respuesta.cookies.delete("spotify_estado");
  return respuesta;
}
