"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Logo } from "@/components/Iconos";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
    setEnviando(false);
    if (error) setError("Correo o contraseña incorrectos.");
    else router.replace("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-800 p-4">
      <form onSubmit={entrar} className="w-full max-w-sm rounded-md border-t-4 border-lime-500 bg-white p-6 shadow-sm">
        <Logo className="mb-3 h-12 w-12 text-orange-700" />
        <h1 className="text-xl font-semibold">Iniciar sesión</h1>
        <p className="mb-6 text-sm text-slate-500">Sistema Integral de Gestión</p>
        <label className="block text-sm font-medium">Correo</label>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          className="mb-4 mt-1 w-full rounded-lg border px-3 py-2" autoComplete="email" />
        <label className="block text-sm font-medium">Contraseña</label>
        <input type="password" required value={clave} onChange={(e) => setClave(e.target.value)}
          className="mb-4 mt-1 w-full rounded-lg border px-3 py-2" autoComplete="current-password" />
        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
        <button disabled={enviando} className="w-full rounded-lg bg-slate-900 py-2 font-medium text-white disabled:opacity-50">
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
