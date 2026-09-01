"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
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
 */

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Estado = "reposo" | "entrando" | "error";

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

  function fallar(texto: string) {
    setEstado("error");
    setMensaje(texto);
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();

    const limpio = email.trim().toLowerCase();
    const contrasena = clave.trim();

    if (!EMAIL_VALIDO.test(limpio)) {
      fallar("Ese correo no se ve bien. Revísalo.");
      return;
    }
    if (!contrasena) {
      fallar("Falta la contraseña de la fiesta, la que va en el enlace.");
      return;
    }

    setEstado("entrando");
    setMensaje(null);

    const supabase = crearClienteNavegador();

    // Primero como quien vuelve; si no existe la cuenta, se crea.
    const { data: entrada, error: errorEntrar } =
      await supabase.auth.signInWithPassword({
        email: limpio,
        password: contrasena,
      });

    let sesion = entrada?.session ?? null;

    if (errorEntrar) {
      const { data: alta, error: errorCrear } = await supabase.auth.signUp({
        email: limpio,
        password: contrasena,
      });

      if (errorCrear) {
        const texto = errorCrear.message.toLowerCase();

        // El correo ya existe, así que lo que falló antes fue la contraseña.
        if (texto.includes("already") || texto.includes("registered")) {
          fallar("Esa no es la contraseña de la fiesta. Revisa el enlace que te pasaron.");
        } else if (texto.includes("rate") || texto.includes("limit")) {
          fallar("Muchos intentos seguidos desde esta conexión. Espera un minuto.");
        } else if (texto.includes("invalid")) {
          fallar("Supabase no acepta ese correo. Prueba con otro.");
        } else if (texto.includes("password")) {
          fallar("La contraseña es demasiado corta.");
        } else {
          fallar("No pudimos entrar. Inténtalo otra vez en un momento.");
        }
        return;
      }

      sesion = alta?.session ?? null;
    }

    // Sin error pero sin sesión: la confirmación por correo sigue activada en
    // Supabase. Si redirigiéramos igual, el proxy lo devolvería aquí en bucle.
    if (!sesion) {
      fallar(
        "La cuenta quedó creada pero no pudimos iniciar la sesión. Avísale a Bato: falta desactivar la confirmación por correo.",
      );
      return;
    }

    // La sesión ya está en las cookies; refresh() hace que el servidor la vea.
    router.replace(proximo?.startsWith("/") ? proximo : "/onboarding");
    router.refresh();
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
        className="campo text-2xl sm:text-3xl"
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
        cargando={estado === "entrando"}
        className="w-full"
      >
        {estado === "entrando" ? "Entrando..." : "Entrar"}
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
          ? "Tu correo es solo para reconocerte. No te vamos a escribir."
          : "La contraseña va en el enlace que te pasaron."}
      </p>
    </form>
  );
}
