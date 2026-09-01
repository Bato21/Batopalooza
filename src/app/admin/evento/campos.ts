import { ventanaEvento } from "@/lib/fechas";
import { EVENTO_POR_DEFECTO } from "@/lib/tipos";

/**
 * Los campos del evento, en un solo lugar: el formulario los pinta y la
 * server action los valida recorriendo esta misma lista. Si se agrega uno,
 * aparece en los dos lados a la vez.
 */
export type CampoEvento = {
  clave: string;
  etiqueta: string;
  tipo: "texto" | "fecha" | "hora";
  maximo: number;
  porDefecto: string;
  ayuda?: string;
  /** Ocupa media fila en pantallas anchas. */
  mitad?: boolean;
};

export const CAMPOS_EVENTO: CampoEvento[] = [
  {
    clave: "evento_titulo",
    etiqueta: "Título",
    tipo: "texto",
    maximo: 80,
    porDefecto: EVENTO_POR_DEFECTO.titulo,
    ayuda: "Sale en la tarjeta de invitación y nombra la playlist de Spotify.",
  },
  {
    clave: "evento_fecha_texto",
    etiqueta: "Fecha, como se lee",
    tipo: "texto",
    maximo: 80,
    porDefecto: EVENTO_POR_DEFECTO.fechaTexto,
    ayuda: "Lo que ven los invitados. Puede ser vago mientras no esté cerrada.",
  },
  {
    clave: "evento_fecha_iso",
    etiqueta: "Fecha real",
    tipo: "fecha",
    maximo: 10,
    porDefecto: EVENTO_POR_DEFECTO.fechaIso,
    ayuda: "La que usan la cuenta regresiva y el calendario. Solo puede ser una.",
  },
  {
    clave: "evento_hora_inicio",
    etiqueta: "Empieza",
    tipo: "hora",
    maximo: 5,
    porDefecto: EVENTO_POR_DEFECTO.horaInicio,
    mitad: true,
  },
  {
    clave: "evento_hora_fin",
    etiqueta: "Termina",
    tipo: "hora",
    maximo: 5,
    porDefecto: EVENTO_POR_DEFECTO.horaFin,
    mitad: true,
    ayuda: "Si es menor que la de inicio, se entiende que es de madrugada.",
  },
  {
    clave: "evento_lugar_nombre",
    etiqueta: "Lugar",
    tipo: "texto",
    maximo: 80,
    porDefecto: EVENTO_POR_DEFECTO.lugarNombre,
  },
  {
    clave: "evento_direccion",
    etiqueta: "Dirección",
    tipo: "texto",
    maximo: 120,
    porDefecto: EVENTO_POR_DEFECTO.direccion,
  },
  {
    clave: "evento_ciudad",
    etiqueta: "Ciudad",
    tipo: "texto",
    maximo: 80,
    porDefecto: EVENTO_POR_DEFECTO.ciudad,
    mitad: true,
  },
  {
    clave: "evento_timezone",
    etiqueta: "Zona horaria",
    tipo: "texto",
    maximo: 60,
    porDefecto: EVENTO_POR_DEFECTO.timezone,
    mitad: true,
    ayuda: "Nombre IANA, como America/Santiago.",
  },
  {
    clave: "evento_dress_code",
    etiqueta: "Dress code",
    tipo: "texto",
    maximo: 120,
    porDefecto: EVENTO_POR_DEFECTO.dressCode,
  },
];

/* ------------------------------------------------------------------ *
 * Validación
 * ------------------------------------------------------------------ */

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function zonaValida(zona: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

/** Rechaza cosas como 2026-02-31, que pasan el regex pero no existen. */
function fechaExiste(iso: string): boolean {
  const [anio, mes, dia] = iso.split("-").map(Number);
  const prueba = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    prueba.getUTCFullYear() === anio &&
    prueba.getUTCMonth() === mes - 1 &&
    prueba.getUTCDate() === dia
  );
}

export type ResultadoValidacion =
  | { ok: true; valores: Record<string, string> }
  | { ok: false; error: string };

/**
 * Valida y normaliza lo que llega del formulario. Está aquí y no en la server
 * action para poder probarla sola: es la única parte con reglas de verdad.
 */
export function validarEvento(
  leer: (clave: string) => string,
): ResultadoValidacion {
  const valores: Record<string, string> = {};

  for (const campo of CAMPOS_EVENTO) {
    const valor = leer(campo.clave).trim().replace(/\s+/g, " ");

    if (!valor) {
      return { ok: false, error: `Falta ${campo.etiqueta.toLowerCase()}.` };
    }
    if (valor.length > campo.maximo) {
      return {
        ok: false,
        error: `${campo.etiqueta}: máximo ${campo.maximo} caracteres.`,
      };
    }

    valores[campo.clave] = valor;
  }

  if (
    !FECHA.test(valores.evento_fecha_iso) ||
    !fechaExiste(valores.evento_fecha_iso)
  ) {
    return {
      ok: false,
      error: "La fecha real tiene que existir, en formato AAAA-MM-DD.",
    };
  }

  if (!HORA.test(valores.evento_hora_inicio) || !HORA.test(valores.evento_hora_fin)) {
    return { ok: false, error: "Las horas van en formato HH:MM, de 00:00 a 23:59." };
  }

  if (!zonaValida(valores.evento_timezone)) {
    return {
      ok: false,
      error: `«${valores.evento_timezone}» no es una zona horaria conocida. Prueba con America/Santiago.`,
    };
  }

  // Último filtro: que los cuatro campos juntos resuelvan a un instante real.
  // Es exactamente el cálculo que harán la cuenta regresiva y el .ics.
  const ventana = ventanaEvento({
    fechaIso: valores.evento_fecha_iso,
    horaInicio: valores.evento_hora_inicio,
    horaFin: valores.evento_hora_fin,
    timezone: valores.evento_timezone,
  });

  if (!ventana) {
    return {
      ok: false,
      error: "Con esos datos no se puede calcular la hora del evento.",
    };
  }

  return { ok: true, valores };
}
