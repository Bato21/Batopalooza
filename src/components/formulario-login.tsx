"use client";

import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { Boton } from "@/components/ui/boton";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Estado = "reposo" | "enviando" | "enviado" | "error";

export function FormularioLogin({ proximo }: { proximo?: string }) {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<Estado>("reposo");
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const limpio = email.trim().toLowerCase();

    if (!EMAIL_VALIDO.test(limpio)) {
      setEstado("error");
      setMensaje("Ese correo no se ve bien. Revísalo.");
      return;
    }

    setEstado("enviando");
    setMensaje(null);

    const supabase = crearClienteNavegador();
    const destino = new URL("/auth/callback", window.location.origin);
    if (proximo) destino.searchParams.set("proximo", proximo);

    const { error } = await supabase.auth.signInWithOtp({
      email: limpio,
      options: { emailRedirectTo: destino.toString() },
    });

    if (error) {
      setEstado("error");
      setMensaje(
        error.message.toLowerCase().includes("rate")
          ? "Muchos intentos seguidos. Espera un minuto y prueba de nuevo."
          : "No pudimos enviar el correo. Inténtalo otra vez en un momento.",
      );
      return;
    }

    setEstado("enviado");
  }

  return (
    <div className="w-full">
      <AnimatePresence mode="wait" initial={false}>
        {estado === "enviado" ? (
          <motion.div
            key="enviado"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-3xl border-2 border-acento/40 bg-superficie/70 p-6 backdrop-blur"
          >
            <p className="titulo text-2xl text-acento">Revisa tu correo</p>
            <p className="mt-2 text-texto-tenue">
              Le mandamos un enlace a <span className="text-texto">{email.trim().toLowerCase()}</span>.
              Ábrelo en este mismo teléfono y quedas dentro.
            </p>
            <button
              type="button"
              onClick={() => {
                setEstado("reposo");
                setMensaje(null);
              }}
              className="mt-4 text-sm font-medium text-texto-tenue underline underline-offset-4 hover:text-texto"
            >
              Usar otro correo
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="formulario"
            onSubmit={enviar}
            initial={false}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col gap-4"
            noValidate
          >
            <label htmlFor="email" className="sr-only">
              Tu correo
            </label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              enterKeyHint="go"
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

            <Boton
              type="submit"
              variante="acento"
              cargando={estado === "enviando"}
              className="w-full"
            >
              {estado === "enviando" ? "Enviando..." : "Entrar"}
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
              Sin contraseñas. Te llega un enlace y listo.
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
