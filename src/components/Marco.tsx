"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSesion } from "@/components/Sesion";
import { IconoInicio, Logo } from "@/components/Iconos";

export function Marco({ titulo, inicio = false, children }: { titulo: string; inicio?: boolean; children: React.ReactNode }) {
  const { cargando, sesion, membresias, activa, elegirEmpresa, salir } = useSesion();
  const router = useRouter();

  useEffect(() => {
    if (!cargando && !sesion) router.replace("/login/");
  }, [cargando, sesion, router]);

  if (cargando || !sesion) {
    return <div className="p-8 text-slate-500">Cargando…</div>;
  }

  if (!activa) {
    return (
      <div className="mx-auto max-w-md p-8">
        <h1 className="text-xl font-semibold">Sin empresa asignada</h1>
        <p className="mt-2 text-slate-600">
          Tu usuario ({sesion.user.email}) todavía no pertenece a ninguna empresa. Pide al administrador que te agregue.
        </p>
        <button onClick={salir} className="mt-4 rounded-lg border px-4 py-2">Cerrar sesión</button>
      </div>
    );
  }

  const empresa = activa.empresas?.nombre_comercial ?? activa.empresas?.razon_social;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="border-b-4 border-lime-500 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Logo className="h-9 w-9 text-orange-700" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold text-slate-900">{empresa}</div>
            <div className="truncate text-xs text-slate-500">{activa.nombre} · {activa.rol}</div>
          </div>
          {membresias.length > 1 && (
            <select className="hidden rounded-lg border px-2 py-1 text-sm sm:block" value={activa.empresa_id} onChange={(e) => elegirEmpresa(e.target.value)}>
              {membresias.map((m) => (
                <option key={m.empresa_id} value={m.empresa_id}>{m.empresas?.nombre_comercial ?? m.empresas?.razon_social}</option>
              ))}
            </select>
          )}
          {!inicio && (
            <Link href="/" className="flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-700">
              <IconoInicio className="h-4 w-4" /> Inicio
            </Link>
          )}
          <button onClick={salir} className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">Salir</button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">
        {!inicio && <h1 className="mb-6 text-2xl font-semibold text-slate-900">{titulo}</h1>}
        {children}
      </main>
    </div>
  );
}

export function Tarjeta({ titulo, valor, nota, tono = "normal" }: { titulo: string; valor: string; nota?: string; tono?: "normal" | "alerta" | "critica" }) {
  const borde = tono === "critica" ? "border-red-300" : tono === "alerta" ? "border-amber-300" : "border-slate-200";
  return (
    <div className={`rounded-xl border ${borde} bg-white p-4`}>
      <div className="text-sm text-slate-500">{titulo}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{valor}</div>
      {nota && <div className="mt-1 text-xs text-slate-500">{nota}</div>}
    </div>
  );
}
