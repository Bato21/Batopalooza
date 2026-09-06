import Link from "next/link";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin-auth";
import { leerVariasConfig } from "@/lib/config";
import { ventanaEvento } from "@/lib/fechas";
import { FormularioEvento } from "@/components/admin/formulario-evento";
import { CAMPOS_EVENTO } from "./campos";

export const metadata = { title: "Evento · Admin" };

/** "viernes, 20 de noviembre de 2026, 22:00" en la zona del evento. */
function enPalabras(fecha: Date, zona: string): string {
  try {
    return new Intl.DateTimeFormat("es-CL", {
      timeZone: zona,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(fecha);
  } catch {
    return fecha.toISOString();
  }
}

export default async function AdminEvento() {
  if (!(await esAdmin())) redirect("/admin/login");

  const guardados = await leerVariasConfig(CAMPOS_EVENTO.map((c) => c.clave));

  const valores: Record<string, string> = {};
  for (const campo of CAMPOS_EVENTO) {
    valores[campo.clave] = guardados[campo.clave] ?? campo.porDefecto;
  }

  const ventana = ventanaEvento({
    fechaIso: valores.evento_fecha_iso,
    horaInicio: valores.evento_hora_inicio,
    horaFin: valores.evento_hora_fin,
    timezone: valores.evento_timezone,
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-10">
      <Link
        href="/admin"
        className="text-sm font-medium text-texto-tenue underline underline-offset-4 hover:text-texto"
      >
        ← Panel
      </Link>

      <h1 className="titulo mt-4 text-5xl">Evento</h1>
      <p className="mt-3 text-texto-tenue">
        Estos datos no están en el código: salen de la tabla <code>config</code>.
        Al guardarlos, la tarjeta de invitación, el archivo de calendario y la
        portada se actualizan solos.
      </p>

      {/* El cálculo de aquí es el mismo que hacen la cuenta regresiva y el
          .ics, así que sirve para pillar una zona horaria o una fecha mal
          puestas antes de que lo vea nadie. */}
      <section className="mt-8 rounded-3xl border-2 border-borde bg-superficie/60 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-texto-tenue">
          Ahora mismo apunta a
        </p>
        {ventana ? (
          <>
            <p className="mt-2 font-semibold leading-snug">
              {enPalabras(ventana.inicio, valores.evento_timezone)}
            </p>
            <p className="mt-1 text-sm text-texto-tenue">
              hasta {enPalabras(ventana.fin, valores.evento_timezone)} ·{" "}
              {Math.round(
                (ventana.fin.getTime() - ventana.inicio.getTime()) / 3600000,
              )}{" "}
              horas
            </p>
          </>
        ) : (
          <p className="mt-2 font-semibold text-error">
            Los datos actuales no forman una fecha válida. La cuenta regresiva y
            el calendario no funcionan hasta arreglarlo.
          </p>
        )}
      </section>

      <FormularioEvento valores={valores} />
    </main>
  );
}
