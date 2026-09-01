import { marcaIcs, type VentanaEvento } from "@/lib/fechas";
import type { ConfigEvento } from "@/lib/tipos";

/** Escapa los caracteres que iCalendar usa como separadores. */
function escapar(texto: string): string {
  return texto
    .replace(/\\/g, "\\\\")
    .replace(/[;,]/g, (caracter) => `\\${caracter}`)
    .replace(/\r?\n/g, "\\n");
}

const codificador = new TextEncoder();

/**
 * iCalendar limita las líneas a 75 octetos; las más largas se parten y la
 * continuación empieza con un espacio. La dirección del local es lo que más
 * fácil se pasa del límite.
 */
function plegar(linea: string): string {
  if (codificador.encode(linea).length <= 75) return linea;

  const partes: string[] = [];
  let actual = "";
  let cuenta = 0;

  for (const caracter of linea) {
    const ancho = codificador.encode(caracter).length;
    // En las continuaciones el espacio inicial también ocupa un octeto.
    const limite = partes.length === 0 ? 75 : 74;

    if (cuenta + ancho > limite) {
      partes.push(actual);
      actual = "";
      cuenta = 0;
    }

    actual += caracter;
    cuenta += ancho;
  }

  partes.push(actual);

  return partes.join("\r\n ");
}

/** El `.ics` que se descarga el invitado desde su tarjeta. */
export function construirIcs(
  evento: ConfigEvento,
  ventana: VentanaEvento,
  ahora = new Date(),
): string {
  const lugar = [evento.lugarNombre, evento.direccion, evento.ciudad]
    .map((parte) => parte.trim())
    .filter(Boolean)
    .join(", ");

  const descripcion = [
    evento.dressCode,
    evento.playlistUrl ? `Playlist: ${evento.playlistUrl}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Batopalooza//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // UID estable: si se vuelve a descargar, el calendario actualiza el
    // evento en vez de crear un duplicado.
    `UID:batopalooza-${evento.fechaIso}@batopalooza`,
    `DTSTAMP:${marcaIcs(ahora)}`,
    `DTSTART:${marcaIcs(ventana.inicio)}`,
    `DTEND:${marcaIcs(ventana.fin)}`,
    `SUMMARY:${escapar(`Batopalooza · ${evento.titulo}`)}`,
    lugar ? `LOCATION:${escapar(lugar)}` : null,
    descripcion ? `DESCRIPTION:${escapar(descripcion)}` : null,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Batopalooza es hoy",
    "TRIGGER:-PT3H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((linea): linea is string => linea !== null);

  return `${lineas.map(plegar).join("\r\n")}\r\n`;
}
