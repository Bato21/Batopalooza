import type { TragoId } from "@/lib/tragos";

export type ComoNosConocemos =
  | "colegio"
  | "scout"
  | "universidad"
  | "otro";

export type Invitado = {
  id: string;
  user_id: string;
  email: string;
  nombre: string | null;
  apodo: string | null;
  como_nos_conocemos: ComoNosConocemos | null;
  como_nos_conocemos_otro: string | null;
  acompanante_de_id: string | null;
  acompanante_de_texto: string | null;
  /** Opcional: lo que piensa tomar, para que se junte con quien quiere lo mismo. */
  trago: TragoId | null;
  etapa_actual: number;
  completado: boolean;
  created_at: string;
};

export type Cancion = {
  id: string;
  guest_id: string;
  spotify_track_id: string;
  titulo: string;
  artista: string;
  album: string | null;
  cover_url: string | null;
  preview_url: string | null;
  agregada_a_playlist: boolean;
  created_at: string;
};

export type Foto = {
  id: string;
  guest_id: string;
  storage_path: string;
  aprobada: boolean;
  created_at: string;
};

export type InvitadoMinimo = {
  id: string;
  nombre: string | null;
  apodo: string | null;
  /** Cuántos +1 lleva ya. Lo cuenta `buscar_invitados` en Postgres. */
  acompanantes: number;
};

/**
 * Cuántos +1 puede traer una persona. El tope de verdad no está aquí sino en
 * el trigger `limitar_acompanantes` de Postgres, que es el único lugar donde
 * dos personas guardando a la vez no se cuelan; esto es lo que hace que el
 * buscador apague la opción antes y que el mensaje diga un número. Si cambia
 * uno, cambia el otro.
 */
export const MAX_ACOMPANANTES = 5;

/**
 * Cuántas canciones puede pedir cada invitado. Igual que con los +1, el tope
 * real lo pone el trigger `limitar_canciones` de Postgres (dos pestañas
 * agregando a la vez leerían las dos "van dos"); esto es lo que esconde el
 * buscador al llegar al tope y lo que dice el texto. Si cambia uno, cambia el
 * otro.
 */
export const MAX_CANCIONES = 3;

/* Vistas de la galería. Vienen de funciones (`galeria`, `fotografos`,
   `playlist_completa`), no de las tablas: ya traen el nombre de quien subió o
   pidió cada cosa, y la URL firmada en el caso de las fotos. */

export type FotoGaleria = {
  id: string;
  guestId: string;
  subidaPor: string;
  /** Firmada: el bucket es privado y caduca. Tamaño completo, para el visor. */
  url: string;
  /**
   * La que pinta la grilla. Cae al original si la foto es vieja o si el
   * navegador de quien la subió no supo generar la miniatura.
   */
  urlMiniatura: string;
  createdAt: string;
};

export type Fotografo = {
  guestId: string;
  nombre: string;
  total: number;
};

export type CancionPlaylist = {
  id: string;
  spotifyTrackId: string;
  titulo: string;
  artista: string;
  album: string | null;
  coverUrl: string | null;
  previewUrl: string | null;
  pedidaPor: string;
};

/** Una fila de la lista de invitados de la galería. Sin correo a propósito. */
export type InvitadoConfirmado = {
  guestId: string;
  nombre: string;
  comoNosConocemos: ComoNosConocemos | null;
  /** Si es +1 de alguien inscrito. */
  acompananteDeId: string | null;
  /** Si es +1 de alguien que no se inscribió: el nombre tal como lo escribió. */
  acompananteDeTexto: string | null;
};

export type ConfigEvento = {
  titulo: string;
  fechaIso: string;
  fechaTexto: string;
  horaInicio: string;
  horaFin: string;
  lugarNombre: string;
  direccion: string;
  ciudad: string;
  timezone: string;
  dressCode: string;
  playlistUrl: string | null;
};

/**
 * Lo que se usa si `config` todavía no tiene la clave. Vive aquí y no en
 * `evento.ts` para que el formulario del admin (que corre en el navegador)
 * pueda leerlo sin arrastrar el cliente de Supabase al bundle.
 */
export const EVENTO_POR_DEFECTO: ConfigEvento = {
  titulo: "Bato cumple 24",
  fechaIso: "2026-11-21",
  fechaTexto: "Sábado 21 de noviembre",
  horaInicio: "18:00",
  horaFin: "00:00",
  lugarNombre: "TBA",
  direccion: "Por confirmar",
  ciudad: "Santiago, Chile",
  timezone: "America/Santiago",
  dressCode: "Sin dress code: ven como quieras",
  playlistUrl: null,
};

/** Nombre para mostrar: el apodo manda, si no el nombre. */
export function nombreVisible(
  invitado: Pick<Invitado, "nombre" | "apodo"> | InvitadoMinimo | null,
): string {
  if (!invitado) return "invitado";
  const apodo = invitado.apodo?.trim();
  if (apodo) return apodo;
  const nombre = invitado.nombre?.trim();
  if (nombre) return nombre;
  return "invitado";
}

export const ETAPA_MIN = 1;
export const ETAPA_MAX = 7;

/** Bucket privado de Storage donde viven las fotos. */
export const BUCKET_FOTOS = "fotos";

export const FOTOS_POR_PAGINA = 30;

/**
 * Cuánto vive cada URL firmada. El bucket es privado, así que las imágenes
 * solo se ven por un enlace temporal; cuatro horas cubren una sesión larga
 * sin que la grilla se caiga a medias.
 */
export const FIRMA_SEGUNDOS = 4 * 60 * 60;

/**
 * Cuánto puede quedarse el navegador con cada foto. Los archivos son
 * inmutables (nombre aleatorio, nunca se sobrescriben), así que se alinea con
 * la vida de la firma: `lib/firmas.ts` reparte siempre la misma URL mientras
 * dure, y con esto el navegador ni siquiera pregunta.
 */
export const CACHE_SEGUNDOS_FOTO = FIRMA_SEGUNDOS;

/** Tope de subida del bucket. */
export const MAX_BYTES_FOTO = 5 * 1024 * 1024;

export const ETIQUETAS_CONOCEMOS: Record<ComoNosConocemos, string> = {
  colegio: "Del colegio",
  scout: "De los scouts",
  universidad: "De la universidad",
  otro: "De otro lado",
};
