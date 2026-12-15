"use client";

import { useEffect, useState } from "react";
import { supabase, fmtPesos } from "@/lib/supabase";
import { Modal, btnSecundario } from "@/components/ui";
import { Comprobante } from "@/components/ventas/Comprobante";

export type Mov = { id: string; tipo: "ingreso" | "egreso"; concepto: string; valor: number; creado_en: string };
export type Seccion = "ventas" | "abonos" | "ingresos" | "gastos" | "todo";
type Venta = { id: string; prefijo: string; numero: number; fecha: string; total: number; estado: string; cliente_id: string };
type Abono = { id: string; fecha: string; valor: number; metodo: string; referencia: string | null; factura_id: string };
type PagoProv = { id: string; fecha: string; valor: number; referencia: string | null };

export const hora = (d: string) => new Date(d).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
const METODO: Record<string, string> = { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta", otro: "Otro" };

/** Detalle de un gasto o ingreso de caja */
export function DetalleMovimiento({ mov, cajero, onCerrar }: { mov: Mov; cajero: string; onCerrar: () => void }) {
  const egreso = mov.tipo === "egreso";
  return (
    <Modal titulo={egreso ? "Detalle del gasto" : "Detalle del ingreso"} ancho="max-w-md" onCerrar={onCerrar}
      pie={<button onClick={onCerrar} className={btnSecundario}>Cerrar</button>}>
      <div className="space-y-4 p-6 text-sm">
        <div className="text-center">
          <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${egreso ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
            {egreso ? "Gasto / salida de caja" : "Ingreso a caja"}
          </span>
          <div className={`mt-3 text-3xl font-bold ${egreso ? "text-red-600" : "text-emerald-700"}`}>{egreso ? "−" : "+"} {fmtPesos(mov.valor)}</div>
        </div>
        <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {[["Concepto", mov.concepto], ["Fecha y hora", hora(mov.creado_en)], ["Registrado por", cajero], ["Código", mov.id.slice(0, 8).toUpperCase()]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-3 py-2.5"><dt className="text-slate-500">{k}</dt><dd className="text-right font-semibold text-slate-900">{v}</dd></div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}

function Bloque({ t, total, children, vacio }: { t: string; total: number; children: React.ReactNode; vacio: boolean }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between"><h3 className="font-semibold text-slate-900">{t}</h3><span className="text-sm font-semibold text-slate-700">{fmtPesos(total)}</span></div>
      {vacio ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-400">Sin registros.</p>
        : <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">{children}</div>}
    </section>
  );
}

/** Lista de lo que compone un total de la caja (ventas, abonos, ingresos o gastos) */
export function DetalleSesion({ sesionId, seccion, cajero, onCerrar }: { sesionId: string; seccion: Seccion; cajero: string; onCerrar: () => void }) {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [movs, setMovs] = useState<Mov[]>([]);
  const [provs, setProvs] = useState<PagoProv[]>([]);
  const [nums, setNums] = useState<Record<string, string>>({});
  const [clientes, setClientes] = useState<Record<string, string>>({});
  const [factura, setFactura] = useState<string | null>(null);
  const [mov, setMov] = useState<Mov | null>(null);

  useEffect(() => {
    (async () => {
      const [v, a, m, p] = await Promise.all([
        supabase.from("facturas").select("id,prefijo,numero,fecha,total,estado,cliente_id").eq("caja_sesion_id", sesionId).order("fecha"),
        supabase.from("pagos_clientes").select("id,fecha,valor,metodo,referencia,factura_id").eq("caja_sesion_id", sesionId).order("fecha"),
        supabase.from("caja_movimientos").select("id,tipo,concepto,valor,creado_en").eq("sesion_id", sesionId).order("creado_en"),
        supabase.from("pagos_proveedores").select("id,fecha,valor,referencia").eq("caja_sesion_id", sesionId).order("fecha"),
      ]);
      const vs = (v.data ?? []) as Venta[]; const as = (a.data ?? []) as Abono[];
      setVentas(vs); setAbonos(as); setMovs((m.data ?? []) as Mov[]); setProvs((p.data ?? []) as PagoProv[]);
      const fids = [...new Set(as.map((x) => x.factura_id))];
      const fs = fids.length ? (await supabase.from("facturas").select("id,prefijo,numero,cliente_id").in("id", fids)).data ?? [] : [];
      setNums(Object.fromEntries(fs.map((f) => [f.id, `${f.prefijo}-${f.numero}`])));
      const cids = [...new Set([...vs.map((x) => x.cliente_id), ...fs.map((f) => f.cliente_id)])];
      if (cids.length) {
        const { data } = await supabase.from("clientes").select("id,razon_social,nombre_comercial").in("id", cids);
        setClientes(Object.fromEntries((data ?? []).map((c) => [c.id, c.nombre_comercial || c.razon_social])));
      }
    })();
  }, [sesionId]);

  const ver = (s: Seccion) => seccion === "todo" || seccion === s;
  const titulo = { ventas: "Ventas de contado", abonos: "Abonos recibidos", ingresos: "Otros ingresos", gastos: "Gastos y salidas", todo: "Detalle de la caja" }[seccion];
  const fila = "flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-slate-50";
  const ingresos = movs.filter((m) => m.tipo === "ingreso"), gastos = movs.filter((m) => m.tipo === "egreso");

  return (
    <>
      <Modal titulo={titulo} onCerrar={onCerrar} ancho="max-w-2xl" pie={<button onClick={onCerrar} className={btnSecundario}>Cerrar</button>}>
        <div className="space-y-6 p-6">
          {ver("ventas") && (
            <Bloque t="Ventas de contado" total={ventas.filter((x) => x.estado === "emitida").reduce((s, x) => s + Number(x.total), 0)} vacio={!ventas.length}>
              {ventas.map((x) => (
                <button key={x.id} onClick={() => setFactura(x.id)} className={fila} title="Ver comprobante">
                  <span><span className="font-mono font-semibold">{x.prefijo}-{x.numero}</span> · {clientes[x.cliente_id]}<span className="block text-xs text-slate-400">{hora(x.fecha)}</span></span>
                  <span className={`font-semibold ${x.estado === "anulada" ? "text-slate-400 line-through" : "text-slate-900"}`}>{fmtPesos(x.total)} ›</span>
                </button>
              ))}
            </Bloque>
          )}
          {ver("abonos") && (
            <Bloque t="Abonos de clientes" total={abonos.reduce((s, x) => s + Number(x.valor), 0)} vacio={!abonos.length}>
              {abonos.map((x) => (
                <div key={x.id} className={fila}>
                  <span>Factura <span className="font-mono font-semibold">{nums[x.factura_id]}</span><span className="block text-xs text-slate-400">{hora(x.fecha)} · {METODO[x.metodo] ?? x.metodo}{x.referencia && ` · ${x.referencia}`}</span></span>
                  <span className="font-semibold text-emerald-700">{fmtPesos(x.valor)}</span>
                </div>
              ))}
            </Bloque>
          )}
          {ver("ingresos") && (
            <Bloque t="Otros ingresos" total={ingresos.reduce((s, x) => s + Number(x.valor), 0)} vacio={!ingresos.length}>
              {ingresos.map((x) => (
                <button key={x.id} onClick={() => setMov(x)} className={fila}><span>{x.concepto}<span className="block text-xs text-slate-400">{hora(x.creado_en)}</span></span><span className="font-semibold text-emerald-700">+ {fmtPesos(x.valor)} ›</span></button>
              ))}
            </Bloque>
          )}
          {ver("gastos") && (
            <Bloque t="Gastos y salidas" total={gastos.reduce((s, x) => s + Number(x.valor), 0) + provs.reduce((s, x) => s + Number(x.valor), 0)} vacio={!gastos.length && !provs.length}>
              {gastos.map((x) => (
                <button key={x.id} onClick={() => setMov(x)} className={fila}><span>{x.concepto}<span className="block text-xs text-slate-400">{hora(x.creado_en)}</span></span><span className="font-semibold text-red-600">− {fmtPesos(x.valor)} ›</span></button>
              ))}
              {provs.map((x) => (
                <div key={x.id} className={fila}><span>Pago a proveedor{x.referencia && ` · ${x.referencia}`}<span className="block text-xs text-slate-400">{hora(x.fecha)}</span></span><span className="font-semibold text-red-600">− {fmtPesos(x.valor)}</span></div>
              ))}
            </Bloque>
          )}
        </div>
      </Modal>
      {mov && <DetalleMovimiento mov={mov} cajero={cajero} onCerrar={() => setMov(null)} />}
      {factura && <Comprobante facturaId={factura} onCerrar={() => setFactura(null)} />}
    </>
  );
}
