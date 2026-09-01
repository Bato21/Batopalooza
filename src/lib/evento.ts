import { crearClienteServidor } from "@/lib/supabase/servidor";
import { EVENTO_POR_DEFECTO as POR_DEFECTO } from "@/lib/tipos";
import type { ConfigEvento } from "@/lib/tipos";

/** Lee los datos del evento desde la tabla `config` (editables desde /admin). */
export async function obtenerEvento(): Promise<ConfigEvento> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("config").select("clave, valor");

  if (!data) return POR_DEFECTO;

  const mapa = new Map(data.map((fila) => [fila.clave as string, fila.valor as string | null]));
  const leer = (clave: string, alterno: string) => mapa.get(clave)?.trim() || alterno;

  return {
    titulo: leer("evento_titulo", POR_DEFECTO.titulo),
    fechaIso: leer("evento_fecha_iso", POR_DEFECTO.fechaIso),
    fechaTexto: leer("evento_fecha_texto", POR_DEFECTO.fechaTexto),
    horaInicio: leer("evento_hora_inicio", POR_DEFECTO.horaInicio),
    horaFin: leer("evento_hora_fin", POR_DEFECTO.horaFin),
    lugarNombre: leer("evento_lugar_nombre", POR_DEFECTO.lugarNombre),
    direccion: leer("evento_direccion", POR_DEFECTO.direccion),
    ciudad: leer("evento_ciudad", POR_DEFECTO.ciudad),
    timezone: leer("evento_timezone", POR_DEFECTO.timezone),
    dressCode: leer("evento_dress_code", POR_DEFECTO.dressCode),
    playlistUrl: mapa.get("spotify_playlist_url")?.trim() || null,
  };
}
