"use client";

import { useActionState } from "react";
import { guardarEvento, type EstadoEvento } from "@/app/admin/evento/acciones";
import { CAMPOS_EVENTO } from "@/app/admin/evento/campos";
import { Boton } from "@/components/ui/boton";

const INICIAL: EstadoEvento = { error: null, ok: false };

const TIPOS = { texto: "text", fecha: "date", hora: "time" } as const;

export function FormularioEvento({
  valores,
}: {
  valores: Record<string, string>;
}) {
  const [estado, accion, pendiente] = useActionState(guardarEvento, INICIAL);

  return (
    <form action={accion} className="mt-8 flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-x-4 gap-y-6">
        {CAMPOS_EVENTO.map((campo) => (
          <div
            key={campo.clave}
            className={campo.mitad ? "col-span-1" : "col-span-2"}
          >
            <label
              htmlFor={campo.clave}
              className="block text-xs font-bold uppercase tracking-[0.18em] text-texto-tenue"
            >
              {campo.etiqueta}
            </label>
            <input
              id={campo.clave}
              name={campo.clave}
              type={TIPOS[campo.tipo]}
              defaultValue={valores[campo.clave]}
              maxLength={campo.maximo}
              required
              className="mt-2 w-full rounded-2xl border border-borde bg-superficie/60 px-4 py-3 text-base text-texto outline-none transition-colors focus:border-acento"
            />
            {campo.ayuda && (
              <p className="mt-1.5 text-xs leading-snug text-texto-tenue">
                {campo.ayuda}
              </p>
            )}
          </div>
        ))}
      </div>

      {estado.error && (
        <p
          role="alert"
          className="rounded-2xl border border-error/40 bg-error/10 px-4 py-3 text-sm text-error"
        >
          {estado.error}
        </p>
      )}

      {estado.ok && !estado.error && (
        <p
          role="status"
          className="rounded-2xl border border-exito/40 bg-exito/10 px-4 py-3 text-sm text-exito"
        >
          Guardado. La tarjeta, el calendario y la portada ya muestran lo nuevo.
        </p>
      )}

      <Boton type="submit" variante="acento" cargando={pendiente} className="w-full">
        {pendiente ? "Guardando…" : "Guardar"}
      </Boton>
    </form>
  );
}
