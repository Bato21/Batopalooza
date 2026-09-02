/**
 * Quién eres para la app, y cómo dejar de serlo.
 *
 * Existe por el problema de los duplicados: si alguien entró con el correo
 * equivocado (un typo en el dominio, el correo de otro), sin esto no tiene
 * forma de darse cuenta ni de salir — la sesión dura y el proxy lo devuelve
 * siempre a su cuenta. Verlo escrito es lo que permite corregirlo antes de
 * llenar la cuenta equivocada de fotos.
 */
export function Identidad({
  correo,
  className = "",
}: {
  correo: string;
  className?: string;
}) {
  return (
    <form
      action="/auth/salir"
      method="post"
      className={`flex flex-wrap items-center gap-x-2 text-xs text-texto-tenue ${className}`}
    >
      <span className="min-w-0 truncate">Entraste como {correo}</span>
      <span aria-hidden="true">·</span>
      <button
        type="submit"
        className="-my-2 rounded py-2 font-semibold underline underline-offset-4 transition-colors hover:text-texto"
      >
        Salir
      </button>
    </form>
  );
}
