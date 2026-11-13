import { redirect } from "next/navigation";
import { obtenerSesionInvitado } from "@/lib/sesion";
import { obtenerEvento } from "@/lib/evento";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { MotorOnboarding } from "@/components/onboarding/motor";
import { enlaceCalendario } from "@/lib/calendario";
import { leerElecciones } from "@/lib/tragos-servidor";
import type { Cancion } from "@/lib/tipos";

export default async function Onboarding() {
  const sesion = await obtenerSesionInvitado();
  if (!sesion) redirect("/");

  const supabase = await crearClienteServidor();

  // Nombre de la persona a la que acompaña (RLS no deja leer su fila completa).
  let nombreAcompanante: string | null = null;
  if (sesion.invitado.acompanante_de_id) {
    const { data } = await supabase.rpc("nombre_invitado", {
      p_id: sesion.invitado.acompanante_de_id,
    });
    nombreAcompanante = (data as string | null) ?? null;
  }

  const [{ data: canciones }, { data: total }, evento, elecciones] = await Promise.all([
    supabase
      .from("songs")
      .select("*")
      .eq("guest_id", sesion.invitado.id)
      .order("created_at", { ascending: true })
      .returns<Cancion[]>(),
    supabase.rpc("contar_canciones"),
    obtenerEvento(),
    leerElecciones(),
  ]);

  return (
    <MotorOnboarding
      invitadoInicial={sesion.invitado}
      correo={sesion.email}
      nombreAcompananteInicial={nombreAcompanante}
      cancionesIniciales={canciones ?? []}
      totalCanciones={Number(total ?? 0)}
      elecciones={elecciones}
      evento={evento}
      enlaceCalendario={enlaceCalendario()}
    />
  );
}
