import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variante = "primario" | "acento" | "fantasma" | "borde";

const ESTILOS: Record<Variante, string> = {
  primario:
    "bg-primario text-white hover:bg-primario-suave active:bg-primario-oscuro shadow-[0_0_30px_-8px_var(--primario)]",
  acento:
    "bg-acento text-[#0b0b10] hover:bg-[#d7ff7a] active:bg-acento-oscuro shadow-[0_0_30px_-8px_var(--acento)]",
  borde:
    "border-2 border-borde-fuerte text-texto hover:border-acento hover:text-acento bg-transparent",
  fantasma: "text-texto-tenue hover:text-texto bg-transparent",
};

const BASE =
  "inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 text-base font-semibold tracking-tight transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40";

/** Para los enlaces que tienen que verse como botón (descargas, links externos). */
export function estilosBoton(variante: Variante = "primario", extra = ""): string {
  return `${BASE} ${ESTILOS[variante]} ${extra}`;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  cargando?: boolean;
  children: ReactNode;
};

export function Boton({
  variante = "primario",
  cargando = false,
  className = "",
  children,
  disabled,
  ...props
}: Props) {
  return (
    <button
      {...props}
      disabled={disabled || cargando}
      className={estilosBoton(variante, className)}
    >
      {cargando && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
