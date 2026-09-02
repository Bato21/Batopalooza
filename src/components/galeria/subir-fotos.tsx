"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { prepararFoto } from "@/lib/imagen";
import {
  BUCKET_FOTOS,
  CACHE_SEGUNDOS_FOTO,
  FIRMA_SEGUNDOS,
  MAX_BYTES_FOTO,
  type FotoGaleria,
} from "@/lib/tipos";

type Props = {
  /** Carpeta del bucket: Storage exige que la ruta empiece con el user_id. */
  userId: string;
  guestId: string;
  nombre: string;
  alSubir: (fotos: FotoGaleria[]) => void;
};

/** De a tandas, para que la barra de progreso signifique algo. */
const MAX_POR_TANDA = 20;

const EXTENSIONES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

function extensionDe(archivo: File): string {
  const porTipo = EXTENSIONES[archivo.type];
  if (porTipo) return porTipo;

  const delNombre = archivo.name.match(/\.([a-z0-9]{1,5})$/i)?.[1];
  return delNombre ? delNombre.toLowerCase() : "jpg";
}

export function SubirFotos({ userId, guestId, nombre, alSubir }: Props) {
  const entradaRef = useRef<HTMLInputElement>(null);
  const [progreso, setProgreso] = useState<{ hechas: number; total: number } | null>(
    null,
  );
  const [aviso, setAviso] = useState<string | null>(null);

  async function subir(lista: FileList) {
    const archivos = Array.from(lista).slice(0, MAX_POR_TANDA);
    if (archivos.length === 0) return;

    const sobran = lista.length - archivos.length;
    setAviso(null);
    setProgreso({ hechas: 0, total: archivos.length });

    const supabase = crearClienteNavegador();
    const nuevas: FotoGaleria[] = [];
    let fallidas = 0;
    let pesadas = 0;

    for (const [indice, archivo] of archivos.entries()) {
      const { foto, miniatura } = await prepararFoto(archivo);

      // El bucket rechaza sobre 5 MB; avisamos nosotros con un mensaje claro
      // en vez de dejar que reviente la petición.
      if (foto.size > MAX_BYTES_FOTO) {
        pesadas += 1;
        setProgreso({ hechas: indice + 1, total: archivos.length });
        continue;
      }

      const base = `${userId}/${crypto.randomUUID()}`;
      const ruta = `${base}.${extensionDe(foto)}`;

      const { error: errorSubida } = await supabase.storage
        .from(BUCKET_FOTOS)
        .upload(ruta, foto, {
          contentType: foto.type,
          cacheControl: String(CACHE_SEGUNDOS_FOTO),
          upsert: false,
        });

      if (errorSubida) {
        fallidas += 1;
        setProgreso({ hechas: indice + 1, total: archivos.length });
        continue;
      }

      // La miniatura es una optimización: si falla, la grilla cae al original
      // y el invitado no se entera.
      let rutaMini: string | null = null;
      if (miniatura) {
        // La extensión sale del archivo: puede ser webp o jpg según lo que
        // sepa codificar el navegador.
        const intento = `${base}-mini.${extensionDe(miniatura)}`;
        const { error } = await supabase.storage
          .from(BUCKET_FOTOS)
          .upload(intento, miniatura, {
            contentType: miniatura.type,
            cacheControl: String(CACHE_SEGUNDOS_FOTO),
            upsert: false,
          });
        if (!error) rutaMini = intento;
      }

      const { data: fila, error: errorFila } = await supabase
        .from("photos")
        .insert({ guest_id: guestId, storage_path: ruta, thumb_path: rutaMini })
        .select("id, created_at")
        .single<{ id: string; created_at: string }>();

      if (errorFila || !fila) {
        fallidas += 1;
        setProgreso({ hechas: indice + 1, total: archivos.length });
        continue;
      }

      const { data: firmas } = await supabase.storage
        .from(BUCKET_FOTOS)
        .createSignedUrls(rutaMini ? [ruta, rutaMini] : [ruta], FIRMA_SEGUNDOS);

      const url = firmas?.find((f) => f.path === ruta)?.signedUrl;
      const urlMini = rutaMini
        ? firmas?.find((f) => f.path === rutaMini)?.signedUrl
        : null;

      if (url) {
        nuevas.push({
          id: fila.id,
          guestId,
          subidaPor: nombre,
          url,
          urlMiniatura: urlMini ?? url,
          createdAt: fila.created_at,
        });
      }

      setProgreso({ hechas: indice + 1, total: archivos.length });
    }

    setProgreso(null);
    if (nuevas.length > 0) alSubir(nuevas);

    const problemas = [
      pesadas > 0
        ? `${pesadas} ${pesadas === 1 ? "pesaba" : "pesaban"} más de 5 MB`
        : null,
      fallidas > 0 ? `${fallidas} no ${fallidas === 1 ? "subió" : "subieron"}` : null,
      sobran > 0 ? `quedaron ${sobran} fuera (máximo ${MAX_POR_TANDA} por vez)` : null,
    ].filter(Boolean);

    setAviso(problemas.length > 0 ? `Listo, pero ${problemas.join(" y ")}.` : null);
  }

  const subiendo = progreso !== null;

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={entradaRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        multiple
        className="hidden"
        onChange={(evento) => {
          const archivos = evento.target.files;
          if (archivos) void subir(archivos);
          // Permite volver a elegir la misma foto si algo salió mal.
          evento.target.value = "";
        }}
      />

      <button
        type="button"
        disabled={subiendo}
        onClick={() => entradaRef.current?.click()}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-borde-fuerte text-base font-semibold text-texto transition-all duration-200 hover:border-acento hover:text-acento disabled:cursor-not-allowed disabled:opacity-50"
      >
        {subiendo ? (
          <>
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
            Subiendo {progreso.hechas} de {progreso.total}…
          </>
        ) : (
          <>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Subir fotos
          </>
        )}
      </button>

      <AnimatePresence initial={false}>
        {subiendo && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="h-1.5 overflow-hidden rounded-full bg-borde"
          >
            <motion.div
              className="h-full rounded-full bg-acento"
              initial={false}
              animate={{
                width: `${Math.round((progreso.hechas / progreso.total) * 100)}%`,
              }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            />
          </motion.div>
        )}

        {aviso && !subiendo && (
          <motion.p
            key="aviso"
            role="status"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden text-sm font-medium text-error"
          >
            {aviso}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
