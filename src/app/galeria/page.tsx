import { redirect } from "next/navigation";
import { obtenerSesionInvitado } from "@/lib/sesion";
import { obtenerEvento } from "@/lib/evento";
import {
  obtenerFotografos,
  obtenerFotos,
  obtenerPlaylist,
} from "@/lib/galeria";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { VistaGaleria } from "@/components/galeria/vista-galeria";
import { nombreVisible } from "@/lib/tipos";

export default async function Galeria() {
  const sesion = await obtenerSesionInvitado();
  if (!sesion) redirect("/");
  if (!sesion.invitado.completado) redirect("/onboarding");

  const supabase = await crearClienteServidor();

  const [fotos, fotografos, playlist, evento, { data: miCancion }] =
    await Promise.all([
      obtenerFotos(),
      obtenerFotografos(),
      obtenerPlaylist(),
      obtenerEvento(),
      supabase
        .from("songs")
        .select("spotify_track_id")
        .eq("guest_id", sesion.invitado.id)
        .maybeSingle<{ spotify_track_id: string }>(),
    ]);

  return (
    <VistaGaleria
      userId={sesion.userId}
      guestId={sesion.invitado.id}
      nombre={nombreVisible(sesion.invitado)}
      correo={sesion.email}
      fotosIniciales={fotos}
      fotografosIniciales={fotografos}
      playlist={playlist}
      playlistUrl={evento.playlistUrl}
      miTrackId={miCancion?.spotify_track_id ?? null}
    />
  );
}
