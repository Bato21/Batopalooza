import { useId } from "react";
import type { TragoId } from "@/lib/tragos";

/*
 * Ilustraciones de los tragos, dibujadas en SVG en vez de fotos: pesan nada,
 * no tienen derechos de nadie y comparten la estética de la app. Cada trago
 * es una combinación de vaso + color + adornos, así que agregar uno es una
 * línea en `RECETAS` y no un dibujo nuevo.
 */

type Vaso = "balon" | "alto" | "jarro" | "pinta" | "copa" | "margarita" | "huracan";
type Adorno = "naranja" | "limon" | "pomelo" | "menta" | "cereza" | "pina" | "popote";

type Receta = {
  vaso: Vaso;
  /** Un color, o dos para un degradado de arriba hacia abajo. */
  liquido: string | [string, string];
  adornos?: Adorno[];
  hielo?: boolean;
  burbujas?: boolean;
  /** Color de la espuma de arriba (cerveza, sour, fernet). */
  espuma?: string;
  sal?: boolean;
};

const RECETAS: Record<TragoId, Receta> = {
  ramazzotti: { vaso: "balon", liquido: "#b3261e", adornos: ["naranja"], hielo: true, burbujas: true },
  aperol: { vaso: "balon", liquido: "#ff7a1a", adornos: ["naranja"], hielo: true, burbujas: true },
  piscola: { vaso: "alto", liquido: "#4a2616", hielo: true, burbujas: true },
  tinto_verano: { vaso: "balon", liquido: "#8a1538", adornos: ["limon"], hielo: true },
  gin_tonic: { vaso: "balon", liquido: "#dff3ee", adornos: ["limon"], hielo: true, burbujas: true },
  moscow_mule: { vaso: "jarro", liquido: "#e8f0c8", adornos: ["limon", "menta"] },
  mojito: { vaso: "alto", liquido: "#d6f2bf", adornos: ["menta", "limon", "popote"], hielo: true },
  michelada: { vaso: "pinta", liquido: "#c4571b", adornos: ["limon"], sal: true },
  cerveza: { vaso: "pinta", liquido: "#f2b13a", espuma: "#fff7e3", burbujas: true },
  pisco_sour: { vaso: "copa", liquido: "#e6efbf", espuma: "#fbfbef" },
  daiquiri: { vaso: "copa", liquido: "#ef4f6b", adornos: ["limon"] },
  margarita: { vaso: "margarita", liquido: "#e3f28e", adornos: ["limon"], sal: true },
  pina_colada: { vaso: "huracan", liquido: "#fff1cf", adornos: ["pina", "cereza", "popote"] },
  paloma: { vaso: "alto", liquido: "#ffc2b4", adornos: ["pomelo"], hielo: true, burbujas: true },
  tequila_sunrise: { vaso: "alto", liquido: ["#ffb13b", "#e0303f"], adornos: ["naranja", "cereza", "popote"], hielo: true },
  tom_collins: { vaso: "alto", liquido: "#f1f6d6", adornos: ["limon", "cereza"], hielo: true, burbujas: true },
  mango_sour: { vaso: "copa", liquido: "#ffae1f", espuma: "#fff6dc" },
  fernet: { vaso: "alto", liquido: "#2b1610", espuma: "#c9a27a", hielo: true },
};

/**
 * Forma de cada vaso en un lienzo de 64×64: el interior (que recorta el
 * líquido), hasta dónde llega el líquido, lo que va debajo (tallo, base,
 * asa) y dónde se apoya el adorno.
 */
const VASOS: Record<
  Vaso,
  { interior: string; nivel: number; extra?: string; borde: [number, number, number]; hielo?: [number, number][] }
> = {
  balon: {
    interior: "M17 10 H47 C49 25 45 35 32 38 C19 35 15 25 17 10 Z",
    nivel: 19,
    extra: "M32 38 V54 M23 55 H41",
    borde: [17, 47, 10],
    hielo: [[24, 22], [33, 24]],
  },
  alto: {
    interior: "M19 9 H45 L43 57 H21 Z",
    nivel: 16,
    borde: [19, 45, 9],
    hielo: [[24, 20], [33, 27], [25, 35]],
  },
  jarro: {
    interior: "M15 17 H43 V52 Q43 57 38 57 H20 Q15 57 15 52 Z",
    nivel: 17,
    extra: "M43 25 H48 Q52 25 52 29 V41 Q52 45 48 45 H43",
    borde: [15, 43, 17],
  },
  pinta: {
    interior: "M18 8 H46 L42 57 H22 Z",
    nivel: 15,
    borde: [18, 46, 8],
  },
  copa: {
    interior: "M13 17 H51 C51 29 43 35 32 35 C21 35 13 29 13 17 Z",
    nivel: 20,
    extra: "M32 35 V53 M23 54 H41",
    borde: [13, 51, 17],
  },
  margarita: {
    interior: "M9 13 H55 L39 25 C36 27 35 29 34 31 H30 C29 29 28 27 25 25 Z",
    nivel: 16,
    extra: "M32 31 V53 M23 54 H41",
    borde: [9, 55, 13],
  },
  huracan: {
    interior:
      "M22 8 H42 C42 18 38 22 38 28 C38 34 44 38 44 46 C44 52 38 55 32 55 C26 55 20 52 20 46 C20 38 26 34 26 28 C26 22 22 18 22 8 Z",
    nivel: 13,
    extra: "M32 55 V58 M25 59 H39",
    borde: [22, 42, 8],
  },
};

type Props = {
  trago: TragoId;
  className?: string;
};

export function IconoTrago({ trago, className = "size-14" }: Props) {
  // `useId` trae caracteres (`:`, `«»`) que algunos navegadores no aceptan
  // dentro de `url(#...)`; sin ellos sigue siendo único.
  const id = `trago${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const receta = RECETAS[trago];
  const vaso = VASOS[receta.vaso];
  const recorte = `${id}-recorte`;
  const degradado = `${id}-degradado`;
  const [izquierda, derecha, arriba] = vaso.borde;
  const adornos = receta.adornos ?? [];
  const relleno = Array.isArray(receta.liquido) ? `url(#${degradado})` : receta.liquido;

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <clipPath id={recorte}>
          <path d={vaso.interior} />
        </clipPath>
        {Array.isArray(receta.liquido) && (
          <linearGradient id={degradado} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.35" stopColor={receta.liquido[0]} />
            <stop offset="1" stopColor={receta.liquido[1]} />
          </linearGradient>
        )}
      </defs>

      {/* El popote va detrás del vaso, para que se vea entrar al líquido. */}
      {adornos.includes("popote") && (
        <path
          d={`M${derecha - 10} ${arriba + 30} L${derecha + 2} ${arriba - 8}`}
          stroke="#c7f464"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}

      {/* El jarro de cobre no deja ver lo de adentro: se pinta el metal. */}
      {receta.vaso === "jarro" ? (
        <g>
          <path d={vaso.interior} fill="#c87941" />
          <path d="M20 21 V51" stroke="#f0b27a" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          <path d="M15 17 H43" stroke={receta.liquido as string} strokeWidth="3" />
        </g>
      ) : (
        <g clipPath={`url(#${recorte})`}>
          <path d={vaso.interior} fill="#ffffff" opacity="0.06" />
          <rect x="0" y={vaso.nivel} width="64" height="64" fill={relleno} />
          {receta.espuma && (
            <rect x="0" y={vaso.nivel - 1} width="64" height="6" fill={receta.espuma} />
          )}
          {receta.hielo &&
            vaso.hielo?.map(([x, y]) => (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width="8"
                height="8"
                rx="2"
                fill="#ffffff"
                opacity="0.35"
                stroke="#ffffff"
                strokeOpacity="0.5"
                strokeWidth="0.8"
              />
            ))}
          {receta.burbujas &&
            [[28, 44, 1.2], [36, 38, 1], [30, 30, 0.9], [38, 48, 1.1], [34, 52, 0.8]].map(
              ([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#ffffff" opacity="0.55" />
              ),
            )}
          {/* Brillo del vidrio. */}
          <path
            d={`M${izquierda + 4} ${arriba + 4} V${arriba + 18}`}
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.35"
          />
        </g>
      )}

      <path
        d={vaso.interior}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        opacity="0.85"
      />
      {vaso.extra && (
        <path
          d={vaso.extra}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.85"
        />
      )}

      {receta.sal &&
        Array.from({ length: 9 }, (_, i) => izquierda + 2 + (i * (derecha - izquierda - 4)) / 8).map(
          (x) => <circle key={x} cx={x} cy={arriba} r="1.3" fill="#ffffff" />,
        )}

      {adornos.includes("menta") && (
        <g fill="#3fbf5a">
          <ellipse cx={izquierda + 6} cy={arriba - 3} rx="5" ry="2.6" transform={`rotate(-30 ${izquierda + 6} ${arriba - 3})`} />
          <ellipse cx={izquierda + 12} cy={arriba - 4} rx="5" ry="2.6" transform={`rotate(25 ${izquierda + 12} ${arriba - 4})`} />
        </g>
      )}

      {adornos.includes("pina") && (
        <g>
          <path d={`M${izquierda - 2} ${arriba + 4} L${izquierda + 8} ${arriba - 4} L${izquierda + 10} ${arriba + 6} Z`} fill="#ffd23f" />
          <path d={`M${izquierda + 3} ${arriba - 1} L${izquierda} ${arriba - 9} M${izquierda + 5} ${arriba - 2} L${izquierda + 5} ${arriba - 10}`} stroke="#3fbf5a" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {(["naranja", "limon", "pomelo"] as const)
        .filter((fruta) => adornos.includes(fruta))
        .slice(0, 1)
        .map((fruta) => (
          <Rodaja key={fruta} cx={derecha} cy={arriba} fruta={fruta} />
        ))}

      {adornos.includes("cereza") && (
        <g>
          <path d={`M${derecha - 7} ${arriba - 1} Q${derecha - 6} ${arriba - 9} ${derecha - 1} ${arriba - 11}`} stroke="#3fbf5a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <circle cx={derecha - 7} cy={arriba} r="3.4" fill="#e0233d" />
          <circle cx={derecha - 8} cy={arriba - 1} r="1" fill="#ffffff" opacity="0.7" />
        </g>
      )}
    </svg>
  );
}

const FRUTAS = {
  naranja: { cascara: "#ff8a1f", pulpa: "#ffc35a" },
  limon: { cascara: "#6ccb3b", pulpa: "#d8f59a" },
  pomelo: { cascara: "#ff8f6b", pulpa: "#ffc7b5" },
};

/** Una rodaja de fruta enganchada al borde del vaso. */
function Rodaja({ cx, cy, fruta }: { cx: number; cy: number; fruta: keyof typeof FRUTAS }) {
  const { cascara, pulpa } = FRUTAS[fruta];

  return (
    <g>
      <circle cx={cx} cy={cy} r="6.5" fill={cascara} />
      <circle cx={cx} cy={cy} r="5" fill={pulpa} />
      <path
        d={`M${cx - 5} ${cy} H${cx + 5} M${cx} ${cy - 5} V${cy + 5} M${cx - 3.5} ${cy - 3.5} L${cx + 3.5} ${cy + 3.5} M${cx - 3.5} ${cy + 3.5} L${cx + 3.5} ${cy - 3.5}`}
        stroke={cascara}
        strokeWidth="0.8"
        opacity="0.8"
      />
    </g>
  );
}
