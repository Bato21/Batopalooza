"use server";

import { redirect } from "next/navigation";
import { cerrarSesionAdmin, iniciarSesionAdmin } from "@/lib/admin-auth";

export async function entrarAdmin(
  _estadoPrevio: { error: string | null },
  datos: FormData,
): Promise<{ error: string | null }> {
  const contrasena = String(datos.get("contrasena") ?? "");

  if (!contrasena) return { error: "Escribe la contraseña." };

  let ok = false;
  try {
    ok = await iniciarSesionAdmin(contrasena);
  } catch {
    return { error: "Falta configurar ADMIN_PASSWORD en el servidor." };
  }

  if (!ok) return { error: "Contraseña incorrecta." };

  redirect("/admin");
}

export async function salirAdmin(): Promise<void> {
  await cerrarSesionAdmin();
  redirect("/admin/login");
}
