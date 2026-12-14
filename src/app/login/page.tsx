"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, recurso } from "@/lib/supabase";
import { DesarrolladoPor } from "@/components/Marca";

const BENEFICIOS = [
  { titulo: "Inventario con vencimientos", texto: "Lotes, alertas y despacho por fecha de vencimiento." },
  { titulo: "Ventas y facturación electrónica", texto: "Integración con proveedores autorizados por la DIAN." },
  { titulo: "Indicadores para decidir", texto: "Rentabilidad, cartera y rotación en tiempo real." },
];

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
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Panel de marca */}
      <section className="relative hidden overflow-hidden bg-[#030E22] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#1E6FE8]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-[#D9A42B]/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:48px_48px]" />

        <div className="relative">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#D9A42B]">Sistema Integral de Gestión</p>
          <h2 className="mt-3 max-w-md text-3xl font-semibold leading-tight text-white">
            La operación de tu distribuidora, en un solo lugar.
          </h2>
        </div>

        <div className="relative mx-auto w-full max-w-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={recurso("/marca/dhsoftwaredata.png")} alt="DHSoftwareData" className="w-full rounded-2xl" />
        </div>

        <ul className="relative grid gap-4">
          {BENEFICIOS.map((b) => (
            <li key={b.titulo} className="flex gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rotate-45 bg-gradient-to-br from-[#1E6FE8] to-[#D9A42B]" />
              <div>
                <div className="font-medium text-white">{b.titulo}</div>
                <div className="text-sm text-slate-400">{b.texto}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Formulario */}
      <section className="flex flex-col bg-slate-50">
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-sm">
            <div className="mb-8 flex justify-center lg:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={recurso("/marca/dh-simbolo.png")} alt="DHSoftwareData" className="h-16 w-auto rounded-xl" />
            </div>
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

            <p className="mt-6 text-center text-xs text-slate-400">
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
