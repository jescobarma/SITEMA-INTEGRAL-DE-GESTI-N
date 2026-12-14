"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Marco, Tarjeta } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero } from "@/lib/supabase";

type Resumen = { productos: number; vencidos: number; porVencer: number; bajoMinimo: number };

export default function Panel() {
  const { activa } = useSesion();
  const [r, setR] = useState<Resumen | null>(null);

  useEffect(() => {
    if (!activa) return;
    const e = activa.empresa_id;
    const contar = (tipo: string) =>
      supabase.from("alertas").select("id", { count: "exact", head: true })
        .eq("empresa_id", e).eq("estado", "abierta").eq("tipo", tipo);
    Promise.all([
      supabase.from("productos").select("id", { count: "exact", head: true }).eq("empresa_id", e).eq("activo", true),
      contar("producto_vencido"),
      contar("vencimiento_proximo"),
      contar("stock_minimo"),
    ]).then(([p, v, pv, m]) =>
      setR({ productos: p.count ?? 0, vencidos: v.count ?? 0, porVencer: pv.count ?? 0, bajoMinimo: m.count ?? 0 }),
    );
  }, [activa]);

  return (
    <Marco titulo="Panel">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tarjeta titulo="Productos activos" valor={r ? fmtNumero(r.productos) : "…"} />
        <Tarjeta titulo="Lotes vencidos con existencia" valor={r ? fmtNumero(r.vencidos) : "…"} tono={r?.vencidos ? "critica" : "normal"} />
        <Tarjeta titulo="Lotes por vencer" valor={r ? fmtNumero(r.porVencer) : "…"} tono={r?.porVencer ? "alerta" : "normal"} />
        <Tarjeta titulo="Productos bajo stock mínimo" valor={r ? fmtNumero(r.bajoMinimo) : "…"} tono={r?.bajoMinimo ? "alerta" : "normal"} />
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Las alertas se actualizan cada día a las 6:00 a. m. Puedes verlas en <Link className="underline" href="/alertas/">Alertas</Link>.
        Ventas, cartera e indicadores financieros llegan en las siguientes entregas.
      </p>
    </Marco>
  );
}
