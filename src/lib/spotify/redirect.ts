import type { NextRequest } from "next/server";

/**
 * Spotify ya no acepta `http://localhost` como redirect URI, pero sí la IP
 * de loopback. En producción devuelve el origen tal cual.
 */
export function calcularRedirectUri(request: NextRequest): string {
  const origen = request.nextUrl.origin.replace("//localhost", "//127.0.0.1");
  return `${origen}/api/spotify/callback`;
}
