import type { ConfigEvento } from "@/lib/tipos";

/**
 * La fecha del evento vive en `config` como texto suelto ("2026-11-21",
 * "22:00", "America/Santiago"). Todo lo que la use —la cuenta regresiva y el
 * archivo de calendario— tiene que convertirla al mismo instante absoluto, o
 * el invitado ve una hora en la tarjeta y otra distinta en su teléfono.
 */

/** Lee una fecha desde una zona horaria y la devuelve como si fuera UTC. */
function leerEnZona(fecha: Date, zona: string): number {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: zona,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(fecha);

  const leer = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value);

  return Date.UTC(
    leer("year"),
    leer("month") - 1,
    leer("day"),
    // Algunos motores devuelven "24" para la medianoche.
    leer("hour") % 24,
    leer("minute"),
    leer("second"),
  );
}

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA = /^(\d{1,2}):(\d{2})$/;

/**
 * Instante absoluto de una fecha y hora locales de `zona`.
 *
 * Se corrige dos veces: la primera pasada resuelve el desfase de la zona, la
 * segunda cubre el caso de caer justo en un cambio de horario de verano
 * (Chile cambia en septiembre, la fiesta es en noviembre, pero la fecha es
 * editable desde /admin y no quiero que eso la rompa).
 */
export function instanteEnZona(
  fechaIso: string,
  hora: string,
  zona: string,
): Date | null {
  const f = FECHA.exec(fechaIso.trim());
  const h = HORA.exec(hora.trim());
  if (!f || !h) return null;

  const objetivo = Date.UTC(
    Number(f[1]),
    Number(f[2]) - 1,
    Number(f[3]),
    Number(h[1]),
    Number(h[2]),
  );
  if (Number.isNaN(objetivo)) return null;

  let marca = objetivo;

  try {
    for (let pasada = 0; pasada < 2; pasada += 1) {
      marca += objetivo - leerEnZona(new Date(marca), zona);
    }
  } catch {
    // Zona horaria inválida en `config`.
    return null;
  }

  return Number.isNaN(marca) ? null : new Date(marca);
}

/** Suma un día a una fecha `YYYY-MM-DD`. */
function diaSiguiente(fechaIso: string): string {
  const f = FECHA.exec(fechaIso.trim());
  if (!f) return fechaIso;
  const siguiente = new Date(
    Date.UTC(Number(f[1]), Number(f[2]) - 1, Number(f[3]) + 1),
  );
  return siguiente.toISOString().slice(0, 10);
}

export type VentanaEvento = { inicio: Date; fin: Date };

const TRES_HORAS = 3 * 60 * 60 * 1000;

/**
 * Cuándo empieza y termina la fiesta, en instantes absolutos.
 * Como termina a las 04:00, el fin cae al día siguiente del inicio.
 *
 * Pide solo los cuatro campos que usa, para que el panel de admin pueda
 * validar lo que se está escribiendo sin armar un `ConfigEvento` entero.
 */
export function ventanaEvento(
  evento: Pick<
    ConfigEvento,
    "fechaIso" | "horaInicio" | "horaFin" | "timezone"
  >,
): VentanaEvento | null {
  const inicio = instanteEnZona(
    evento.fechaIso,
    evento.horaInicio,
    evento.timezone,
  );
  if (!inicio) return null;

  let fin = instanteEnZona(evento.fechaIso, evento.horaFin, evento.timezone);

  // 22:00 → 04:00: la fiesta se pasa de la medianoche.
  if (!fin || fin.getTime() <= inicio.getTime()) {
    fin = instanteEnZona(
      diaSiguiente(evento.fechaIso),
      evento.horaFin,
      evento.timezone,
    );
  }

  if (!fin || fin.getTime() <= inicio.getTime()) {
    fin = new Date(inicio.getTime() + TRES_HORAS);
  }

  return { inicio, fin };
}

export type Restante = {
  dias: number;
  horas: number;
  minutos: number;
  segundos: number;
};

/** Cuánto falta para `objetivo`. Null si ya pasó. */
export function restanteHasta(objetivo: Date, ahora = Date.now()): Restante | null {
  const ms = objetivo.getTime() - ahora;
  if (ms <= 0) return null;

  const total = Math.floor(ms / 1000);

  return {
    dias: Math.floor(total / 86400),
    horas: Math.floor((total % 86400) / 3600),
    minutos: Math.floor((total % 3600) / 60),
    segundos: total % 60,
  };
}

/** `20261122T010000Z`, el formato de fecha que exige iCalendar. */
export function marcaIcs(fecha: Date): string {
  return fecha.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

const UNIDADES: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31536000],
  ["month", 2592000],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
];

/**
 * "hace 5 minutos", "hace 2 días". Solo para el visor de fotos, que se pinta
 * en el navegador: en el servidor daría un texto distinto al de la hidratación.
 */
export function haceCuanto(iso: string, ahora = Date.now()): string {
  const ms = new Date(iso).getTime() - ahora;
  if (Number.isNaN(ms)) return "";

  const segundos = Math.round(ms / 1000);
  const formato = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

  for (const [unidad, tamano] of UNIDADES) {
    if (Math.abs(segundos) >= tamano) {
      return formato.format(Math.round(segundos / tamano), unidad);
    }
  }

  return "recién";
}
