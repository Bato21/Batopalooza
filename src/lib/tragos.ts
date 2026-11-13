/**
 * Los tragos que se pueden elegir. La lista es cerrada a propósito: con texto
 * libre "piscola", "pisco con coca" y "Piscola 🥃" serían tres grupos, y el
 * punto es que dos personas que quieren lo mismo se encuentren.
 *
 * Igual que `ComoNosConocemos`, la lista vive en tres sitios: aquí, en la
 * validación de `guardarTrago` (que lee este mismo arreglo) y en el check
 * `guests_trago_check` de Postgres. Agregar uno aquí sin tocar el check
 * compila, pero revienta al guardar.
 */
export const TRAGOS = [
  {
    id: "ramazzotti",
    nombre: "Ramazzotti",
    descripcion: "Amaro italiano con espumante, tónica y una rodaja de naranja.",
  },
  {
    id: "aperol",
    nombre: "Aperol",
    descripcion: "Aperol, espumante y un chorrito de soda. Naranjo y amargo.",
  },
  {
    id: "piscola",
    nombre: "Piscola",
    descripcion: "Pisco con Coca-Cola y mucho hielo. El clásico de siempre.",
  },
  {
    id: "tinto_verano",
    nombre: "Tinto de Verano / Sangría",
    descripcion: "Vino tinto con fruta, limón y algo con gas. Fresco y fácil.",
  },
  {
    id: "gin_tonic",
    nombre: "Gin Tonic",
    descripcion: "Gin, tónica y pepino o limón en copa balón.",
  },
  {
    id: "moscow_mule",
    nombre: "Moscow Mule",
    descripcion: "Vodka, ginger beer y limón de pica en jarro de cobre.",
  },
  {
    id: "mojito",
    nombre: "Mojito",
    descripcion: "Ron blanco, menta, limón, azúcar y soda.",
  },
  {
    id: "michelada",
    nombre: "Michelada",
    descripcion: "Cerveza con limón, sal en el borde y algo de picante.",
  },
  {
    id: "cerveza",
    nombre: "Cerveza",
    descripcion: "Bien helada, de lata, de botella o artesanal.",
  },
  {
    id: "pisco_sour",
    nombre: "Pisco Sour",
    descripcion: "Pisco, limón de pica y azúcar, con su espuma arriba.",
  },
  {
    id: "daiquiri",
    nombre: "Daiquiri",
    descripcion: "Ron, limón y azúcar. Clásico o de frutilla.",
  },
  {
    id: "margarita",
    nombre: "Margarita",
    descripcion: "Tequila, triple sec y limón, con sal en el borde.",
  },
  {
    id: "pina_colada",
    nombre: "Piña Colada",
    descripcion: "Ron, piña y crema de coco. Cremosa y de vacaciones.",
  },
  {
    id: "paloma",
    nombre: "Paloma",
    descripcion: "Tequila con bebida de pomelo y un poco de limón.",
  },
  {
    id: "tequila_sunrise",
    nombre: "Tequila Sunrise",
    descripcion: "Tequila, jugo de naranja y granadina que baja al fondo.",
  },
  {
    id: "tom_collins",
    nombre: "Tom Collins",
    descripcion: "Gin, limón, azúcar y soda. Largo y refrescante.",
  },
  {
    id: "mango_sour",
    nombre: "Mango Sour",
    descripcion: "El sour de pisco, pero con pulpa de mango.",
  },
  {
    id: "fernet",
    nombre: "Fernet",
    descripcion: "Fernet con Coca-Cola. Amargo, oscuro y con espuma.",
  },
] as const;

export type TragoId = (typeof TRAGOS)[number]["id"];
export type Trago = (typeof TRAGOS)[number];

const POR_ID = new Map<string, Trago>(TRAGOS.map((trago) => [trago.id, trago]));

export function esTragoValido(id: string): id is TragoId {
  return POR_ID.has(id);
}

export function obtenerTrago(id: string | null | undefined): Trago | null {
  return id ? (POR_ID.get(id) ?? null) : null;
}

/**
 * Minúsculas, sin tildes ni signos: "Piña" y "pina", o "sangria" y
 * "Sangría", son la misma búsqueda.
 */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Busca en el nombre y la descripción. Cada palabra escrita tiene que
 * aparecer en algún lado, así "gin limon" encuentra el Tom Collins.
 */
export function filtrarTragos(consulta: string): Trago[] {
  const palabras = normalizar(consulta).split(" ").filter(Boolean);
  if (palabras.length === 0) return [...TRAGOS];

  return TRAGOS.filter((trago) => {
    const texto = normalizar(`${trago.nombre} ${trago.descripcion}`);
    return palabras.every((palabra) => texto.includes(palabra));
  });
}

/** Quién eligió qué. Lo arma el servidor; RLS no deja leer filas ajenas. */
export type EleccionTrago = {
  guestId: string;
  nombre: string;
  trago: TragoId;
};

/** Agrupa por trago sin reordenar: cada grupo queda en el orden en que llegó. */
export function agruparPorTrago(
  elecciones: EleccionTrago[],
): Map<TragoId, EleccionTrago[]> {
  const grupos = new Map<TragoId, EleccionTrago[]>();
  for (const eleccion of elecciones) {
    const grupo = grupos.get(eleccion.trago) ?? [];
    grupo.push(eleccion);
    grupos.set(eleccion.trago, grupo);
  }
  return grupos;
}
