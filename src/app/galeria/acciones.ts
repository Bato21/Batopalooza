"use server";

import { obtenerFotos, obtenerFotografos } from "@/lib/galeria";
import type { FotoGaleria, Fotografo } from "@/lib/tipos";

/**
 * Siguiente página de la galería. También sirve para cambiar de filtro:
 * se pide desde el offset 0 con otro `guestId`.
 */
export async function cargarFotos(
  guestId: string | null,
  offset: number,
): Promise<FotoGaleria[]> {
  return obtenerFotos(guestId, Math.max(0, offset));
}

/**
 * Se vuelve a pedir después de subir fotos: cambian los totales de cada
 * persona y puede aparecer alguien que antes no tenía ninguna.
 */
export async function refrescarFotografos(): Promise<Fotografo[]> {
  return obtenerFotografos();
}
