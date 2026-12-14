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
  href?: string;            // sin href = próximamente
  Icono: (p: { className?: string }) => React.ReactElement;
  roles: Rol[];
  contador?: "alertas";
};


const MODULOS: Modulo[] = [
  { texto: "Ventas", Icono: IconoVentas, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Caja", Icono: IconoCaja, roles: ["gerente", "administrativo", "conductor"] },
  { texto: "Compras", Icono: IconoCompras, roles: ["gerente", "administrativo"] },
  { texto: "Inventario", href: "/inventario/", Icono: IconoInventario, roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { texto: "Productos", href: "/productos/", Icono: IconoProductos, roles: ["gerente", "administrativo", "vendedor", "bodega"] },
  { texto: "Clientes", Icono: IconoClientes, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Proveedores", Icono: IconoProveedores, roles: ["gerente", "administrativo"] },
  { texto: "Cartera", Icono: IconoCartera, roles: ["gerente", "administrativo", "vendedor"] },
  { texto: "Alertas", href: "/alertas/", Icono: IconoAlertas, roles: ["gerente", "administrativo", "bodega"], contador: "alertas" },
  { texto: "Reportes", Icono: IconoReportes, roles: ["gerente", "administrativo"] },
  { texto: "Configuración", Icono: IconoAjustes, roles: ["gerente"] },
];

export default function Inicio() {
  const { activa } = useSesion();
  const [alertas, setAlertas] = useState<{ total: number; criticas: number } | null>(null);

  useEffect(() => {
    if (!activa || !["gerente", "administrativo", "bodega"].includes(activa.rol)) return;
    const q = () => supabase.from("alertas").select("id", { count: "exact", head: true })
      .eq("empresa_id", activa.empresa_id).eq("estado", "abierta");
    Promise.all([q(), q().eq("severidad", "critica")]).then(([t, c]) =>
      setAlertas({ total: t.count ?? 0, criticas: c.count ?? 0 }));
  }, [activa]);

  const visibles = MODULOS.filter((m) => activa && m.roles.includes(activa.rol));

  return (
    <Marco titulo="Inicio" inicio>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map(({ texto, href, Icono, contador }) => {
          const contenido = (
            <>
              <Icono className="h-14 w-14 shrink-0 text-white md:h-16 md:w-16" />
              <span className="flex-1 text-center text-lg font-bold uppercase tracking-wide text-white md:text-xl">{texto}</span>
              {contador === "alertas" && alertas && alertas.total > 0 && (
                <span className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-xs font-bold ${alertas.criticas ? "bg-red-500" : "bg-amber-500"} text-white`}>
                  {alertas.total}
                </span>
              )}
              {!href && <span className="absolute bottom-2 right-3 text-xs text-slate-400">Próximamente</span>}
            </>
          );
          const clase = "relative flex min-h-28 items-center gap-4 rounded-md border-4 border-slate-300 px-5 py-6 shadow-sm transition";
          return href ? (
            <Link key={texto} href={href} className={`${clase} bg-slate-800 hover:border-lime-500 hover:bg-slate-700`}>{contenido}</Link>
          ) : (
            <div key={texto} aria-disabled className={`${clase} cursor-not-allowed bg-slate-700/70`}>{contenido}</div>
          );
        })}
      </div>
    </Marco>
  );
}
