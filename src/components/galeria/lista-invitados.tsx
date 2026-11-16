import { ETIQUETAS_CONOCEMOS, type InvitadoConfirmado } from "@/lib/tipos";

type Props = {
  guestId: string;
  invitados: InvitadoConfirmado[];
};

/**
 * Quién viene, en orden de llegada y con cada +1 colgando de quien lo trae.
 * Un +1 cuyo anfitrión todavía no confirma queda suelto, con el nombre del
 * anfitrión al lado, para que no desaparezca de la lista.
 */
export function ListaInvitados({ guestId, invitados }: Props) {
  const confirmados = new Set(invitados.map((invitado) => invitado.guestId));

  const acompanantesDe = new Map<string, InvitadoConfirmado[]>();
  for (const invitado of invitados) {
    const anfitrion = invitado.acompananteDeId;
    if (anfitrion && confirmados.has(anfitrion)) {
      acompanantesDe.set(anfitrion, [...(acompanantesDe.get(anfitrion) ?? []), invitado]);
    }
  }

  const raices = invitados.filter(
    (invitado) => !invitado.acompananteDeId || !confirmados.has(invitado.acompananteDeId),
  );
  const nombrePorId = new Map(invitados.map((invitado) => [invitado.guestId, invitado.nombre]));

  if (invitados.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-texto-tenue">
        Todavía no confirma nadie.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-texto-tenue">
        {invitados.length === 1 ? "1 confirmado" : `${invitados.length} confirmados`}
      </p>
      {raices.map((invitado) => {
        const suyos = acompanantesDe.get(invitado.guestId) ?? [];
        // Un +1 cuyo anfitrión no está en la lista: inscrito pero sin
        // terminar (el id existe) o nunca inscrito (solo el texto).
        const traidoPor =
          invitado.acompananteDeTexto ??
          (invitado.acompananteDeId ? nombrePorId.get(invitado.acompananteDeId) ?? null : null);

        return (
          <article
            key={invitado.guestId}
            className={`rounded-3xl border-2 p-4 ${
              invitado.guestId === guestId
                ? "border-acento bg-acento/10"
                : "border-borde bg-superficie/60"
            }`}
          >
            <Persona invitado={invitado} esYo={invitado.guestId === guestId} traidoPor={traidoPor} />
            {suyos.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2 border-l-2 border-borde pl-4">
                {suyos.map((acompanante) => (
                  <li key={acompanante.guestId}>
                    <Persona invitado={acompanante} esYo={acompanante.guestId === guestId} esMasUno />
                  </li>
                ))}
              </ul>
            )}
          </article>
        );
      })}
    </div>
  );
}

function Persona({
  invitado,
  esYo,
  esMasUno = false,
  traidoPor = null,
}: {
  invitado: InvitadoConfirmado;
  esYo: boolean;
  esMasUno?: boolean;
  traidoPor?: string | null;
}) {
  const detalle = esMasUno
    ? "+1"
    : traidoPor
      ? `+1 de ${traidoPor}`
      : invitado.comoNosConocemos
        ? ETIQUETAS_CONOCEMOS[invitado.comoNosConocemos]
        : null;

  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className={`min-w-0 break-words font-semibold ${esYo ? "text-acento" : "text-texto"}`}>
        {esYo ? `${invitado.nombre} (tú)` : invitado.nombre}
      </span>
      {detalle && <span className="shrink-0 text-sm text-texto-tenue">{detalle}</span>}
    </p>
  );
}
