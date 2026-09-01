import { redirect } from "next/navigation";
import { obtenerSesionInvitado } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { MotorOnboarding } from "@/components/onboarding/motor";

export default async function Onboarding() {
  const sesion = await obtenerSesionInvitado();
  if (!sesion) redirect("/");

  // Nombre de la persona a la que acompaña (RLS no deja leer su fila completa).
  let nombreAcompanante: string | null = null;
  if (sesion.invitado.acompanante_de_id) {
    const supabase = await crearClienteServidor();
    const { data } = await supabase.rpc("nombre_invitado", {
      p_id: sesion.invitado.acompanante_de_id,
    });
    nombreAcompanante = (data as string | null) ?? null;
  }

  return (
    <MotorOnboarding
      invitadoInicial={sesion.invitado}
      nombreAcompananteInicial={nombreAcompanante}
    />
  );
}
