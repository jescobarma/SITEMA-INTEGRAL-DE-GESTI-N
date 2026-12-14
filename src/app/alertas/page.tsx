"use client";

import { useCallback, useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase } from "@/lib/supabase";

type Alerta = { id: string; tipo: string; severidad: "info" | "advertencia" | "critica"; titulo: string; creado_en: string };

const ETIQUETA: Record<string, string> = {
  producto_vencido: "Vencido",
  vencimiento_proximo: "Por vencer",
  stock_minimo: "Stock mínimo",
};

export default function Alertas() {
  const { activa, sesion } = useSesion();
  const [lista, setLista] = useState<Alerta[]>([]);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    if (!activa) return;
    const { data } = await supabase.from("alertas")
      .select("id,tipo,severidad,titulo,creado_en")
      .eq("empresa_id", activa.empresa_id).eq("estado", "abierta")
      .order("severidad", { ascending: false }).order("creado_en", { ascending: false });
    setLista((data ?? []) as Alerta[]);
  }, [activa]);

  // Carga de datos asíncrona al cambiar la empresa o el filtro
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);

  async function refrescar() {
    if (!activa) return;
    setOcupado(true);
    await supabase.rpc("refrescar_alertas", { p_empresa: activa.empresa_id });
    await cargar();
    setOcupado(false);
  }

  async function atender(id: string, estado: "atendida" | "descartada") {
    await supabase.from("alertas")
      .update({ estado, atendida_por: sesion?.user.id, atendida_en: new Date().toISOString() })
      .eq("id", id);
    cargar();
  }

  const estilo = (s: string) => (s === "critica" ? "border-red-300 bg-red-50" : s === "advertencia" ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white");

  return (
    <Marco titulo="Alertas">
      <button onClick={refrescar} disabled={ocupado} className="mb-4 rounded-lg border bg-white px-4 py-2 text-sm disabled:opacity-50">
        {ocupado ? "Revisando…" : "Revisar ahora"}
      </button>
      <div className="space-y-3">
        {lista.map((a) => (
          <div key={a.id} className={`flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${estilo(a.severidad)}`}>
            <div>
              <div className="text-xs font-medium uppercase text-slate-500">{ETIQUETA[a.tipo] ?? a.tipo} · {a.severidad}</div>
              <div className="font-medium">{a.titulo}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => atender(a.id, "atendida")} className="rounded-lg bg-slate-900 px-3 py-1 text-sm text-white">Atendida</button>
              <button onClick={() => atender(a.id, "descartada")} className="rounded-lg border px-3 py-1 text-sm">Descartar</button>
            </div>
          </div>
        ))}
        {lista.length === 0 && <p className="text-slate-500">No hay alertas abiertas.</p>}
      </div>
    </Marco>
  );
}
