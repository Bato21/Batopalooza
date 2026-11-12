import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Enlace firmado para el `.ics`.
 *
 * En el teléfono el archivo no lo baja la pestaña con la sesión: lo vuelve a
 * pedir el gestor de descargas o la app de Calendario, que no mandan cookies.
 * Con la sesión como único permiso, esa segunda petición recibía "Hay que
 * iniciar sesión." en vez del evento. La firma va en la URL, así que sirve
 * venga de donde venga, y solo la recibe quien llegó a ver su invitación.
 */
const SAL = "batopalooza-calendario-v1";
const VIGENCIA_MS = 1000 * 60 * 60 * 24 * 30;

function clave(): string {
  const valor = process.env.ADMIN_PASSWORD;
  if (!valor || valor.length < 8) {
    throw new Error("Falta ADMIN_PASSWORD (o es demasiado corta).");
  }
  return valor;
}

function firma(vence: string): string {
  return createHmac("sha256", clave()).update(`${SAL}:${vence}`).digest("hex");
}

/** Compara en tiempo constante, sin filtrar la longitud. */
function iguales(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function enlaceCalendario(ahora = Date.now()): string {
  const vence = String(ahora + VIGENCIA_MS);
  return `/api/calendario?t=${vence}.${firma(vence)}`;
}

export function firmaValida(token: string | null, ahora = Date.now()): boolean {
  if (!token) return false;

  const [vence, recibida] = token.split(".");
  if (!vence || !recibida || !/^\d+$/.test(vence)) return false;
  if (Number(vence) < ahora) return false;

  return iguales(recibida, firma(vence));
}
