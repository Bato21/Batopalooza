import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "batopalooza_admin";
const SAL = "batopalooza-admin-v1";

function contrasenaConfigurada(): string {
  const clave = process.env.ADMIN_PASSWORD;
  if (!clave || clave.length < 8) {
    throw new Error("Falta ADMIN_PASSWORD (o es demasiado corta).");
  }
  return clave;
}

/** Compara en tiempo constante, sin filtrar la longitud. */
function iguales(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Valor de la cookie: HMAC de la contraseña, así no viaja en claro. */
function testigo(): string {
  return createHmac("sha256", contrasenaConfigurada()).update(SAL).digest("hex");
}

export async function esAdmin(): Promise<boolean> {
  try {
    const galletas = await cookies();
    const valor = galletas.get(COOKIE)?.value;
    return Boolean(valor) && iguales(valor!, testigo());
  } catch {
    return false;
  }
}

export async function iniciarSesionAdmin(contrasena: string): Promise<boolean> {
  if (!iguales(contrasena, contrasenaConfigurada())) return false;

  const galletas = await cookies();
  galletas.set(COOKIE, testigo(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return true;
}

export async function cerrarSesionAdmin(): Promise<void> {
  const galletas = await cookies();
  galletas.delete(COOKIE);
}
