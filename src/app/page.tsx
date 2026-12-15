"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { ROLES } from "@/components/Marco";
import { FotoPerfil } from "@/components/FotoPerfil";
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
  { texto: "Caja", detalle: "Recaudos y cierre diario", href: "/caja/", Icono: IconoCaja, roles: ["gerente", "administrativo", "vendedor", "conductor"] },
  { texto: "Compras", detalle: "Órdenes y recepción", href: "/compras/", Icono: IconoCompras, roles: ["gerente", "administrativo"] },
  { texto: "Inventario", detalle: "Existencias por lote", href: "/inventario/", Icono: IconoInventario, roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { texto: "Productos", detalle: "Catálogo y precios", href: "/productos/", Icono: IconoProductos, roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { texto: "Clientes", detalle: "Datos, cupos y rutas", href: "/clientes/", Icono: IconoClientes, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Proveedores", detalle: "Contactos y plazos", href: "/proveedores/", Icono: IconoProveedores, roles: ["gerente", "administrativo"] },
  { texto: "Cartera", detalle: "Cuentas por cobrar", href: "/cartera/", Icono: IconoCartera, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Alertas", detalle: "Vencimientos y stock", href: "/alertas/", Icono: IconoAlertas, roles: ["gerente", "administrativo", "bodega"], contador: "alertas" },
  { texto: "Reportes", detalle: "Indicadores y utilidad", href: "/reportes/", Icono: IconoReportes, roles: ["gerente", "administrativo"] },
];


export default function Inicio() {
  const { activa, membresias, elegirEmpresa, salir } = useSesion();
  const [alertas, setAlertas] = useState<{ total: number; criticas: number } | null>(null);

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
  const empresa = activa?.empresas?.nombre_comercial ?? activa?.empresas?.razon_social ?? "";
  const esGerente = activa?.rol === "gerente";

  return (
    <Marco titulo="Inicio" inicio>
      <div className="grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-10">
        {/* Columna izquierda: empresa, usuario y ajustes (como en la referencia) */}
        <aside className="flex min-w-0 flex-row items-center gap-2 sm:gap-4 lg:flex-col lg:items-stretch lg:gap-0">
          <div className="flex min-w-0 flex-1 items-center gap-3 lg:flex-col lg:items-center lg:text-center">
            <FotoPerfil editable className="h-14 w-14 text-lg lg:h-28 lg:w-28 lg:text-3xl" />
            <div className="min-w-0 lg:mt-3">
              <div className="truncate font-bold capitalize text-slate-900 lg:whitespace-normal lg:text-lg">{activa?.nombre}</div>
              <div className="truncate text-sm text-slate-500">{activa ? ROLES[activa.rol] : ""}</div>
              <div className="mt-0.5 truncate text-xs font-semibold uppercase tracking-wide text-[#1E6FE8] lg:mt-2 lg:whitespace-normal">{empresa}</div>
            </div>
          </div>
          {membresias.length > 1 && activa && (
            <select aria-label="Cambiar de empresa" className="mt-4 hidden w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm lg:block"
              value={activa.empresa_id} onChange={(e) => elegirEmpresa(e.target.value)}>
              {membresias.map((m) => <option key={m.empresa_id} value={m.empresa_id}>{m.empresas?.nombre_comercial ?? m.empresas?.razon_social}</option>)}
            </select>
          )}

          {esGerente && (
            <Link href="/configuracion/" className="group flex shrink-0 flex-col items-center rounded-2xl p-2 text-center transition hover:bg-white lg:mt-auto lg:p-5 lg:hover:shadow-md">
              <IconoAjustes peso="duotone" className="h-11 w-11 text-[#1E6FE8] transition duration-500 group-hover:rotate-90 lg:h-24 lg:w-24" />
              <span className="mt-1 text-xs font-semibold text-slate-700 lg:mt-3 lg:text-sm">Ajustes</span>
              <span className="hidden text-xs text-slate-500 lg:block">Empresa y seguridad</span>
            </Link>
          )}
          <button onClick={() => salir()} className="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2 sm:px-4 text-sm font-medium text-slate-600 hover:bg-slate-50 lg:mt-4">
            Salir
          </button>
        </aside>

        {/* Mosaico de módulos */}
        <section className="rounded-3xl bg-gradient-to-br from-slate-200 to-slate-300/70 p-3 shadow-inner sm:p-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {visibles.map(({ texto, href, Icono, contador }) => {
              const activo = Boolean(href);
              const contenido = (
                <>
                  <Icono className="h-11 w-11 shrink-0 text-white drop-shadow sm:h-16 sm:w-16" />
                  <span className="text-center text-[13px] font-extrabold uppercase tracking-wider text-white sm:flex-1 sm:text-xl">{texto}</span>
                  {contador === "alertas" && alertas && alertas.total > 0 && (
                    <span className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${alertas.criticas ? "bg-red-500" : "bg-amber-500"}`}>{alertas.total}</span>
                  )}
                  {!activo && <span className="-mt-1 text-[9px] sm:absolute sm:bottom-2 sm:right-3 sm:mt-0 sm:text-[10px] font-medium uppercase tracking-wider text-slate-400">Próximamente</span>}
                </>
              );
              const base = "group relative flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-xl border-2 px-3 py-4 sm:min-h-[120px] sm:flex-row sm:justify-start sm:gap-4 sm:px-6 sm:py-5";
              return activo ? (
                <Link key={texto} href={href!}
                  className={`${base} border-[#3B4A6B] bg-gradient-to-br from-[#2A3A5C] to-[#14213D] shadow-md transition hover:-translate-y-0.5 hover:border-[#D9A42B] hover:shadow-xl`}>
                  {contenido}
                </Link>
              ) : (
                <div key={texto} aria-disabled className={`${base} cursor-not-allowed border-[#3B4A6B]/60 bg-gradient-to-br from-[#2A3A5C] to-[#14213D] opacity-75`}>
                  {contenido}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Marco>
  );
}
