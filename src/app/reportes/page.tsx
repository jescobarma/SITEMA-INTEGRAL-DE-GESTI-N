"use client";

import { useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero, fmtPesos, fmtFecha, hoyBogota } from "@/lib/supabase";
import { Aviso, Indicador, Vacio, mensajeError } from "@/components/ui";

type Reporte = {
  totales: { ventas: number; subtotal: number; iva: number; impuesto_consumo: number; facturas: number; contado: number; credito: number; costo: number };
  por_dia: { dia: string; total: number; facturas: number }[];
  productos: { producto: string; cantidad: number; total: number; utilidad: number }[];
  vendedores: { vendedor: string; total: number; facturas: number }[];
  cartera: { por_cobrar: number; vencida: number; facturas: number };
  por_pagar: number;
};

const sumarDias = (f: string, n: number) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const PERIODOS = [
  { id: "hoy", texto: "Hoy", desde: () => hoyBogota() },
  { id: "7", texto: "7 días", desde: () => sumarDias(hoyBogota(), -6) },
  { id: "30", texto: "30 días", desde: () => sumarDias(hoyBogota(), -29) },
  { id: "mes", texto: "Este mes", desde: () => hoyBogota().slice(0, 8) + "01" },
] as const;

const compacto = (n: number) => n >= 1e6 ? `$${(n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M` : n >= 1e3 ? `$${Math.round(n / 1e3)} mil` : `$${Math.round(n)}`;

export default function Reportes() {
  const { activa } = useSesion();
  const gestion = !!activa && ["gerente", "administrativo"].includes(activa.rol);
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]["id"]>("30");
  const [r, setR] = useState<Reporte | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!activa || !gestion) return;
    const desde = PERIODOS.find((p) => p.id === periodo)!.desde();
    supabase.rpc("reporte_ventas", { p_empresa: activa.empresa_id, p_desde: desde, p_hasta: hoyBogota() })
      .then(({ data, error }) => { if (error) setError(mensajeError(error, "No se pudo cargar el reporte.")); else { setError(null); setR(data as Reporte); } });
  }, [activa, gestion, periodo]);

  if (activa && !gestion) return <Marco titulo="Reportes"><Vacio>Los reportes son para gerencia y administración.</Vacio></Marco>;

  const t = r?.totales;
  const utilidad = t ? Number(t.subtotal) - Number(t.costo) : 0;
  const margen = t && Number(t.subtotal) > 0 ? (utilidad / Number(t.subtotal)) * 100 : 0;

  // Serie diaria completa (los días sin ventas en cero)
  const desde = PERIODOS.find((p) => p.id === periodo)!.desde();
  const dias: { dia: string; total: number; facturas: number }[] = [];
  for (let d = desde; d <= hoyBogota(); d = sumarDias(d, 1)) {
    const x = r?.por_dia.find((p) => p.dia === d);
    dias.push({ dia: d, total: Number(x?.total ?? 0), facturas: Number(x?.facturas ?? 0) });
  }
  const max = Math.max(1, ...dias.map((d) => d.total));
  const marcas = [0, 0.5, 1].map((f) => f * max);

  return (
    <Marco titulo="Reportes">
      <div className="mb-6 inline-flex rounded-xl border border-slate-300 bg-white p-1 text-sm" role="group" aria-label="Periodo">
        {PERIODOS.map((p) => (
          <button key={p.id} onClick={() => setPeriodo(p.id)} aria-pressed={periodo === p.id}
            className={`rounded-lg px-4 py-1.5 ${periodo === p.id ? "bg-[#030E22] text-white" : "text-slate-600 hover:bg-slate-100"}`}>{p.texto}</button>
        ))}
      </div>
      {error && <div className="mb-4"><Aviso tipo="error">{error}</Aviso></div>}

      {t && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador titulo="Ventas totales" valor={fmtPesos(t.ventas)} nota={`${fmtNumero(t.facturas)} facturas · contado ${fmtPesos(t.contado)}`} />
            <Indicador titulo="Utilidad bruta" valor={fmtPesos(utilidad)} nota={`Margen ${margen.toLocaleString("es-CO", { maximumFractionDigits: 1 })}% sobre ventas antes de impuestos`} tono={utilidad >= 0 ? "bien" : "critica"} />
            <Indicador titulo="Ticket promedio" valor={fmtPesos(Number(t.facturas) ? Number(t.ventas) / Number(t.facturas) : 0)} />
            <Indicador titulo="Impuestos cobrados" valor={fmtPesos(Number(t.iva) + Number(t.impuesto_consumo))} nota={`IVA ${fmtPesos(t.iva)} · consumo ${fmtPesos(t.impuesto_consumo)}`} />
          </div>

          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-semibold text-slate-900">Ventas por día</h2>
              <span className="text-sm text-slate-500">{hover !== null ? `${fmtFecha(dias[hover].dia)}: ${fmtPesos(dias[hover].total)} · ${dias[hover].facturas} facturas` : "Pasa el cursor sobre una barra"}</span>
            </div>
            <div className="relative flex h-56 gap-3">
              <div className="flex w-14 flex-col-reverse justify-between text-right text-[11px] text-slate-400">
                {marcas.map((m) => <span key={m}>{compacto(m)}</span>)}
              </div>
              <div className="relative flex-1">
                {marcas.map((m) => <div key={m} className="absolute inset-x-0 border-t border-slate-100" style={{ bottom: `${(m / max) * 100}%` }} />)}
                <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
                  {dias.map((d, i) => (
                    <div key={d.dia} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)} title={`${fmtFecha(d.dia)}: ${fmtPesos(d.total)}`}>
                      <div className={`w-full rounded-t-[4px] transition ${hover === i ? "bg-[#030E22]" : "bg-[#1E6FE8]"}`}
                        style={{ height: d.total ? `${Math.max(1.5, (d.total / max) * 100)}%` : 0 }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="ml-[68px] mt-1.5 flex justify-between text-[11px] text-slate-400">
              <span>{fmtFecha(dias[0]?.dia)}</span><span>{fmtFecha(dias[dias.length - 1]?.dia)}</span>
            </div>
          </section>

          <div className="mb-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold text-slate-900">Productos más vendidos</h2>
              {r.productos.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Sin ventas en este periodo.</p> : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-slate-500"><tr><th className="pb-2">Producto</th><th className="pb-2 text-right">Unidades</th><th className="pb-2 text-right">Ventas</th><th className="pb-2 text-right">Utilidad</th></tr></thead>
                  <tbody>
                    {r.productos.map((p) => (
                      <tr key={p.producto} className="border-t border-slate-100">
                        <td className="py-2">
                          {p.producto}
                          <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-[#1E6FE8]" style={{ width: `${(Number(p.total) / Number(r.productos[0].total)) * 100}%` }} /></div>
                        </td>
                        <td className="py-2 text-right">{fmtNumero(p.cantidad)}</td>
                        <td className="py-2 text-right font-medium">{fmtPesos(p.total)}</td>
                        <td className={`py-2 text-right ${Number(p.utilidad) < 0 ? "text-red-600" : "text-emerald-700"}`}>{fmtPesos(p.utilidad)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold text-slate-900">Ventas por vendedor</h2>
              {r.vendedores.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Sin ventas en este periodo.</p> : (
                <ul className="space-y-3 text-sm">
                  {r.vendedores.map((v) => (
                    <li key={v.vendedor}>
                      <div className="flex justify-between"><span className="capitalize">{v.vendedor}</span><span className="font-medium">{fmtPesos(v.total)}</span></div>
                      <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-[#030E22]" style={{ width: `${(Number(v.total) / Number(r.vendedores[0].total)) * 100}%` }} /></div>
                      <div className="mt-0.5 text-xs text-slate-400">{v.facturas} facturas</div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Indicador titulo="Cartera por cobrar (hoy)" valor={fmtPesos(r.cartera.por_cobrar)} nota={`${r.cartera.facturas} facturas pendientes`} />
            <Indicador titulo="Cartera vencida" valor={fmtPesos(r.cartera.vencida)} tono={Number(r.cartera.vencida) ? "critica" : "normal"} />
            <Indicador titulo="Por pagar a proveedores" valor={fmtPesos(r.por_pagar)} tono={Number(r.por_pagar) ? "alerta" : "normal"} />
          </div>
        </>
      )}
    </Marco>
  );
}
