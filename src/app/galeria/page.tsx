import { redirect } from "next/navigation";
import { obtenerSesionInvitado } from "@/lib/sesion";

/** Provisional: la galería se construye en la etapa 5. */
export default async function Galeria() {
  const sesion = await obtenerSesionInvitado();
  if (!sesion) redirect("/");
  if (!sesion.invitado.completado) redirect("/onboarding");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-4 px-6">
      <h1 className="titulo text-5xl">Galería</h1>
      <p className="text-texto-tenue">Se construye en la etapa 5.</p>
    </main>
  );
}
