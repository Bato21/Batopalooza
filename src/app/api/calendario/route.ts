import { obtenerEvento } from "@/lib/evento";
import { ventanaEvento } from "@/lib/fechas";
import { construirIcs } from "@/lib/ics";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { identidadDesdeJwt } from "@/lib/jwt";

/**
 * Archivo `.ics` para que el invitado se guarde la fiesta en su calendario.
 * Los datos salen de `config`, así que si cambia el lugar o la fecha desde
 * /admin, quien lo descargue después ya recibe lo nuevo.
 */
export async function GET() {
  // Fiesta privada: el lugar no se le reparte a cualquiera que pase por la URL.
  const supabase = await crearClienteServidor();
  if (!(await identidadDesdeJwt(supabase))) {
    return new Response("Hay que iniciar sesión.", { status: 401 });
  }

  const evento = await obtenerEvento();
  const ventana = ventanaEvento(evento);

  if (!ventana) {
    return new Response("La fecha del evento todavía no está configurada.", {
      status: 503,
    });
  }

  return new Response(construirIcs(evento, ventana), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="batopalooza.ics"',
      "Cache-Control": "no-store",
    },
  });
}
