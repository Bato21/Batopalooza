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
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-between gap-8 px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[calc(env(safe-area-inset-top)+2rem)]">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-acento">
          Estás invitado
        </p>
        {/* Escala con el ancho: en un teléfono chico un `text-6xl` fijo se
            comía la mitad de la pantalla y empujaba el formulario fuera. */}
        <h1 className="titulo mt-4 text-[clamp(2.75rem,14vw,4.5rem)]">
          <span className="degradado">{evento.titulo}</span>
        </h1>
        <p className="mt-5 text-base leading-snug text-texto-tenue sm:text-lg">
          {evento.fechaTexto}
          <br />
          {evento.horaInicio} · {evento.ciudad}
        </p>
      </header>

      <section>
        <h2 className="titulo mb-6 text-xl sm:text-2xl">
          Entra con tu correo y te tomas 1 minuto en registrarte.
        </h2>

        <FormularioLogin proximo={proximo} claveSugerida={clave} />
      </section>

      <footer className="text-sm text-texto-tenue">
        <p>
          Vas a elegir hasta tres canciones para la playlist de la noche y a
          recibir tu invitación.
        </p>
      </footer>
    </main>
  );
}
