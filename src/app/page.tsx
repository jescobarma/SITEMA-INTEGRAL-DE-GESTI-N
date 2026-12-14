"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, type Rol } from "@/lib/supabase";
import {
  IconoAjustes, IconoAlertas, IconoCaja, IconoCartera, IconoClientes, IconoCompras,
  IconoInventario, IconoProductos, IconoProveedores, IconoReportes, IconoVentas,
} from "@/components/Iconos";

type Modulo = {
  texto: string;
  detalle: string;
  href?: string; // sin href = próximamente
  Icono: (p: { className?: string }) => React.ReactElement;
  roles: Rol[];
  contador?: "alertas";
};

const MODULOS: Modulo[] = [
  { texto: "Ventas", detalle: "Nueva venta y facturas", href: "/ventas/", Icono: IconoVentas, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Caja", detalle: "Recaudos y cierre diario", Icono: IconoCaja, roles: ["gerente", "administrativo", "conductor"] },
  { texto: "Compras", detalle: "Órdenes y recepción", Icono: IconoCompras, roles: ["gerente", "administrativo"] },
  { texto: "Inventario", detalle: "Existencias por lote", href: "/inventario/", Icono: IconoInventario, roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { texto: "Productos", detalle: "Catálogo y precios", href: "/productos/", Icono: IconoProductos, roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { texto: "Clientes", detalle: "Datos, cupos y rutas", Icono: IconoClientes, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Proveedores", detalle: "Contactos y plazos", Icono: IconoProveedores, roles: ["gerente", "administrativo"] },
  { texto: "Cartera", detalle: "Cuentas por cobrar", Icono: IconoCartera, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Alertas", detalle: "Vencimientos y stock", href: "/alertas/", Icono: IconoAlertas, roles: ["gerente", "administrativo", "bodega"], contador: "alertas" },
  { texto: "Reportes", detalle: "Indicadores y utilidad", Icono: IconoReportes, roles: ["gerente", "administrativo"] },
  { texto: "Configuración", detalle: "Empresa y seguridad", href: "/configuracion/", Icono: IconoAjustes, roles: ["gerente"] },
];

function saludo() {
  const h = new Date().getHours();
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export default function Inicio() {
  const { activa } = useSesion();
  const [alertas, setAlertas] = useState<{ total: number; criticas: number } | null>(null);
  const [hoy, setHoy] = useState({ saludo: "", fecha: "" });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHoy({
      saludo: saludo(),
      fecha: new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    });
  }, []);

  useEffect(() => {
    if (!activa || !["gerente", "administrativo", "bodega"].includes(activa.rol)) return;
    const q = () => supabase.from("alertas").select("id", { count: "exact", head: true })
      .eq("empresa_id", activa.empresa_id).eq("estado", "abierta");
    Promise.all([q(), q().eq("severidad", "critica")]).then(([t, c]) =>
      setAlertas({ total: t.count ?? 0, criticas: c.count ?? 0 }));
  }, [activa]);

  // Primero los módulos disponibles, luego los que vienen en camino
  const visibles = MODULOS.filter((m) => activa && m.roles.includes(activa.rol))
    .sort((a, b) => Number(Boolean(b.href)) - Number(Boolean(a.href)));
  const nombre = activa?.nombre.split(/[\s.@_]/)[0] ?? "";

  return (
    <Marco titulo="Inicio" inicio>
      <section className="relative mb-8 overflow-hidden rounded-3xl bg-[#030E22] p-6 text-white md:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[#1E6FE8]/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-[#D9A42B]/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm text-slate-400 first-letter:uppercase">{hoy.fecha}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
              {hoy.saludo}{nombre && `, ${nombre}`}
            </h1>
            <p className="mt-1 text-slate-300">¿Qué quieres hacer hoy?</p>
          </div>
          {alertas && (
            <Link href="/alertas/" className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-3 backdrop-blur transition hover:bg-white/10">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full text-lg font-bold ${alertas.criticas ? "bg-red-500" : alertas.total ? "bg-amber-500" : "bg-emerald-500"}`}>
                {alertas.total}
              </span>
              <span className="text-sm">
                <span className="block font-medium">{alertas.total ? "Alertas abiertas" : "Todo en orden"}</span>
                <span className="text-slate-400">{alertas.criticas ? `${alertas.criticas} críticas` : "Sin alertas críticas"}</span>
              </span>
            </Link>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visibles.map(({ texto, detalle, href, Icono, contador }) => {
          const activo = Boolean(href);
          const contenido = (
            <>
              <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${activo ? "bg-gradient-to-br from-[#1E6FE8] to-[#0EA5E9] shadow-lg shadow-[#1E6FE8]/30" : "bg-white/5"}`}>
                <Icono className={`h-9 w-9 ${activo ? "text-white" : "text-slate-500"}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-lg font-bold uppercase tracking-wider ${activo ? "text-white" : "text-slate-400"}`}>{texto}</span>
                <span className={`block text-sm ${activo ? "text-slate-300" : "text-slate-500"}`}>{activo ? detalle : "Próximamente"}</span>
              </span>
              {contador === "alertas" && alertas && alertas.total > 0 && (
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold text-white ${alertas.criticas ? "bg-red-500" : "bg-amber-500"}`}>{alertas.total}</span>
              )}
              {activo && <span className="text-xl text-slate-500 transition group-hover:translate-x-1 group-hover:text-[#D9A42B]">→</span>}
            </>
          );
          const base = "group relative flex min-h-[112px] items-center gap-5 rounded-2xl border px-5 py-5 transition";
          return activo ? (
            <Link key={texto} href={href!} className={`${base} border-slate-800 bg-gradient-to-br from-[#0B1A33] to-[#030E22] shadow-md hover:-translate-y-0.5 hover:border-[#D9A42B]/60 hover:shadow-xl`}>
              {contenido}
            </Link>
          ) : (
            <div key={texto} aria-disabled className={`${base} cursor-not-allowed border-slate-300 bg-gradient-to-br from-slate-700 to-slate-800 opacity-60`}>
              {contenido}
            </div>
          );
        })}
      </div>
    </Marco>
  );
}
