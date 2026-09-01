import { redirect } from "next/navigation";
import { obtenerSesionInvitado } from "@/lib/sesion";
import { obtenerEvento } from "@/lib/evento";
import { FormularioLogin } from "@/components/formulario-login";

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const sesion = await obtenerSesionInvitado();

  if (sesion) {
    redirect(sesion.invitado.completado ? "/galeria" : "/onboarding");
  }

  const evento = await obtenerEvento();
  const proximo = typeof params.proximo === "string" ? params.proximo : undefined;
  // La contraseña de la fiesta viaja en el enlace que se reparte por WhatsApp.
  const clave = typeof params.clave === "string" ? params.clave : undefined;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-between px-6 py-10">
      <header className="pt-6">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-acento">
          Estás invitado
        </p>
        <h1 className="titulo mt-4 text-6xl sm:text-7xl">
          <span className="degradado">{evento.titulo}</span>
        </h1>
        <p className="mt-6 text-lg leading-snug text-texto-tenue">
          {evento.fechaTexto}
          <br />
          {evento.horaInicio} · {evento.ciudad}
        </p>
      </header>

      <section className="py-10">
        <h2 className="titulo mb-6 text-2xl">
          Entra con tu correo y te tomas 1 minuto en registrarte.
        </h2>

        <FormularioLogin proximo={proximo} claveSugerida={clave} />
      </section>

      <footer className="text-sm text-texto-tenue">
        <p>
          Vas a elegir una canción para la playlist de la noche y a recibir tu
          invitación.
        </p>
      </footer>
    </main>
  );
}
