"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSesion } from "@/components/Sesion";
import { IconoInicio } from "@/components/Iconos";
import { Inactividad } from "@/components/Inactividad";
import { DesarrolladoPor } from "@/components/Marca";
import { FotoPerfil } from "@/components/FotoPerfil";

export const ROLES: Record<string, string> = {
  gerente: "Gerente", administrativo: "Administrativo", vendedor: "Vendedor", bodega: "Bodega", conductor: "Conductor",
};

export const iniciales = (t: string) =>
  t.split(/\s+/).filter((p) => p && !/^(s\.?a\.?s\.?|ltda\.?|de|la|el)$/i.test(p)).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export function Marco({ titulo, inicio = false, children }: { titulo: string; inicio?: boolean; children: React.ReactNode }) {
  const { cargando, sesion, membresias, activa, elegirEmpresa, salir } = useSesion();
  const router = useRouter();

  useEffect(() => {
    if (!cargando && !sesion) router.replace("/login/");
  }, [cargando, sesion, router]);

  if (cargando || !sesion) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-300 border-t-[#1E6FE8]" aria-label="Cargando" />
      </div>
    );
  }

  if (!activa) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-xl font-semibold">Sin empresa asignada</h1>
          <p className="mt-2 text-slate-600">
            Tu usuario ({sesion.user.email}) todavía no pertenece a ninguna empresa. Pide al administrador que te agregue.
          </p>
          <button onClick={() => salir()} className="mt-6 rounded-xl border px-4 py-2">Cerrar sesión</button>
        </div>
      </div>
    );
  }

  const empresa = activa.empresas?.nombre_comercial ?? activa.empresas?.razon_social ?? "";

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <Inactividad />
      {!inicio && (
      <header className="sticky top-0 z-40 bg-[#030E22] shadow-lg shadow-slate-900/10">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 md:px-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1E6FE8] to-[#0EA5E9] text-sm font-bold text-white">
            {iniciales(empresa) || "E"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold text-white">{empresa}</div>
            <div className="truncate text-xs text-slate-400">{activa.nombre} · {ROLES[activa.rol] ?? activa.rol}</div>
          </div>
          {membresias.length > 1 && (
            <select aria-label="Cambiar de empresa" className="hidden rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-slate-200 sm:block"
              value={activa.empresa_id} onChange={(e) => elegirEmpresa(e.target.value)}>
              {membresias.map((m) => (
                <option key={m.empresa_id} value={m.empresa_id}>{m.empresas?.nombre_comercial ?? m.empresas?.razon_social}</option>
              ))}
            </select>
          )}
          {!inicio && (
            <Link href="/" className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/20">
              <IconoInicio className="h-4 w-4" /> <span className="hidden sm:inline">Inicio</span>
            </Link>
          )}
          <FotoPerfil className="h-9 w-9 text-xs" />
          <button onClick={() => salir()} className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/10 hover:text-white">Salir</button>
        </div>
        <div className="h-0.5 bg-gradient-to-r from-[#1E6FE8] via-[#0EA5E9] to-[#D9A42B]" />
      </header>
      )}
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8">
        {!inicio && <h1 className="mb-6 text-2xl font-semibold tracking-tight text-slate-900">{titulo}</h1>}
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white py-4">
        <DesarrolladoPor />
      </footer>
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
