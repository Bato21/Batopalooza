import { redirect } from "next/navigation";
import { obtenerSesionInvitado } from "@/lib/sesion";
import { obtenerEvento } from "@/lib/evento";
import { FormularioLogin } from "@/components/formulario-login";

const ERRORES: Record<string, string> = {
  enlace_invalido: "Ese enlace no sirve. Pide uno nuevo aquí abajo.",
  enlace_expirado:
    "El enlace expiró o se abrió en otro navegador. Pide uno nuevo y ábrelo en este mismo teléfono.",
};

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const sesion = await obtenerSesionInvitado();

  if (sesion) {
    redirect(sesion.invitado.completado ? "/galeria" : "/onboarding");
  }

  const evento = await obtenerEvento();
  const claveError = typeof params.error === "string" ? params.error : null;
  const error = claveError ? (ERRORES[claveError] ?? null) : null;
  const proximo = typeof params.proximo === "string" ? params.proximo : undefined;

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

        {error && (
          <p
            role="alert"
            className="mb-5 rounded-2xl border border-error/40 bg-error/10 px-4 py-3 text-sm text-error"
          >
            {error}
          </p>
        )}

        <FormularioLogin proximo={proximo} />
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
