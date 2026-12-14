"use client";

import { useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero, fmtFecha } from "@/lib/supabase";

type Lote = {
  bodega: string; codigo: string; producto: string; lote: string;
  fecha_vencimiento: string; cantidad: number; dias_restantes: number;
};

export default function Inventario() {
  const { activa } = useSesion();
  const [lotes, setLotes] = useState<Lote[]>([]);

  useEffect(() => {
    if (!activa) return;
    supabase.from("v_lotes_por_vencer")
      .select("bodega,codigo,producto,lote,fecha_vencimiento,cantidad,dias_restantes")
      .eq("empresa_id", activa.empresa_id).order("fecha_vencimiento").limit(500)
      .then(({ data }) => setLotes((data ?? []) as Lote[]));
  }, [activa]);

  const color = (d: number) => (d < 0 ? "bg-red-100 text-red-800" : d <= 7 ? "bg-amber-100 text-amber-800" : d <= 30 ? "bg-yellow-50 text-yellow-800" : "");

  return (
    <Marco titulo="Inventario por lote">
      <p className="mb-4 text-sm text-slate-600">Ordenado por fecha de vencimiento. Las ventas salen primero del lote que vence antes y nunca de un lote vencido.</p>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left"><tr>
            <th className="p-3">Producto</th><th className="p-3">Bodega</th><th className="p-3">Lote</th>
            <th className="p-3">Vence</th><th className="p-3 text-right">Días</th><th className="p-3 text-right">Cantidad</th>
          </tr></thead>
          <tbody>
            {lotes.map((l, i) => (
              <tr key={i} className={`border-t ${color(l.dias_restantes)}`}>
                <td className="p-3">{l.producto}<div className="font-mono text-xs opacity-70">{l.codigo}</div></td>
                <td className="p-3">{l.bodega}</td>
                <td className="p-3 font-mono">{l.lote}</td>
                <td className="p-3">{fmtFecha(l.fecha_vencimiento)}</td>
                <td className="p-3 text-right">{l.dias_restantes < 0 ? "Vencido" : l.dias_restantes}</td>
                <td className="p-3 text-right">{fmtNumero(l.cantidad)}</td>
              </tr>
            ))}
            {lotes.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No hay existencias registradas.</td></tr>}
          </tbody>
        </table>
      </div>
    </Marco>
  );
}
