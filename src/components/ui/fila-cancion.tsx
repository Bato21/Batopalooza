"use client";

export type PistaVisual = {
  id: string;
  titulo: string;
  artista: string;
  album?: string | null;
  coverUrl?: string | null;
  previewUrl?: string | null;
};

type Props = {
  pista: PistaVisual;
  /** Texto extra bajo el título (ej. quién la pidió). */
  pie?: string | null;
  /** Si otra persona ya la eligió, su nombre. La fila queda no elegible. */
  tomadaPor?: string | null;
  /** Marca visual para la canción propia. */
  esMia?: boolean;
  sonando?: boolean;
  cargandoPreview?: boolean;
  sinPreview?: boolean;
  seleccionada?: boolean;
  guardando?: boolean;
  alReproducir?: () => void;
  alElegir?: () => void;
  /** Si viene, aparece una equis para sacar la canción de las propias. */
  alQuitar?: () => void;
  quitando?: boolean;
};

export function FilaCancion({
  pista,
  pie,
  tomadaPor = null,
  esMia = false,
  sonando = false,
  cargandoPreview = false,
  sinPreview = false,
  seleccionada = false,
  guardando = false,
  alReproducir,
  alElegir,
  alQuitar,
  quitando = false,
}: Props) {
  const contenido = (
    <>
      <span
        className={`relative size-14 shrink-0 overflow-hidden rounded-xl bg-superficie-2 ${
          tomadaPor ? "opacity-40" : ""
        }`}
      >
        {pista.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={pista.coverUrl}
            alt=""
            width={56}
            height={56}
            loading="lazy"
            className="size-14 object-cover"
          />
        ) : (
          <span className="grid size-14 place-items-center text-xl" aria-hidden="true">
            🎵
          </span>
        )}
      </span>

      <span className={`min-w-0 flex-1 ${tomadaPor ? "opacity-60" : ""}`}>
        <span className="block truncate font-semibold leading-tight">
          {pista.titulo}
        </span>
        <span className="block truncate text-sm text-texto-tenue">
          {pista.artista}
        </span>
        {tomadaPor ? (
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-primario/20 px-2 py-0.5 text-xs font-semibold text-primario-suave">
            Ya la pidió {tomadaPor}
          </span>
        ) : esMia ? (
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-acento/20 px-2 py-0.5 text-xs font-semibold text-acento">
            Es la tuya
          </span>
        ) : pie ? (
          <span className="block truncate text-xs text-primario-suave">{pie}</span>
        ) : pista.album ? (
          <span className="block truncate text-xs text-texto-tenue/70">
            {pista.album}
          </span>
        ) : null}
      </span>

      {guardando && (
        <span
          aria-hidden="true"
          className="size-5 shrink-0 animate-spin rounded-full border-2 border-acento border-t-transparent"
        />
      )}
    </>
  );

  // Una canción ya pedida por otra persona se puede escuchar, pero no elegir.
  // La propia tampoco: ya está entre las elegidas.
  const elegible = alElegir && !tomadaPor && !esMia;

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border p-2.5 transition-all duration-150 ${
        seleccionada
          ? "border-acento bg-acento/10"
          : tomadaPor
            ? "border-dashed border-borde bg-superficie/30"
            : "border-borde bg-superficie/60 hover:border-borde-fuerte"
      }`}
    >
      {elegible ? (
        <button
          type="button"
          onClick={alElegir}
          disabled={guardando}
          className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-[0.99] disabled:opacity-60"
        >
          {contenido}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{contenido}</div>
      )}

      {alReproducir && (
        <button
          type="button"
          onClick={alReproducir}
          aria-label={sonando ? `Pausar ${pista.titulo}` : `Escuchar ${pista.titulo}`}
          title={sinPreview ? "Sin preview disponible" : undefined}
          className={`grid size-11 shrink-0 place-items-center rounded-full border transition-all duration-150 active:scale-95 ${
            sonando
              ? "border-acento bg-acento text-[#0b0b10]"
              : sinPreview
                ? "border-borde text-texto-tenue/40"
                : "border-borde-fuerte text-texto hover:border-acento hover:text-acento"
          }`}
        >
          {cargandoPreview ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : sonando ? (
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden="true">
              <path d="M8 5.14v13.72a1 1 0 0 0 1.54.84l10.3-6.86a1 1 0 0 0 0-1.68L9.54 4.3A1 1 0 0 0 8 5.14z" />
            </svg>
          )}
        </button>
      )}

      {alQuitar && (
        <button
          type="button"
          onClick={alQuitar}
          disabled={quitando}
          aria-label={`Quitar ${pista.titulo}`}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-borde text-texto-tenue transition-all duration-150 hover:border-error hover:text-error active:scale-95 disabled:opacity-60"
        >
          {quitando ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="size-4" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}
