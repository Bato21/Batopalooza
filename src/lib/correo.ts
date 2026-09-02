/**
 * El correo es la identidad del invitado: el mismo correo en otro teléfono
 * recupera su canción y sus fotos. Por eso todo lo que se escriba en el login
 * pasa por aquí antes de llegar a Supabase — dos formas distintas de escribir
 * la misma dirección crearían dos personas, cada una con su fila en `guests`,
 * su canción y su galería.
 */

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/;

/** Proveedores donde `usuario+loquesea@` llega al mismo buzón. */
const ACEPTAN_ETIQUETA = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "outlook.cl",
  "outlook.es",
  "hotmail.com",
  "hotmail.cl",
  "hotmail.es",
  "live.com",
  "live.cl",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
]);

/** Solo Gmail ignora los puntos del usuario. */
const IGNORAN_PUNTOS = new Set(["gmail.com", "googlemail.com"]);

/** Dominios que damos por buenos y contra los que se miden los typos. */
const DOMINIOS_CONOCIDOS = [
  "gmail.com",
  "hotmail.com",
  "hotmail.cl",
  "hotmail.es",
  "outlook.com",
  "outlook.cl",
  "outlook.es",
  "live.com",
  "live.cl",
  "icloud.com",
  "me.com",
  "mail.com",
  "yahoo.com",
  "yahoo.es",
  "protonmail.com",
  "proton.me",
  "uc.cl",
  "uchile.cl",
  "usach.cl",
  "udd.cl",
  "uai.cl",
  "unab.cl",
  "duoc.cl",
  "duocuc.cl",
  "terra.cl",
  "vtr.net",
];

/**
 * Deja el correo en su forma canónica: sin espacios, en minúsculas y, en los
 * proveedores que lo permiten, sin la etiqueta `+algo` ni los puntos del
 * usuario. Así `Bato.Vial+fiesta@Gmail.com` y `batovial@gmail.com` entran a la
 * misma cuenta en vez de crear dos invitados.
 */
export function normalizarCorreo(bruto: string): string {
  const limpio = bruto.replace(/\s+/g, "").toLowerCase();

  const arroba = limpio.lastIndexOf("@");
  if (arroba < 1) return limpio;

  let usuario = limpio.slice(0, arroba);
  let dominio = limpio.slice(arroba + 1);

  // googlemail es el mismo buzón que gmail.
  if (dominio === "googlemail.com") dominio = "gmail.com";

  if (ACEPTAN_ETIQUETA.has(dominio)) {
    const mas = usuario.indexOf("+");
    if (mas > 0) usuario = usuario.slice(0, mas);
  }

  if (IGNORAN_PUNTOS.has(dominio)) {
    usuario = usuario.replace(/\./g, "");
  }

  return `${usuario}@${dominio}`;
}

export function correoValido(correo: string): boolean {
  return EMAIL_VALIDO.test(correo);
}

/** Distancia de edición, cortada en cuanto se pasa del tope. */
function distancia(a: string, b: string, tope: number): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;

  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i += 1) {
    const siguiente = [i];
    let minima = i;

    for (let j = 1; j <= b.length; j += 1) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      const valor = Math.min(
        fila[j] + 1, // borrar
        siguiente[j - 1] + 1, // insertar
        fila[j - 1] + costo, // sustituir
      );
      siguiente.push(valor);
      if (valor < minima) minima = valor;
    }

    if (minima > tope) return tope + 1;
    fila = siguiente;
  }

  return fila[b.length];
}

/**
 * Si el dominio se parece mucho a uno conocido pero no lo es, devuelve el
 * correo corregido. `gmail.con`, `gmial.com` y `hotmial.com` caen aquí.
 * Es una sugerencia, nunca un reemplazo automático: hay dominios reales que
 * no están en la lista.
 */
export function sugerirCorreo(correo: string): string | null {
  const arroba = correo.lastIndexOf("@");
  if (arroba < 1) return null;

  const usuario = correo.slice(0, arroba);
  const dominio = correo.slice(arroba + 1);

  if (dominio.length < 5 || DOMINIOS_CONOCIDOS.includes(dominio)) return null;

  let mejor: string | null = null;
  let mejorDistancia = 3;

  for (const candidato of DOMINIOS_CONOCIDOS) {
    const d = distancia(dominio, candidato, 2);
    if (d < mejorDistancia) {
      mejor = candidato;
      mejorDistancia = d;
    }
  }

  if (!mejor) return null;

  // Se vuelve a normalizar: al corregir el dominio pueden empezar a aplicar
  // reglas que antes no aplicaban. `bato.vial@gmail.con` corregido es
  // `batovial@gmail.com`, sin los puntos, que es la cuenta que existe de verdad.
  return normalizarCorreo(`${usuario}@${mejor}`);
}
