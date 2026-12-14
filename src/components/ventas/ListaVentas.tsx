"use client";

import { useCallback, useEffect, useState } from "react";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtPesos, hoyBogota } from "@/lib/supabase";
import { Comprobante, COLUMNAS_FACTURA, type Factura } from "@/components/ventas/Comprobante";

const PERIODOS = [
  { id: "hoy", texto: "Hoy", dias: 0 },
  { id: "7", texto: "7 días", dias: 6 },
  { id: "30", texto: "30 días", dias: 29 },
] as const;

// Inicio del día en Colombia (UTC-5), restando días
const desde = (dias: number) => {
  const d = new Date(hoyBogota() + "T00:00:00-05:00");
  d.setDate(d.getDate() - dias);
  return d.toISOString();
};

export function ListaVentas({ version }: { version: number }) {
  const { activa } = useSesion();
  const gestion = !!activa && ["gerente", "administrativo"].includes(activa.rol);
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]["id"]>("hoy");
  const [buscar, setBuscar] = useState("");
  const [lista, setLista] = useState<Factura[]>([]);
  const [clientes, setClientes] = useState<Record<string, string>>({});
  const [abierta, setAbierta] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  const cargar = useCallback(async () => {
    if (!activa) return;
    const dias = PERIODOS.find((p) => p.id === periodo)!.dias;
    let q = supabase.from("facturas").select(COLUMNAS_FACTURA).eq("empresa_id", activa.empresa_id)
      .order("fecha", { ascending: false }).limit(300);
    const num = buscar.replace(/\D/g, "");
    q = num ? q.eq("numero", Number(num)) : q.gte("fecha", desde(dias));
    const { data } = await q;
    const fs = (data ?? []) as unknown as Factura[];
    setLista(fs);
    const ids = [...new Set(fs.map((f) => f.cliente_id))];
    if (ids.length) {
      const { data: cl } = await supabase.from("clientes").select("id,razon_social").in("id", ids);
      setClientes(Object.fromEntries((cl ?? []).map((c) => [c.id, c.razon_social])));
    }
  }, [activa, periodo, buscar]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar, version, recarga]);

  const emitidas = lista.filter((f) => f.estado === "emitida");
  const total = emitidas.reduce((s, f) => s + Number(f.total), 0);
  const contado = emitidas.filter((f) => f.forma_pago === "contado").reduce((s, f) => s + Number(f.total), 0);
  const factura = lista.find((f) => f.id === abierta);

  async function anular() {
    if (!abierta) return;
    const motivo = window.prompt("¿Por qué se anula esta venta? El inventario vuelve a la bodega.")?.trim();
    if (!motivo) return;
    const { error } = await supabase.rpc("anular_venta", { p_factura: abierta, p_motivo: motivo });
    if (error) { setError(error.message); return; }
    setAbierta(null);
    setRecarga((n) => n + 1);
  }

  return (
    <div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Resumen titulo="Vendido" valor={fmtPesos(total)} nota={`${emitidas.length} ${emitidas.length === 1 ? "venta" : "ventas"}`} />
        <Resumen titulo="De contado" valor={fmtPesos(contado)} />
        <Resumen titulo="A crédito" valor={fmtPesos(total - contado)} />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex rounded-xl border border-slate-300 bg-white p-1 text-sm" role="group" aria-label="Periodo">
          {PERIODOS.map((p) => (
            <button key={p.id} type="button" onClick={() => setPeriodo(p.id)} aria-pressed={periodo === p.id}
              className={`rounded-lg px-4 py-1.5 ${periodo === p.id ? "bg-[#030E22] text-white" : "text-slate-600 hover:bg-slate-100"}`}>{p.texto}</button>
          ))}
        </div>
        <input placeholder="Buscar por número (ej. 25)" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm sm:max-w-xs"
          value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </div>

      {error && <p className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600"><tr>
            <th className="p-3">Número</th><th className="p-3">Fecha</th><th className="p-3">Cliente</th><th className="p-3">Pago</th>
            <th className="p-3 text-right">Total</th><th className="p-3 text-right">Saldo</th><th className="p-3">Estado</th>
          </tr></thead>
          <tbody>
            {lista.map((f) => (
              <tr key={f.id} onClick={() => { setError(null); setAbierta(f.id); }} className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 ${f.estado === "anulada" ? "text-slate-400" : ""}`}>
                <td className="p-3 font-mono font-semibold">{f.prefijo}-{f.numero}</td>
                <td className="p-3 whitespace-nowrap">{new Date(f.fecha).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="p-3">{clientes[f.cliente_id] ?? ""}</td>
                <td className="p-3">{f.forma_pago === "credito" ? "Crédito" : "Contado"}</td>
                <td className={`p-3 text-right font-medium ${f.estado === "anulada" ? "line-through" : "text-slate-900"}`}>{fmtPesos(f.total)}</td>
                <td className="p-3 text-right">{Number(f.saldo) > 0 ? fmtPesos(f.saldo) : "—"}</td>
                <td className="p-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${f.estado === "anulada" ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
                    {f.estado === "anulada" ? "Anulada" : "Emitida"}
                  </span>
                </td>
              </tr>
            ))}
            {lista.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-slate-500">No hay ventas en este periodo.</td></tr>}
          </tbody>
        </table>
      </div>

      {abierta && (
        <Comprobante facturaId={abierta} onCerrar={() => setAbierta(null)}>
          {error && <p className="w-full rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {gestion && factura?.estado === "emitida" && (
            <button type="button" onClick={anular} className="rounded-xl border border-red-300 px-5 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50">Anular venta</button>
          )}
        </Comprobante>
      )}
    </div>
  );
}

const Resumen = ({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4">
    <div className="text-sm text-slate-500">{titulo}</div>
    <div className="mt-1 text-2xl font-bold text-[#030E22]">{valor}</div>
    {nota && <div className="text-xs text-slate-500">{nota}</div>}
  </div>
);
