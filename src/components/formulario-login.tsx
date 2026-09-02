"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { AuthError } from "@supabase/supabase-js";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { correoValido, normalizarCorreo, sugerirCorreo } from "@/lib/correo";
import { Boton } from "@/components/ui/boton";

/**
 * Entrada sin correos.
 *
 * El servicio de correo de Supabase solo entrega a miembros del equipo del
 * proyecto y va a 2 mensajes por hora, así que el enlace mágico no servía para
 * 150 invitados. En vez de eso hay una contraseña única para toda la fiesta,
 * que se reparte junto al enlace y viene prellenada en `?clave=`.
 *
 * Se sigue pidiendo el correo porque es la identidad del invitado: el mismo
 * correo en otro teléfono recupera su canción y sus fotos. Y porque así el
 * resto de la app (RLS, Storage, las funciones de Postgres) sigue apoyada en
 * `auth.uid()` sin cambiar nada.
 *
 * Todo el cuidado está en no crear personas duplicadas. Un correo escrito
 * distinto en el computador que en el teléfono no es un login fallido: es un
 * invitado nuevo, en blanco, y la canción y las fotos se quedan en la otra
 * cuenta. Por eso:
 *
 * 1. El correo se normaliza (`lib/correo.ts`) antes de tocar Supabase.
 * 2. Nunca se crea una cuenta sin preguntar. Si no existe, se avisa y se
 *    ofrece la corrección del dominio cuando se parece a un typo.
 * 3. El correo que funcionó queda guardado en el navegador para que la próxima
 *    vez en ese dispositivo no haya que escribirlo de nuevo.
 */

const MEMORIA = "batopalooza:correo";

type Estado = "reposo" | "entrando" | "confirmar" | "creando" | "error";

/** Supabase responde lo mismo si no existe la cuenta o si la clave está mal. */
function esCredencialInvalida(error: AuthError): boolean {
  return (
    error.code === "invalid_credentials" ||
    error.message.toLowerCase().includes("invalid login credentials")
  );
}

export function FormularioLogin({
  proximo,
  claveSugerida,
}: {
  proximo?: string;
  claveSugerida?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState(claveSugerida ?? "");
  const [estado, setEstado] = useState<Estado>("reposo");
  const [mensaje, setMensaje] = useState<string | null>(null);
  /** El correo normalizado que está a punto de crear una cuenta nueva. */
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [sugerencia, setSugerencia] = useState<string | null>(null);

  // El correo de la última entrada en este dispositivo. Evita el duplicado más
  // tonto: volver a escribirlo de memoria y equivocarse en una letra.
  //
  // Va en un efecto y no en el estado inicial a propósito: `localStorage` no
  // existe en el servidor, y si el valor inicial fuera distinto en cada lado la
  // hidratación del input quedaría descuadrada. Un render extra al montar.
  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(MEMORIA);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- leer el almacenamiento del navegador solo se puede después de montar
      if (guardado) setEmail(guardado);
    } catch {
      // Navegador con almacenamiento bloqueado: se escribe a mano y ya.
    }
  }, []);

  function fallar(texto: string) {
    setEstado("error");
    setMensaje(texto);
  }

  function volverAlFormulario(correo?: string) {
    if (correo) setEmail(correo);
    setPendiente(null);
    setSugerencia(null);
    setEstado("reposo");
    setMensaje(null);
  }

  function entrar(correo: string) {
    try {
      window.localStorage.setItem(MEMORIA, correo);
    } catch {
      // Ídem: guardar es una comodidad, no un requisito.
    }
    // La sesión ya está en las cookies; refresh() hace que el servidor la vea.
    router.replace(proximo?.startsWith("/") ? proximo : "/onboarding");
    router.refresh();
  }

  /**
   * Intenta entrar con una cuenta que ya existe. Si Supabase dice que la
   * credencial no sirve, no se crea nada: se pasa a preguntar.
   */
  async function intentarEntrar(correo: string, contrasena: string) {
    setEstado("entrando");
    setMensaje(null);

    const supabase = crearClienteNavegador();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: correo,
      password: contrasena,
    });

    if (data?.session) {
      entrar(correo);
      return;
    }

    if (!error) {
      fallar("No pudimos entrar. Inténtalo otra vez en un momento.");
      return;
    }

    if (esCredencialInvalida(error)) {
      // O no existe la cuenta, o la contraseña está mal. En los dos casos
      // crear una cuenta a ciegas es lo peor que podríamos hacer.
      setPendiente(correo);
      setSugerencia(sugerirCorreo(correo));
      setEstado("confirmar");
      setMensaje(null);
      return;
    }

    const texto = error.message.toLowerCase();
    if (error.status === 429 || texto.includes("rate") || texto.includes("limit")) {
      fallar("Muchos intentos seguidos desde esta conexión. Espera un minuto.");
    } else if (texto.includes("confirm")) {
      fallar(
        "Tu cuenta existe pero está esperando confirmación por correo. Avísale a Bato.",
      );
    } else {
      fallar("Se cayó la conexión. Inténtalo otra vez en un momento.");
    }
  }

  /** Solo se llama cuando el invitado confirmó que es su primera vez. */
  async function crearCuenta(correo: string, contrasena: string) {
    setEstado("creando");
    setMensaje(null);

    const supabase = crearClienteNavegador();
    const { data, error } = await supabase.auth.signUp({
      email: correo,
      password: contrasena,
    });

    if (error) {
      const texto = error.message.toLowerCase();

      // El correo ya existe, así que lo que falló antes fue la contraseña.
      if (texto.includes("already") || texto.includes("registered")) {
        setEstado("confirmar");
        setMensaje(
          "Ese correo ya está registrado, así que lo que no calza es la contraseña. Revisa el enlace que te pasaron.",
        );
      } else if (texto.includes("rate") || texto.includes("limit")) {
        setEstado("confirmar");
        setMensaje("Muchos registros seguidos desde esta conexión. Espera un minuto.");
      } else if (texto.includes("invalid")) {
        setEstado("confirmar");
        setMensaje("Supabase no acepta ese correo. Prueba con otro.");
      } else if (texto.includes("password")) {
        setEstado("confirmar");
        setMensaje("La contraseña es demasiado corta.");
      } else {
        setEstado("confirmar");
        setMensaje("No pudimos crear la cuenta. Inténtalo otra vez en un momento.");
      }
      return;
    }

    // Sin error pero sin sesión: la confirmación por correo sigue activada en
    // Supabase. Si redirigiéramos igual, el proxy lo devolvería aquí en bucle.
    if (!data.session) {
      fallar(
        "La cuenta quedó creada pero no pudimos iniciar la sesión. Avísale a Bato: falta desactivar la confirmación por correo.",
      );
      return;
    }

    entrar(correo);
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();

    const correo = normalizarCorreo(email);
    const contrasena = clave.trim();

    if (!correoValido(correo)) {
      fallar("Ese correo no se ve bien. Revísalo.");
      return;
    }
    if (!contrasena) {
      fallar("Falta la contraseña de la fiesta, la que va en el enlace.");
      return;
    }

    await intentarEntrar(correo, contrasena);
  }

  const trabajando = estado === "entrando" || estado === "creando";

  if (pendiente && (estado === "confirmar" || estado === "creando")) {
    return (
      <ConfirmarCuentaNueva
        correo={pendiente}
        sugerencia={sugerencia}
        mensaje={mensaje}
        creando={estado === "creando"}
        alCrear={() => void crearCuenta(pendiente, clave.trim())}
        alUsarSugerencia={(correo) => {
          setPendiente(null);
          setSugerencia(null);
          setEmail(correo);
          void intentarEntrar(correo, clave.trim());
        }}
        alCorregir={() => volverAlFormulario(pendiente)}
      />
    );
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
      <label htmlFor="email" className="sr-only">
        Tu correo
      </label>
      <input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint={claveSugerida ? "go" : "next"}
        placeholder="tu@correo.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (estado === "error") {
            setEstado("reposo");
            setMensaje(null);
          }
        }}
        className="campo text-xl sm:text-2xl"
        aria-invalid={estado === "error"}
        aria-describedby={mensaje ? "error-login" : undefined}
      />

      {/* Si vino en el enlace no se muestra: una cosa menos que escribir. */}
      {!claveSugerida && (
        <>
          <label htmlFor="clave" className="sr-only">
            Contraseña de la fiesta
          </label>
          <input
            id="clave"
            name="clave"
            type="password"
            autoComplete="current-password"
            enterKeyHint="go"
            placeholder="Contraseña de la fiesta"
            value={clave}
            onChange={(e) => {
              setClave(e.target.value);
              if (estado === "error") {
                setEstado("reposo");
                setMensaje(null);
              }
            }}
            className="campo text-xl"
          />
        </>
      )}

      <Boton
        type="submit"
        variante="acento"
        cargando={trabajando}
        className="w-full"
      >
        {trabajando ? "Entrando..." : "Entrar"}
      </Boton>

      <AnimatePresence>
        {mensaje && (
          <motion.p
            id="error-login"
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="text-sm text-error"
          >
            {mensaje}
          </motion.p>
        )}
      </AnimatePresence>

      <p className="text-center text-sm text-texto-tenue">
        {claveSugerida
          ? "Usa siempre el mismo correo: es lo que te reconoce en otro teléfono. No te vamos a escribir."
          : "La contraseña va en el enlace que te pasaron."}
      </p>
    </form>
  );
}

/**
 * El paso que impide el duplicado. Se llega aquí cuando Supabase no reconoció
 * la combinación de correo y contraseña, que es exactamente el momento en el
 * que antes se creaba una cuenta nueva sin avisar.
 */
function ConfirmarCuentaNueva({
  correo,
  sugerencia,
  mensaje,
  creando,
  alCrear,
  alUsarSugerencia,
  alCorregir,
}: {
  correo: string;
  sugerencia: string | null;
  mensaje: string | null;
  creando: boolean;
  alCrear: () => void;
  alUsarSugerencia: (correo: string) => void;
  alCorregir: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4"
    >
      <div>
        <p className="text-sm text-texto-tenue">
          No hay ninguna cuenta con
        </p>
        <p className="titulo mt-1 break-all text-2xl text-texto">{correo}</p>
      </div>

      {sugerencia && (
        <div className="rounded-2xl border border-acento/40 bg-acento/10 p-4">
          <p className="text-sm text-texto">
            ¿Quisiste decir <span className="font-bold">{sugerencia}</span>?
          </p>
          <Boton
            type="button"
            variante="acento"
            onClick={() => alUsarSugerencia(sugerencia)}
            className="mt-3 h-12 w-full"
          >
            Sí, entrar con ese
          </Boton>
        </div>
      )}

      <p className="text-sm leading-snug text-texto-tenue">
        Si ya te registraste antes, es un typo en el correo o la contraseña
        equivocada. Crear una cuenta nueva te deja sin la canción ni las fotos
        que ya tenías.
      </p>

      <div className="flex flex-col gap-3">
        <Boton
          type="button"
          variante={sugerencia ? "borde" : "acento"}
          cargando={creando}
          onClick={alCrear}
          className="w-full"
        >
          {creando ? "Creando…" : "Es mi primera vez, crear mi cuenta"}
        </Boton>
        <Boton
          type="button"
          variante="fantasma"
          onClick={alCorregir}
          disabled={creando}
          className="w-full"
        >
          Corregir el correo
        </Boton>
      </div>

      <AnimatePresence>
        {mensaje && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="text-sm text-error"
          >
            {mensaje}
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
