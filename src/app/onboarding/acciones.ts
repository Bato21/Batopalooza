"use server";

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import {
  agregarPistaAPlaylist,
  obtenerCancion,
  quitarPistaDePlaylist,
} from "@/lib/spotify/servidor";
import { procesarPendientes } from "@/lib/spotify/cola";
import type { Cancion, ComoNosConocemos, Invitado } from "@/lib/tipos";
import { ETAPA_MAX, ETAPA_MIN, nombreVisible } from "@/lib/tipos";

export type Resultado =
  | { ok: true; invitado: Invitado }
  | { ok: false; error: string };

const OPCIONES_VALIDAS: ComoNosConocemos[] = [
  "colegio",
  "universidad",
  "trabajo",
  "familia",
  "barrio",
  "otro",
];

const SIN_SESION = "Tu sesión expiró. Recarga la página y vuelve a entrar.";
const SIN_GUARDAR = "No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.";

function limpiar(texto: string): string {
  return texto.trim().replace(/\s+/g, " ");
}

/**
 * Escribe los cambios en la fila del invitado y deja `etapa_actual` en la
 * etapa más lejana que ha alcanzado (nunca retrocede, así al volver
 * después de cerrar el navegador aterriza donde quedó).
 */
async function actualizarInvitado(
  cambios: Partial<Invitado>,
  etapaSiguiente: number,
): Promise<Resultado> {
  const supabase = await crearClienteServidor();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: SIN_SESION };

  const { data: actual } = await supabase
    .from("guests")
    .select("etapa_actual")
    .eq("user_id", user.id)
    .maybeSingle();

  const etapa = Math.min(
    ETAPA_MAX,
    Math.max(actual?.etapa_actual ?? ETAPA_MIN, etapaSiguiente),
  );

  const { data, error } = await supabase
    .from("guests")
    .update({ ...cambios, etapa_actual: etapa })
    .eq("user_id", user.id)
    .select("*")
    .single<Invitado>();

  if (error || !data) return { ok: false, error: SIN_GUARDAR };

  return { ok: true, invitado: data };
}

/** Etapa 1 · Nombre */
export async function guardarNombre(valor: string): Promise<Resultado> {
  const nombre = limpiar(valor);

  if (nombre.length < 2) {
    return { ok: false, error: "Escribe tu nombre, aunque sea corto." };
  }
  if (nombre.length > 60) {
    return { ok: false, error: "Ese nombre es demasiado largo." };
  }

  return actualizarInvitado({ nombre }, 2);
}

/** Etapa 2 · Apodo (opcional) */
export async function guardarApodo(valor: string | null): Promise<Resultado> {
  const apodo = valor === null ? null : limpiar(valor);

  if (apodo && apodo.length > 40) {
    return { ok: false, error: "Ese apodo es demasiado largo." };
  }

  return actualizarInvitado({ apodo: apodo || null }, 3);
}

/** Etapa 3 · ¿De dónde nos conocemos? */
export async function guardarConocemos(
  opcion: ComoNosConocemos,
  otro: string | null,
): Promise<Resultado> {
  if (!OPCIONES_VALIDAS.includes(opcion)) {
    return { ok: false, error: "Esa opción no existe." };
  }

  if (opcion === "otro") {
    const detalle = limpiar(otro ?? "");
    if (detalle.length < 2) {
      return { ok: false, error: "Cuéntanos de dónde nos conocemos." };
    }
    if (detalle.length > 80) {
      return { ok: false, error: "Resúmelo un poco más." };
    }
    return actualizarInvitado(
      { como_nos_conocemos: "otro", como_nos_conocemos_otro: detalle },
      4,
    );
  }

  return actualizarInvitado(
    { como_nos_conocemos: opcion, como_nos_conocemos_otro: null },
    4,
  );
}

/** Etapa 4 · ¿Vienes con alguien? */
export async function guardarAcompanante(
  eleccion:
    | { tipo: "solo" }
    | { tipo: "invitado"; invitadoId: string }
    | { tipo: "texto"; texto: string },
): Promise<Resultado> {
  if (eleccion.tipo === "solo") {
    return actualizarInvitado(
      { acompanante_de_id: null, acompanante_de_texto: null },
      5,
    );
  }

  if (eleccion.tipo === "invitado") {
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { ok: false, error: SIN_SESION };

    const { data: propio } = await supabase
      .from("guests")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (propio?.id === eleccion.invitadoId) {
      return { ok: false, error: "No puedes venir contigo mismo." };
    }

    return actualizarInvitado(
      { acompanante_de_id: eleccion.invitadoId, acompanante_de_texto: null },
      5,
    );
  }

  const texto = limpiar(eleccion.texto);
  if (texto.length < 2) {
    return { ok: false, error: "Escribe el nombre de la persona." };
  }
  if (texto.length > 60) {
    return { ok: false, error: "Ese nombre es demasiado largo." };
  }

  return actualizarInvitado(
    { acompanante_de_id: null, acompanante_de_texto: texto },
    5,
  );
}

/* ------------------------------------------------------------------ *
 * Etapa 5 · Tu canción
 * ------------------------------------------------------------------ */

/**
 * Nombre de quien ya pidió esa pista (excluyendo a quien pregunta),
 * o null si está libre.
 */
async function quienPidio(
  trackId: string,
  invitadoId: string,
): Promise<string | null> {
  const admin = crearClienteAdmin();

  const { data: fila } = await admin
    .from("songs")
    .select("guest_id")
    .eq("spotify_track_id", trackId)
    .neq("guest_id", invitadoId)
    .maybeSingle();

  if (!fila) return null;

  const { data: dueno } = await admin
    .from("guests")
    .select("nombre, apodo")
    .eq("id", fila.guest_id)
    .maybeSingle();

  return nombreVisible(dueno as { nombre: string | null; apodo: string | null } | null);
}

export type ResultadoCancion =
  | { ok: true; invitado: Invitado; cancion: Cancion; total: number; enPlaylist: boolean }
  | { ok: false; error: string };

export async function guardarCancion(trackId: string): Promise<ResultadoCancion> {
  const supabase = await crearClienteServidor();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: SIN_SESION };

  const { data: invitado } = await supabase
    .from("guests")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!invitado) return { ok: false, error: SIN_SESION };

  // Releemos la pista desde Spotify: no confiamos en lo que manda el navegador.
  const pista = await obtenerCancion(trackId);
  if (!pista) {
    return { ok: false, error: "Esa canción ya no existe en Spotify. Elige otra." };
  }

  // A partir de aquí escribimos con service_role: hay que mirar filas de otros
  // invitados para no duplicar pistas en la playlist real.
  const admin = crearClienteAdmin();

  const { data: anterior } = await admin
    .from("songs")
    .select("id, spotify_track_id, agregada_a_playlist")
    .eq("guest_id", invitado.id)
    .maybeSingle();

  // Una canción por pista: si ya la pidió otra persona, se le dice quién fue.
  const dueno = await quienPidio(pista.id, invitado.id);
  if (dueno) {
    return {
      ok: false,
      error: `Esa canción ya la pidió ${dueno}. Elige otra y la playlist queda más variada.`,
    };
  }

  const cambioDePista =
    Boolean(anterior) && anterior!.spotify_track_id !== pista.id;

  // Si cambió de canción, la anterior sale de la playlist (nadie más la tiene).
  if (cambioDePista && anterior!.agregada_a_playlist) {
    await quitarPistaDePlaylist(anterior!.spotify_track_id as string);
  }

  const fila = {
    guest_id: invitado.id,
    spotify_track_id: pista.id,
    titulo: pista.titulo,
    artista: pista.artista,
    album: pista.album,
    cover_url: pista.coverUrl,
    preview_url: pista.previewUrl,
    agregada_a_playlist: false,
    intentos_playlist: 0,
    ultimo_error: null as string | null,
  };

  const { data: guardada, error: errorGuardar } = await admin
    .from("songs")
    .upsert(fila, { onConflict: "guest_id" })
    .select("*")
    .single<Cancion>();

  if (errorGuardar || !guardada) {
    // Carrera: dos personas eligiendo la misma canción a la vez.
    if (errorGuardar?.code === "23505") {
      const otro = await quienPidio(pista.id, invitado.id);
      return {
        ok: false,
        error: otro
          ? `${otro} se te adelantó con esa canción. Elige otra.`
          : "Alguien se te adelantó con esa canción. Elige otra.",
      };
    }
    return { ok: false, error: SIN_GUARDAR };
  }

  // La canción ya está a salvo en la DB. Si Spotify falla ahora, queda en la
  // cola de reintento y el invitado no se entera de nada.
  const intento = await agregarPistaAPlaylist(pista.id);
  const enPlaylist = intento.ok;

  await admin
    .from("songs")
    .update({
      agregada_a_playlist: intento.ok,
      intentos_playlist: 1,
      ultimo_error: intento.ok ? null : (intento.error ?? "error desconocido"),
    })
    .eq("id", guardada.id);

  // De paso, empujamos un poco la cola atrasada.
  if (intento.ok) await procesarPendientes(3);

  const { count: total } = await admin
    .from("songs")
    .select("id", { count: "exact", head: true });

  const avance = await actualizarInvitado({}, 6);
  if (!avance.ok) return { ok: false, error: avance.error };

  return {
    ok: true,
    invitado: avance.invitado,
    cancion: { ...guardada, agregada_a_playlist: enPlaylist },
    total: total ?? 0,
    enPlaylist,
  };
}

/**
 * Etapa 6 · Su invitación.
 *
 * Marcar `completado` es lo que le abre la galería y hace que la próxima vez
 * que entre aterrice ahí en vez de volver al onboarding. Se llama sola al
 * mostrar la tarjeta; si falla, el invitado no se entera y el intento se
 * repite la próxima vez que abra la etapa.
 */
export async function completarOnboarding(): Promise<Resultado> {
  return actualizarInvitado({ completado: true }, ETAPA_MAX);
}
