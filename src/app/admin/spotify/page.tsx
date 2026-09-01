import Link from "next/link";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin-auth";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { estadoSpotify } from "@/lib/spotify/servidor";
import { Boton } from "@/components/ui/boton";
import { desconectar, recrearPlaylist, reintentarCola } from "./acciones";

export const metadata = { title: "Spotify · Admin" };

export default async function AdminSpotify({ searchParams }: PageProps<"/admin/spotify">) {
  if (!(await esAdmin())) redirect("/admin/login");

  const params = await searchParams;
  const estado = await estadoSpotify();
  const admin = crearClienteAdmin();

  const [{ count: totalCanciones }, { count: pendientes }, { data: fallidas }] =
    await Promise.all([
      admin.from("songs").select("id", { count: "exact", head: true }),
      admin
        .from("songs")
        .select("id", { count: "exact", head: true })
        .eq("agregada_a_playlist", false),
      admin
        .from("songs")
        .select("titulo, artista, intentos_playlist, ultimo_error")
        .eq("agregada_a_playlist", false)
        .order("created_at", { ascending: true })
        .limit(10),
    ]);

  const mensajeExito = params.estado === "conectado";
  const mensajeError = typeof params.error === "string" ? params.error : null;

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-10">
      <Link
        href="/admin"
        className="text-sm font-medium text-texto-tenue underline underline-offset-4 hover:text-texto"
      >
        ← Panel
      </Link>

      <h1 className="titulo mt-4 text-5xl">Spotify</h1>
      <p className="mt-3 text-texto-tenue">
        Conecta tu cuenta una vez. Cada canción que elige un invitado se agrega
        sola a tu playlist real.
      </p>

      {mensajeExito && (
        <p className="mt-6 rounded-2xl border border-exito/40 bg-exito/10 px-4 py-3 text-sm text-exito">
          Cuenta conectada y playlist lista.
        </p>
      )}

      {mensajeError && (
        <p className="mt-6 rounded-2xl border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
          Falló la conexión: {mensajeError}
        </p>
      )}

      <section className="mt-8 rounded-3xl border-2 border-borde bg-superficie/60 p-6">
        <div className="flex items-center gap-3">
          <span
            className={`size-3 rounded-full ${estado.conectado ? "bg-exito" : "bg-error"}`}
            aria-hidden="true"
          />
          <p className="font-semibold">
            {estado.conectado ? "Conectado" : "Sin conectar"}
            {estado.nombreCuenta ? ` · ${estado.nombreCuenta}` : ""}
          </p>
        </div>

        {estado.playlistUrl && (
          <a
            href={estado.playlistUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-sm font-medium text-acento underline underline-offset-4"
          >
            Abrir la playlist en Spotify ↗
          </a>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {!estado.conectado ? (
            <a href="/api/spotify/auth">
              <Boton type="button" variante="acento">
                Conectar mi cuenta de Spotify
              </Boton>
            </a>
          ) : (
            <>
              <form action={desconectar}>
                <Boton type="submit" variante="borde">
                  Desconectar
                </Boton>
              </form>
              {!estado.playlistId && (
                <form action={recrearPlaylist}>
                  <Boton type="submit" variante="primario">
                    Crear la playlist
                  </Boton>
                </form>
              )}
            </>
          )}
        </div>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-3xl border border-borde bg-superficie/60 p-5">
          <p className="titulo text-4xl text-acento">{totalCanciones ?? 0}</p>
          <p className="mt-1 text-sm text-texto-tenue">canciones pedidas</p>
        </div>
        <div className="rounded-3xl border border-borde bg-superficie/60 p-5">
          <p
            className={`titulo text-4xl ${pendientes ? "text-error" : "text-exito"}`}
          >
            {pendientes ?? 0}
          </p>
          <p className="mt-1 text-sm text-texto-tenue">en cola de reintento</p>
        </div>
      </section>

      {Boolean(pendientes) && (
        <section className="mt-6 rounded-3xl border border-borde bg-superficie/60 p-6">
          <h2 className="titulo text-2xl">Cola de reintento</h2>
          <p className="mt-2 text-sm text-texto-tenue">
            Estas canciones están guardadas en la base de datos pero todavía no
            entraron a la playlist. Ningún invitado perdió su elección.
          </p>

          <ul className="mt-4 space-y-2">
            {(fallidas ?? []).map((cancion, indice) => (
              <li
                key={indice}
                className="rounded-2xl border border-borde px-4 py-3 text-sm"
              >
                <p className="font-semibold">
                  {cancion.titulo as string}{" "}
                  <span className="text-texto-tenue">
                    · {cancion.artista as string}
                  </span>
                </p>
                <p className="mt-1 text-xs text-texto-tenue">
                  {cancion.intentos_playlist as number} intento(s)
                  {cancion.ultimo_error ? ` · ${cancion.ultimo_error as string}` : ""}
                </p>
              </li>
            ))}
          </ul>

          <form action={reintentarCola} className="mt-4">
            <Boton type="submit" variante="primario">
              Reintentar ahora
            </Boton>
          </form>
        </section>
      )}
    </main>
  );
}
