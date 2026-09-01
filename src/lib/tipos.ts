export type ComoNosConocemos =
  | "colegio"
  | "universidad"
  | "trabajo"
  | "familia"
  | "barrio"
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
export const ETAPA_MAX = 6;

export const ETIQUETAS_CONOCEMOS: Record<ComoNosConocemos, string> = {
  colegio: "Del colegio",
  universidad: "De la universidad",
  trabajo: "Del trabajo",
  familia: "Somos familia",
  barrio: "Del barrio",
  otro: "Otra historia",
};
