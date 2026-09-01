"use client";

import { useActionState } from "react";
import { entrarAdmin } from "@/app/admin/acciones";
import { Boton } from "@/components/ui/boton";

export function FormularioAdmin() {
  const [estado, accion, pendiente] = useActionState(entrarAdmin, {
    error: null as string | null,
  });

  return (
    <form action={accion} className="flex flex-col gap-4">
      <input
        autoFocus
        type="password"
        name="contrasena"
        autoComplete="current-password"
        placeholder="Contraseña"
        className="campo text-2xl"
        aria-label="Contraseña de admin"
      />

      {estado.error && (
        <p role="alert" className="text-sm text-error">
          {estado.error}
        </p>
      )}

      <Boton type="submit" variante="primario" cargando={pendiente} className="w-full">
        Entrar
      </Boton>
    </form>
  );
}
