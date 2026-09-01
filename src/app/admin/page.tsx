import Link from "next/link";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin-auth";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { leerVariasConfig } from "@/lib/config";
import { estadoSpotify } from "@/lib/spotify/servidor";
import { EVENTO_POR_DEFECTO } from "@/lib/tipos";
import { salirAdmin } from "./acciones";

export const metadata = { title: "Panel · Batopalooza" };

export default async function Admin() {
  if (!(await esAdmin())) redirect("/admin/login");

  const admin = crearClienteAdmin();
  const [
    { count: invitados },
    { count: completados },
    { count: canciones },
    spotify,
    evento,
  ] = await Promise.all([
    admin.from("guests").select("id", { count: "exact", head: true }),
    admin
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("completado", true),
    admin.from("songs").select("id", { count: "exact", head: true }),
    estadoSpotify(),
    leerVariasConfig(["evento_lugar_nombre", "evento_direccion"]),
  ]);

  const lugar = evento.evento_lugar_nombre ?? EVENTO_POR_DEFECTO.lugarNombre;
  const direccion = evento.evento_direccion ?? EVENTO_POR_DEFECTO.direccion;

  const tarjetas = [
    { valor: invitados ?? 0, etiqueta: "registrados" },
    { valor: completados ?? 0, etiqueta: "confirmados" },
    { valor: canciones ?? 0, etiqueta: "canciones" },
  ];

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-10">
      <h1 className="titulo text-5xl">Panel</h1>
      <p className="mt-3 text-texto-tenue">Bato cumple 24</p>

      <section className="mt-8 grid grid-cols-3 gap-3">
        {tarjetas.map((tarjeta) => (
          <div
            key={tarjeta.etiqueta}
            className="rounded-3xl border border-borde bg-superficie/60 p-5"
          >
            <p className="titulo text-4xl text-acento">{tarjeta.valor}</p>
            <p className="mt-1 text-sm text-texto-tenue">{tarjeta.etiqueta}</p>
          </div>
        ))}
      </section>

      <nav className="mt-8 flex flex-col gap-3">
        <Link
          href="/admin/evento"
          className="flex items-center justify-between rounded-3xl border-2 border-borde bg-superficie/60 p-5 transition-all hover:border-borde-fuerte"
        >
          <span>
            <span className="titulo block text-2xl">Evento</span>
            <span className="text-sm text-texto-tenue">
              {lugar === "TBA" || direccion === "Por confirmar"
                ? "Lugar por confirmar"
                : lugar}
            </span>
          </span>
          <span aria-hidden="true" className="text-texto-tenue">
            →
          </span>
        </Link>

        <Link
          href="/admin/spotify"
          className="flex items-center justify-between rounded-3xl border-2 border-borde bg-superficie/60 p-5 transition-all hover:border-borde-fuerte"
        >
          <span>
            <span className="titulo block text-2xl">Spotify</span>
            <span className="text-sm text-texto-tenue">
              {spotify.conectado ? "Conectado" : "Sin conectar"}
            </span>
          </span>
          <span aria-hidden="true" className="text-texto-tenue">
            →
          </span>
        </Link>
      </nav>

      <p className="mt-8 text-sm text-texto-tenue">
        La lista de invitados y el árbol de acompañantes llegan en la última
        entrega. Las fotos no se moderan ni se borran desde aquí: si hay que
        sacar alguna, es a mano desde Supabase.
      </p>

      <form action={salirAdmin} className="mt-6">
        <button
          type="submit"
          className="text-sm font-medium text-texto-tenue underline underline-offset-4 hover:text-texto"
        >
          Cerrar sesión
        </button>
      </form>
    </main>
  );
}
