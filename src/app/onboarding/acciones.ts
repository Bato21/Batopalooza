"use server";

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import {
  agregarPistaAPlaylist,
  obtenerCancion,
  quitarPistaDePlaylist,
} from "@/lib/spotify/servidor";
import { procesarPendientes } from "@/lib/spotify/cola";
import { identidadDesdeJwt } from "@/lib/jwt";
import { leerElecciones } from "@/lib/tragos-servidor";
import { esTragoValido, type EleccionTrago } from "@/lib/tragos";
import type { Cancion, ComoNosConocemos, Invitado } from "@/lib/tipos";
import {
  ETAPA_MAX,
  ETAPA_MIN,
  MAX_ACOMPANANTES,
  MAX_CANCIONES,
  nombreVisible,
} from "@/lib/tipos";

export type Resultado =
  | { ok: true; invitado: Invitado }
  | { ok: false; error: string };

const OPCIONES_VALIDAS: ComoNosConocemos[] = [
  "colegio",
  "scout",
  "universidad",
  "otro",
];

const SIN_SESION = "Tu sesión expiró. Recarga la página y vuelve a entrar.";
const SIN_GUARDAR = "No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.";
const CUPO_LLENO = `Esa persona ya viene con ${MAX_ACOMPANANTES} +1 y no le quedan cupos. Escribe a quien más te acerque, o entra como invitado de Bato.`;

function limpiar(texto: string): string {
  return texto.trim().replace(/\s+/g, " ");
}

/**
 * Escribe los cambios en la fila del invitado y deja `etapa_actual` en la
 * etapa más lejana que ha alcanzado (nunca retrocede, así al volver
 * después de cerrar el navegador aterriza donde quedó).
 *
 * Es una sola llamada a la base: la función `guardar_etapa` hace el
 * `greatest(etapa_actual, ...)` por dentro, en vez de leerla primero desde
 * aquí. Ahí se iba una ida y vuelta entera por cada etapa.
 */
async function actualizarInvitado(
  cambios: Partial<Invitado>,
  etapaSiguiente: number,
): Promise<Resultado> {
  const supabase = await crearClienteServidor();

  if (!(await identidadDesdeJwt(supabase))) {
    return { ok: false, error: SIN_SESION };
  }

  const { data, error } = await supabase
    .rpc("guardar_etapa", {
      p_cambios: cambios,
      p_etapa: Math.min(ETAPA_MAX, Math.max(ETAPA_MIN, etapaSiguiente)),
    })
    .single<Invitado>();

  if (error || !data) {
    // El check `acompanante_no_circular` de la base es quien impide venir
    // contigo mismo, así que no hace falta ir a leer el propio id antes.
    if (error?.code === "23514" && "acompanante_de_id" in cambios) {
      return { ok: false, error: "No puedes venir contigo mismo." };
    }
    // `BT001` lo levanta el trigger `limitar_acompanantes`. Se llega aquí
    // cuando alguien se llenó justo entre que cargó el buscador y eligió:
    // el buscador ya apaga a quien está lleno, esto es la red de abajo.
    if (error?.code === "BT001") {
      return { ok: false, error: CUPO_LLENO };
    }
    return { ok: false, error: SIN_GUARDAR };
  }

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
 * Etapa 5 · Tu trago (opcional, uno por persona)
 * ------------------------------------------------------------------ */

/**
 * Escribe el trago en la fila propia. Va con service_role filtrando por el
 * id de quien llama (como `quitarCancion`), en vez de pasar por
 * `guardar_etapa`, porque también se cambia desde la galería, donde no hay
 * etapa que avanzar. `null` es "no voy a elegir" y borra el que tenía.
 */
async function escribirTrago(trago: string | null): Promise<Resultado> {
  if (trago !== null && !esTragoValido(trago)) {
    return { ok: false, error: "Ese trago no está en la lista." };
  }

  const invitadoId = await idInvitadoActual();
  if (!invitadoId) return { ok: false, error: SIN_SESION };

  const { data, error } = await crearClienteAdmin()
    .from("guests")
    .update({ trago })
    .eq("id", invitadoId)
    .select("*")
    .single<Invitado>();

  if (error || !data) return { ok: false, error: SIN_GUARDAR };

  return { ok: true, invitado: data };
}

/** Desde el onboarding: guarda (o salta) y pasa a las canciones. */
export async function guardarTrago(trago: string | null): Promise<Resultado> {
  const escrito = await escribirTrago(trago);
  if (!escrito.ok) return escrito;

  return actualizarInvitado({}, 6);
}

export type ResultadoTrago =
  | { ok: true; invitado: Invitado; elecciones: EleccionTrago[] }
  | { ok: false; error: string };

/**
 * Desde la galería: cambia el trago y devuelve la lista al día, con lo que
 * eligieron los demás mientras tanto.
 */
export async function cambiarTrago(trago: string | null): Promise<ResultadoTrago> {
  const escrito = await escribirTrago(trago);
  if (!escrito.ok) return escrito;

  return { ok: true, invitado: escrito.invitado, elecciones: await leerElecciones() };
}

/* ------------------------------------------------------------------ *
 * Etapa 6 · Tus canciones (de 1 a MAX_CANCIONES)
 * ------------------------------------------------------------------ */

const CANCIONES_LLENAS = `Ya elegiste tus ${MAX_CANCIONES} canciones. Quita una para elegir otra.`;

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

/** Id de la fila `guests` de quien llama, o null si no hay sesión. */
async function idInvitadoActual(): Promise<string | null> {
  const supabase = await crearClienteServidor();

  const identidad = await identidadDesdeJwt(supabase);
  if (!identidad) return null;

  const { data: invitado } = await supabase
    .from("guests")
    .select("id")
    .eq("user_id", identidad.userId)
    .maybeSingle();

  return (invitado?.id as string | undefined) ?? null;
}

/**
 * Lo que la etapa necesita después de cada cambio: las canciones propias en
 * el orden en que se eligieron y el total de la playlist.
 */
async function estadoCanciones(
  invitadoId: string,
): Promise<{ canciones: Cancion[]; total: number }> {
  const admin = crearClienteAdmin();

  const [{ data: canciones }, { count: total }] = await Promise.all([
    admin
      .from("songs")
      .select("*")
      .eq("guest_id", invitadoId)
      .order("created_at", { ascending: true })
      .returns<Cancion[]>(),
    admin.from("songs").select("id", { count: "exact", head: true }),
  ]);

  return { canciones: canciones ?? [], total: total ?? 0 };
}

export type ResultadoCanciones =
  | { ok: true; canciones: Cancion[]; total: number }
  | { ok: false; error: string };

export async function agregarCancion(trackId: string): Promise<ResultadoCanciones> {
  const invitadoId = await idInvitadoActual();
  if (!invitadoId) return { ok: false, error: SIN_SESION };

  const actual = await estadoCanciones(invitadoId);

  // Doble toque o una pestaña vieja: ya es suya, no hay nada que hacer.
  if (actual.canciones.some((c) => c.spotify_track_id === trackId)) {
    return { ok: true, ...actual };
  }
  // El trigger `limitar_canciones` es el tope real; esto evita ir a Spotify
  // para nada en el caso normal.
  if (actual.canciones.length >= MAX_CANCIONES) {
    return { ok: false, error: CANCIONES_LLENAS };
  }

  // Releemos la pista desde Spotify: no confiamos en lo que manda el navegador.
  const pista = await obtenerCancion(trackId);
  if (!pista) {
    return { ok: false, error: "Esa canción ya no existe en Spotify. Elige otra." };
  }

  // Una canción por pista: si ya la pidió otra persona, se le dice quién fue.
  const dueno = await quienPidio(pista.id, invitadoId);
  if (dueno) {
    return {
      ok: false,
      error: `Esa canción ya la pidió ${dueno}. Elige otra y la playlist queda más variada.`,
    };
  }

  // A partir de aquí escribimos con service_role: hay que mirar filas de otros
  // invitados para no duplicar pistas en la playlist real.
  const admin = crearClienteAdmin();

  const { data: guardada, error: errorGuardar } = await admin
    .from("songs")
    .insert({
      guest_id: invitadoId,
      spotify_track_id: pista.id,
      titulo: pista.titulo,
      artista: pista.artista,
      album: pista.album,
      cover_url: pista.coverUrl,
      preview_url: pista.previewUrl,
      agregada_a_playlist: false,
      intentos_playlist: 0,
      ultimo_error: null,
    })
    .select("id")
    .single<{ id: string }>();

  if (errorGuardar || !guardada) {
    // Carrera: dos personas eligiendo la misma canción a la vez.
    if (errorGuardar?.code === "23505") {
      const otro = await quienPidio(pista.id, invitadoId);
      return {
        ok: false,
        error: otro
          ? `${otro} se te adelantó con esa canción. Elige otra.`
          : "Alguien se te adelantó con esa canción. Elige otra.",
      };
    }
    // `BT002` lo levanta `limitar_canciones`: otra pestaña llenó el cupo.
    if (errorGuardar?.code === "BT002") {
      return { ok: false, error: CANCIONES_LLENAS };
    }
    return { ok: false, error: SIN_GUARDAR };
  }

  // La canción ya está a salvo en la DB. Si Spotify falla ahora, queda en la
  // cola de reintento y el invitado no se entera de nada.
  const intento = await agregarPistaAPlaylist(pista.id);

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

  return { ok: true, ...(await estadoCanciones(invitadoId)) };
}

export async function quitarCancion(cancionId: string): Promise<ResultadoCanciones> {
  const invitadoId = await idInvitadoActual();
  if (!invitadoId) return { ok: false, error: SIN_SESION };

  const admin = crearClienteAdmin();

  // El filtro por `guest_id` es lo que impide borrar la canción de otro.
  const { data: borrada, error } = await admin
    .from("songs")
    .delete()
    .eq("id", cancionId)
    .eq("guest_id", invitadoId)
    .select("spotify_track_id, agregada_a_playlist")
    .maybeSingle();

  if (error) return { ok: false, error: SIN_GUARDAR };

  // Nadie más puede tenerla (una pista, una persona), así que sale de la
  // playlist. Si Spotify falla, queda colgada allá: se saca a mano.
  if (borrada?.agregada_a_playlist) {
    await quitarPistaDePlaylist(borrada.spotify_track_id as string);
  }

  return { ok: true, ...(await estadoCanciones(invitadoId)) };
}

/** Cierra la etapa 6. Con cero canciones no se pasa a la invitación. */
export async function confirmarCanciones(): Promise<Resultado> {
  const invitadoId = await idInvitadoActual();
  if (!invitadoId) return { ok: false, error: SIN_SESION };

  const { count } = await crearClienteAdmin()
    .from("songs")
    .select("id", { count: "exact", head: true })
    .eq("guest_id", invitadoId);

  if (!count) return { ok: false, error: "Elige al menos una canción." };

  return actualizarInvitado({}, 7);
}

/**
 * Etapa 7 · Su invitación.
 *
 * Marcar `completado` es lo que le abre la galería y hace que la próxima vez
 * que entre aterrice ahí en vez de volver al onboarding. Se llama sola al
 * mostrar la tarjeta; si falla, el invitado no se entera y el intento se
 * repite la próxima vez que abra la etapa.
 */
export async function completarOnboarding(): Promise<Resultado> {
  return actualizarInvitado({ completado: true }, ETAPA_MAX);
}
