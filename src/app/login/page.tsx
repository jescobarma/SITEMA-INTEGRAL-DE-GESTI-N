"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { DesarrolladoPor, NombreSistema } from "@/components/Marca";

function Ojo({ tachado }: { tachado: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {tachado && <path d="M3 3l18 18" />}
    </svg>
  );
}

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("cierre_motivo") === "inactividad") {
      localStorage.removeItem("cierre_motivo");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAviso("Tu sesión se cerró por inactividad. Ingresa de nuevo para continuar.");
    }
  }, []);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
    setEnviando(false);
    if (error) setError("Correo o contraseña incorrectos.");
    else router.replace("/");
  }

  const campo =
    "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1E6FE8] focus:ring-4 focus:ring-[#1E6FE8]/15";

  return (
    <div className="min-h-screen">
      {/* Formulario */}
      <section className="flex min-h-screen flex-col bg-slate-50">
        <header className="px-6 pt-5 md:px-10 md:pt-7">
          <NombreSistema />
        </header>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-sm">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Bienvenido</h1>
            <p className="mt-1 text-slate-500">Ingresa con tu cuenta para continuar.</p>

            {aviso && (
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="status">{aviso}</div>
            )}

            <form onSubmit={entrar} className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">Correo electrónico</label>
                <input id="email" type="email" required autoComplete="email" placeholder="nombre@empresa.com"
                  value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
              </div>
              <div>
                <label htmlFor="clave" className="mb-1.5 block text-sm font-medium text-slate-700">Contraseña</label>
                <div className="relative">
                  <input id="clave" type={verClave ? "text" : "password"} required autoComplete="current-password" placeholder="••••••••"
                    value={clave} onChange={(e) => setClave(e.target.value)} className={`${campo} pr-12`} />
                  <button type="button" onClick={() => setVerClave(!verClave)}
                    aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={verClave}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 hover:text-[#1E6FE8]">
                    <Ojo tachado={verClave} />
                  </button>
                </div>
              </div>

              {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

              <button disabled={enviando}
                className="w-full rounded-xl bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] py-3 font-semibold text-white shadow-lg shadow-[#1E6FE8]/25 transition hover:brightness-110 disabled:opacity-60">
                {enviando ? "Ingresando…" : "Ingresar"}
              </button>
            </form>

            <p className="mt-6 text-center text-xs font-medium text-emerald-600">
              Por seguridad, la sesión se cierra sola después de un tiempo sin uso.
            </p>
          </div>
        </div>
        <footer className="border-t border-slate-200 py-4">
          <DesarrolladoPor />
        </footer>
      </section>
    </div>
  );
}
