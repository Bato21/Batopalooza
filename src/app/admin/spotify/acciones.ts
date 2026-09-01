"use server";

import { revalidatePath } from "next/cache";
import { esAdmin } from "@/lib/admin-auth";
import { leerConfig } from "@/lib/config";
import { procesarPendientes } from "@/lib/spotify/cola";
import { asegurarPlaylist, desconectarSpotify } from "@/lib/spotify/servidor";

async function exigirAdmin() {
  if (!(await esAdmin())) throw new Error("No autorizado");
}

export async function desconectar(): Promise<void> {
  await exigirAdmin();
  await desconectarSpotify();
  revalidatePath("/admin/spotify");
}

export async function reintentarCola(): Promise<void> {
  await exigirAdmin();
  await procesarPendientes(50);
  revalidatePath("/admin/spotify");
}

export async function recrearPlaylist(): Promise<void> {
  await exigirAdmin();
  const titulo = (await leerConfig("evento_titulo")) ?? "Bato cumple 24";
  await asegurarPlaylist(titulo);
  revalidatePath("/admin/spotify");
}
