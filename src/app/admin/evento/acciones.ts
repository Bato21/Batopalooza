"use server";

import { revalidatePath } from "next/cache";
import { esAdmin } from "@/lib/admin-auth";
import { escribirConfig } from "@/lib/config";
import { CAMPOS_EVENTO, validarEvento } from "./campos";

export type EstadoEvento = { error: string | null; ok: boolean };

export async function guardarEvento(
  _previo: EstadoEvento,
  datos: FormData,
): Promise<EstadoEvento> {
  if (!(await esAdmin())) {
    return { error: "Tu sesión de admin expiró. Vuelve a entrar.", ok: false };
  }

  const validado = validarEvento((clave) => String(datos.get(clave) ?? ""));
  if (!validado.ok) return { error: validado.error, ok: false };

  for (const campo of CAMPOS_EVENTO) {
    await escribirConfig(campo.clave, validado.valores[campo.clave], true);
  }

  // Estos datos salen en la tarjeta, en el .ics y en la portada.
  revalidatePath("/admin/evento");
  revalidatePath("/onboarding");
  revalidatePath("/galeria");
  revalidatePath("/");

  return { error: null, ok: true };
}
