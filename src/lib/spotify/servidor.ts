import "server-only";

import { escribirConfig, leerConfig, leerVariasConfig } from "@/lib/config";

const CUENTAS = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";

export const SCOPES_HOST = [
  "playlist-modify-public",
  "playlist-modify-private",
  "playlist-read-private",
].join(" ");

export type CancionSpotify = {
  id: string;
  titulo: string;
  artista: string;
  album: string | null;
  coverUrl: string | null;
  previewUrl: string | null;
  urlSpotify: string;
};

function credenciales() {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secreto = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secreto) {
    throw new Error("Faltan SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET.");
  }
  return {
    id,
    basic: Buffer.from(`${id}:${secreto}`).toString("base64"),
  };
}

/* ------------------------------------------------------------------ *
 * Token de aplicación (Client Credentials) para el buscador público
 * ------------------------------------------------------------------ */

let tokenApp: { valor: string; expiraEn: number } | null = null;

async function obtenerTokenApp(): Promise<string> {
  // Se renueva 60 s antes de que caduque.
  if (tokenApp && Date.now() < tokenApp.expiraEn - 60_000) {
    return tokenApp.valor;
  }

  const { basic } = credenciales();
  const respuesta = await fetch(`${CUENTAS}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });

  if (!respuesta.ok) {
    throw new Error(`Spotify no entregó token de app (${respuesta.status})`);
  }

  const datos = (await respuesta.json()) as {
    access_token: string;
    expires_in: number;
  };

  tokenApp = {
    valor: datos.access_token,
    expiraEn: Date.now() + datos.expires_in * 1000,
  };

  return tokenApp.valor;
}

type PistaCruda = {
  id: string;
  name: string;
  preview_url: string | null;
  external_urls: { spotify: string };
  album: { name: string; images: { url: string; width: number }[] };
  artists: { name: string }[];
};

function normalizar(pista: PistaCruda): CancionSpotify {
  const imagenes = [...(pista.album?.images ?? [])].sort(
    (a, b) => (a.width ?? 0) - (b.width ?? 0),
  );
  // La segunda más pequeña (~300 px) se ve bien y pesa poco.
  const cover = imagenes[1] ?? imagenes[0] ?? null;

  return {
    id: pista.id,
    titulo: pista.name,
    artista: pista.artists?.map((a) => a.name).join(", ") || "Desconocido",
    album: pista.album?.name ?? null,
    coverUrl: cover?.url ?? null,
    previewUrl: pista.preview_url,
    urlSpotify: pista.external_urls?.spotify ?? `https://open.spotify.com/track/${pista.id}`,
  };
}

export async function buscarCanciones(
  consulta: string,
  limite = 8,
): Promise<CancionSpotify[]> {
  const token = await obtenerTokenApp();
  const url = new URL(`${API}/search`);
  url.searchParams.set("q", consulta);
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", String(limite));
  url.searchParams.set("market", "CL");

  const respuesta = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!respuesta.ok) {
    throw new Error(`Búsqueda de Spotify falló (${respuesta.status})`);
  }

  const datos = (await respuesta.json()) as { tracks?: { items: PistaCruda[] } };
  return (datos.tracks?.items ?? []).filter(Boolean).map(normalizar);
}

/** Relee la pista desde Spotify: nunca confiamos en lo que manda el cliente. */
export async function obtenerCancion(id: string): Promise<CancionSpotify | null> {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) return null;

  const token = await obtenerTokenApp();
  const respuesta = await fetch(`${API}/tracks/${id}?market=CL`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!respuesta.ok) return null;

  return normalizar((await respuesta.json()) as PistaCruda);
}

/* ------------------------------------------------------------------ *
 * Token del host (OAuth) para escribir en la playlist real
 * ------------------------------------------------------------------ */

let tokenHost: { valor: string; expiraEn: number } | null = null;

/** Devuelve un access token del host, o null si todavía no conectó Spotify. */
export async function obtenerTokenHost(): Promise<string | null> {
  if (tokenHost && Date.now() < tokenHost.expiraEn - 60_000) {
    return tokenHost.valor;
  }

  const refresh = await leerConfig("spotify_refresh_token");
  if (!refresh) return null;

  const { basic } = credenciales();
  const respuesta = await fetch(`${CUENTAS}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refresh,
    }),
    cache: "no-store",
  });

  if (!respuesta.ok) return null;

  const datos = (await respuesta.json()) as {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
  };

  // Spotify a veces rota el refresh token: hay que guardar el nuevo.
  if (datos.refresh_token && datos.refresh_token !== refresh) {
    await escribirConfig("spotify_refresh_token", datos.refresh_token, false);
  }

  tokenHost = {
    valor: datos.access_token,
    expiraEn: Date.now() + datos.expires_in * 1000,
  };

  return tokenHost.valor;
}

/** Cambia el `code` del OAuth por tokens y los guarda. */
export async function canjearCodigo(
  code: string,
  redirectUri: string,
): Promise<{ ok: boolean; error?: string }> {
  const { basic } = credenciales();

  const respuesta = await fetch(`${CUENTAS}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
    cache: "no-store",
  });

  if (!respuesta.ok) {
    return { ok: false, error: `Spotify rechazó el código (${respuesta.status})` };
  }

  const datos = (await respuesta.json()) as {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
  };

  if (!datos.refresh_token) {
    return { ok: false, error: "Spotify no devolvió refresh token." };
  }

  await escribirConfig("spotify_refresh_token", datos.refresh_token, false);

  tokenHost = {
    valor: datos.access_token,
    expiraEn: Date.now() + datos.expires_in * 1000,
  };

  return { ok: true };
}

export function urlAutorizacion(estado: string, redirectUri: string): string {
  const { id } = credenciales();
  const url = new URL(`${CUENTAS}/authorize`);
  url.searchParams.set("client_id", id);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", SCOPES_HOST);
  url.searchParams.set("state", estado);
  url.searchParams.set("show_dialog", "true");
  return url.toString();
}

async function pedirComoHost(
  ruta: string,
  opciones: RequestInit = {},
): Promise<{ ok: boolean; estado: number; datos?: unknown; error?: string }> {
  const token = await obtenerTokenHost();
  if (!token) {
    return { ok: false, estado: 0, error: "Spotify no está conectado." };
  }

  const respuesta = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: {
      ...(opciones.headers ?? {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!respuesta.ok) {
    const cuerpo = await respuesta.text();
    return {
      ok: false,
      estado: respuesta.status,
      error: `Spotify respondió ${respuesta.status}: ${cuerpo.slice(0, 200)}`,
    };
  }

  const texto = await respuesta.text();
  return { ok: true, estado: respuesta.status, datos: texto ? JSON.parse(texto) : null };
}

export type EstadoSpotify = {
  conectado: boolean;
  playlistId: string | null;
  playlistUrl: string | null;
  nombreCuenta: string | null;
};

export async function estadoSpotify(): Promise<EstadoSpotify> {
  const config = await leerVariasConfig([
    "spotify_refresh_token",
    "spotify_playlist_id",
    "spotify_playlist_url",
    "spotify_cuenta",
  ]);

  return {
    conectado: Boolean(config.spotify_refresh_token),
    playlistId: config.spotify_playlist_id,
    playlistUrl: config.spotify_playlist_url,
    nombreCuenta: config.spotify_cuenta,
  };
}

/** Crea la playlist del evento si todavía no existe y la guarda en config. */
export async function asegurarPlaylist(
  nombre: string,
): Promise<{ ok: boolean; playlistId?: string; playlistUrl?: string; error?: string }> {
  const yaExiste = await leerConfig("spotify_playlist_id");

  if (yaExiste) {
    const revision = await pedirComoHost(`/playlists/${yaExiste}?fields=id`);
    if (revision.ok) {
      const url = await leerConfig("spotify_playlist_url");
      return { ok: true, playlistId: yaExiste, playlistUrl: url ?? undefined };
    }
  }

  const yo = await pedirComoHost("/me");
  if (!yo.ok) return { ok: false, error: yo.error };

  const perfil = yo.datos as { id: string; display_name?: string };
  await escribirConfig("spotify_cuenta", perfil.display_name ?? perfil.id, false);

  // `/users/{id}/playlists` responde 403 desde la migración de la Web API de
  // febrero de 2026: las apps en Development Mode tienen que usar `/me/playlists`.
  const creada = await pedirComoHost("/me/playlists", {
    method: "POST",
    body: JSON.stringify({
      name: nombre,
      description: "La playlist que armaron los invitados, hasta tres canciones por persona.",
      public: true,
    }),
  });

  if (!creada.ok) return { ok: false, error: creada.error };

  const playlist = creada.datos as {
    id: string;
    external_urls: { spotify: string };
  };

  await escribirConfig("spotify_playlist_id", playlist.id, true);
  await escribirConfig("spotify_playlist_url", playlist.external_urls.spotify, true);

  return {
    ok: true,
    playlistId: playlist.id,
    playlistUrl: playlist.external_urls.spotify,
  };
}

export async function agregarPistaAPlaylist(
  trackId: string,
): Promise<{ ok: boolean; error?: string }> {
  const playlistId = await leerConfig("spotify_playlist_id");
  if (!playlistId) return { ok: false, error: "No hay playlist configurada." };

  // En febrero de 2026 estos endpoints pasaron de `/tracks` a `/items`.
  const resultado = await pedirComoHost(`/playlists/${playlistId}/items`, {
    method: "POST",
    body: JSON.stringify({ uris: [`spotify:track:${trackId}`] }),
  });

  return resultado.ok ? { ok: true } : { ok: false, error: resultado.error };
}

export async function quitarPistaDePlaylist(
  trackId: string,
): Promise<{ ok: boolean; error?: string }> {
  const playlistId = await leerConfig("spotify_playlist_id");
  if (!playlistId) return { ok: false, error: "No hay playlist configurada." };

  // Además del path, el cuerpo cambió de `tracks` a `items`.
  const resultado = await pedirComoHost(`/playlists/${playlistId}/items`, {
    method: "DELETE",
    body: JSON.stringify({ items: [{ uri: `spotify:track:${trackId}` }] }),
  });

  return resultado.ok ? { ok: true } : { ok: false, error: resultado.error };
}

/** Desconecta la cuenta del host (borra el refresh token). */
export async function desconectarSpotify(): Promise<void> {
  await escribirConfig("spotify_refresh_token", null, false);
  tokenHost = null;
}
