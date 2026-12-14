"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSesion } from "@/components/Sesion";
import type { Rol } from "@/lib/supabase";

const MENU: { href: string; texto: string; roles: Rol[] }[] = [
  { href: "/", texto: "Panel", roles: ["gerente", "administrativo", "vendedor", "bodega", "conductor"] },
  { href: "/productos/", texto: "Productos", roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { href: "/inventario/", texto: "Inventario", roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { href: "/alertas/", texto: "Alertas", roles: ["gerente", "administrativo", "bodega"] },
];

export function Marco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const { cargando, sesion, membresias, activa, elegirEmpresa, salir } = useSesion();
  const router = useRouter();
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);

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

  const menu = MENU.filter((m) => m.roles.includes(activa.rol));

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-slate-200 bg-slate-900 text-slate-100 md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4">
          <div>
            <div className="text-sm text-slate-400">Sistema de gestión</div>
            <div className="font-semibold">{activa.empresas?.nombre_comercial ?? activa.empresas?.razon_social}</div>
          </div>
          <button className="md:hidden" onClick={() => setAbierto(!abierto)} aria-label="Menú">☰</button>
        </div>
        <nav className={`${abierto ? "block" : "hidden"} px-2 pb-4 md:block`}>
          {menu.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              onClick={() => setAbierto(false)}
              className={`block rounded-lg px-3 py-2 ${ruta === m.href ? "bg-slate-700" : "hover:bg-slate-800"}`}
            >
              {m.texto}
            </Link>
          ))}
          {membresias.length > 1 && (
            <select
              className="mt-4 w-full rounded-lg bg-slate-800 px-2 py-2 text-sm"
              value={activa.empresa_id}
              onChange={(e) => elegirEmpresa(e.target.value)}
            >
              {membresias.map((m) => (
                <option key={m.empresa_id} value={m.empresa_id}>
                  {m.empresas?.nombre_comercial ?? m.empresas?.razon_social}
                </option>
              ))}
            </select>
          )}
          <div className="mt-4 border-t border-slate-700 px-3 pt-4 text-sm text-slate-400">
            {activa.nombre} · {activa.rol}
            <button onClick={salir} className="mt-2 block text-slate-200 underline">Cerrar sesión</button>
          </div>
        </nav>
      </aside>
      <main className="flex-1 bg-slate-50 p-4 md:p-8">
        <h1 className="mb-6 text-2xl font-semibold text-slate-900">{titulo}</h1>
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
