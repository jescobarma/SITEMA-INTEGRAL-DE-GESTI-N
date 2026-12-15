"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtPesos, fmtFecha, hoyBogota } from "@/lib/supabase";
import { Aviso, Buscador, EnviarComprobante, Indicador, Modal, Vacio, btnPrimario, btnSecundario, campo, etiqueta, mensajeError } from "@/components/ui";

type Fac = { id: string; prefijo: string; numero: number; fecha: string; cliente_id: string; total: number; saldo: number; fecha_vencimiento: string | null };
type Pago = { id: string; fecha: string; valor: number; metodo: string; referencia: string | null };
const METODOS = [["efectivo", "Efectivo"], ["transferencia", "Transferencia"], ["tarjeta", "Tarjeta"], ["otro", "Otro"]] as const;

const diasVencida = (f: string | null) => {
  if (!f) return 0;
  const d = Math.round((new Date(hoyBogota() + "T12:00:00").getTime() - new Date(f + "T12:00:00").getTime()) / 86400000);
  return d > 0 ? d : 0;
};

export default function Cartera() {
  const { activa } = useSesion();
  const [facturas, setFacturas] = useState<Fac[]>([]);
  const [clientes, setClientes] = useState<Record<string, { nombre: string; telefono: string | null; email: string | null }>>({});
  const [recibo, setRecibo] = useState<{ factura: Fac; pago: Pago; saldo: number } | null>(null);
  const [buscar, setBuscar] = useState("");
  const [soloVencidas, setSoloVencidas] = useState(false);
  const [abierta, setAbierta] = useState<Fac | null>(null);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [pago, setPago] = useState({ valor: "", metodo: "efectivo", referencia: "" });
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (!activa) return;
    const { data } = await supabase.from("facturas").select("id,prefijo,numero,fecha,cliente_id,total,saldo,fecha_vencimiento")
      .eq("empresa_id", activa.empresa_id).eq("estado", "emitida").gt("saldo", 0).order("fecha_vencimiento").limit(2000);
    const fs = (data ?? []) as Fac[];
    setFacturas(fs);
    const ids = [...new Set(fs.map((f) => f.cliente_id))];
    if (ids.length) {
      const { data: cl } = await supabase.from("clientes").select("id,razon_social,nombre_comercial,telefono,email_facturacion").in("id", ids);
      setClientes(Object.fromEntries((cl ?? []).map((c) => [c.id, { nombre: c.nombre_comercial || c.razon_social, telefono: c.telefono, email: c.email_facturacion }])));
    }
  }, [activa]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);

  const visibles = useMemo(() => {
    const t = buscar.trim().toLowerCase();
    return facturas.filter((f) => (!soloVencidas || diasVencida(f.fecha_vencimiento) > 0)
      && (!t || (clientes[f.cliente_id]?.nombre ?? "").toLowerCase().includes(t) || String(f.numero) === t.replace(/\D/g, "")));
  }, [facturas, clientes, buscar, soloVencidas]);

  const total = facturas.reduce((s, f) => s + Number(f.saldo), 0);
  const rango = (a: number, b: number) => facturas.filter((f) => { const d = diasVencida(f.fecha_vencimiento); return d >= a && d <= b; }).reduce((s, f) => s + Number(f.saldo), 0);
  const alDia = rango(0, 0), r30 = rango(1, 30), r60 = rango(31, 60), r90 = rango(61, 100000);

  async function abrir(f: Fac) {
    setAbierta(f); setError(null); setPago({ valor: "", metodo: "efectivo", referencia: "" });
    const { data } = await supabase.from("pagos_clientes").select("id,fecha,valor,metodo,referencia").eq("factura_id", f.id).order("fecha");
    setPagos((data ?? []) as Pago[]);
  }

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (!abierta) return;
    setGuardando(true); setError(null);
    const { data: idPago, error } = await supabase.rpc("registrar_pago_cliente", {
      p_factura: abierta.id, p_valor: Number(pago.valor), p_metodo: pago.metodo, p_referencia: pago.referencia || null, p_notas: null,
    });
    setGuardando(false);
    if (error) { setError(mensajeError(error, "No se pudo registrar el abono.")); return; }
    setAviso(`Abono de ${fmtPesos(pago.valor)} registrado a la factura ${abierta.prefijo}-${abierta.numero}.`);
    setRecibo({ factura: abierta, saldo: Number(abierta.saldo) - Number(pago.valor),
      pago: { id: String(idPago), fecha: new Date().toISOString(), valor: Number(pago.valor), metodo: pago.metodo, referencia: pago.referencia || null } });
    setAbierta(null); cargar();
    window.setTimeout(() => setAviso(null), 5000);
  }

  return (
    <Marco titulo="Cartera">
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Indicador titulo="Total por cobrar" valor={fmtPesos(total)} nota={`${facturas.length} facturas`} />
        <Indicador titulo="Al día" valor={fmtPesos(alDia)} tono="bien" />
        <Indicador titulo="Vencida 1 a 30 días" valor={fmtPesos(r30)} tono={r30 ? "alerta" : "normal"} />
        <Indicador titulo="Vencida 31 a 60 días" valor={fmtPesos(r60)} tono={r60 ? "critica" : "normal"} />
        <Indicador titulo="Más de 60 días" valor={fmtPesos(r90)} tono={r90 ? "critica" : "normal"} />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Buscador placeholder="Buscar por cliente o número de factura" valor={buscar} onCambio={setBuscar} className="sm:max-w-lg" />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4" checked={soloVencidas} onChange={(e) => setSoloVencidas(e.target.checked)} /> Solo vencidas
        </label>
      </div>
      {aviso && <div className="mb-4"><Aviso tipo="ok">{aviso}</Aviso></div>}

      {visibles.length === 0 ? <Vacio>{facturas.length ? "No hay facturas con ese filtro." : "No hay cuentas por cobrar. Las ventas a crédito aparecen aquí."}</Vacio> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600"><tr>
              <th className="p-3">Factura</th><th className="p-3">Cliente</th><th className="p-3">Fecha</th><th className="p-3">Vence</th>
              <th className="p-3">Estado</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Saldo</th><th className="p-3" />
            </tr></thead>
            <tbody>
              {visibles.map((f) => {
                const d = diasVencida(f.fecha_vencimiento);
                return (
                  <tr key={f.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="p-3 font-mono font-semibold">{f.prefijo}-{f.numero}</td>
                    <td className="p-3">{clientes[f.cliente_id]?.nombre}<span className="block text-xs text-slate-400">{clientes[f.cliente_id]?.telefono}</span></td>
                    <td className="p-3">{fmtFecha(f.fecha.slice(0, 10))}</td>
                    <td className="p-3">{fmtFecha(f.fecha_vencimiento)}</td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${d === 0 ? "bg-emerald-100 text-emerald-700" : d <= 30 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>
                        {d === 0 ? "Al día" : `Vencida ${d} d`}
                      </span>
                    </td>
                    <td className="p-3 text-right">{fmtPesos(f.total)}</td>
                    <td className="p-3 text-right font-bold text-slate-900">{fmtPesos(f.saldo)}</td>
                    <td className="p-3 text-right"><button onClick={() => abrir(f)} className="rounded-lg bg-[#030E22] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E6FE8]">Registrar abono</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {abierta && (
        <Modal titulo={`Abono a ${abierta.prefijo}-${abierta.numero}`} ancho="max-w-lg" onCerrar={() => setAbierta(null)} onSubmit={registrar}
          pie={<>
            <button type="button" onClick={() => setAbierta(null)} className={btnSecundario}>Cancelar</button>
            <button disabled={guardando} className={btnPrimario}>{guardando ? "Guardando…" : "Registrar abono"}</button>
          </>}>
          <div className="space-y-4 p-6 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
              <div><div className="text-xs text-slate-500">Cliente</div><div className="font-semibold">{clientes[abierta.cliente_id]?.nombre}</div></div>
              <div className="text-right"><div className="text-xs text-slate-500">Saldo pendiente</div><div className="text-xl font-bold text-[#030E22]">{fmtPesos(abierta.saldo)}</div></div>
            </div>
            {pagos.length > 0 && (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {pagos.map((p) => <li key={p.id} onClick={() => setRecibo({ factura: abierta, pago: p, saldo: Number(abierta.saldo) })} title="Ver y enviar el recibo" className="flex cursor-pointer justify-between px-3 py-2 text-xs hover:bg-slate-50"><span>{fmtFecha(p.fecha.slice(0, 10))} · {p.metodo}{p.referencia && ` · ${p.referencia}`}</span><span className="font-semibold">{fmtPesos(p.valor)}</span></li>)}
              </ul>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={etiqueta}>Valor del abono *
                <input required type="number" min="1" max={abierta.saldo} className={campo} value={pago.valor} onChange={(e) => setPago({ ...pago, valor: e.target.value })} />
                <button type="button" onClick={() => setPago({ ...pago, valor: String(abierta.saldo) })} className="mt-1 text-xs text-[#1E6FE8] hover:underline">Pagar el saldo completo</button>
              </label>
              <label className={etiqueta}>Método
                <select className={campo} value={pago.metodo} onChange={(e) => setPago({ ...pago, metodo: e.target.value })}>
                  {METODOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </label>
              <label className={`${etiqueta} sm:col-span-2`}>Referencia (n.º de transferencia, recibo…)<input className={campo} value={pago.referencia} onChange={(e) => setPago({ ...pago, referencia: e.target.value })} /></label>
            </div>
            <p className="text-xs text-slate-500">Si tienes la caja abierta, los abonos en efectivo se suman a tu caja.</p>
            {error && <Aviso tipo="error">{error}</Aviso>}
          </div>
        </Modal>
      )}
      {recibo && (() => {
        const c = clientes[recibo.factura.cliente_id];
        const metodo = METODOS.find(([v]) => v === recibo.pago.metodo)?.[1] ?? recibo.pago.metodo;
        const empresa = activa?.empresas?.nombre_comercial ?? activa?.empresas?.razon_social ?? "";
        const fecha = new Date(recibo.pago.fecha).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
        const texto = [`*${empresa}*`, "Recibo de pago", `Fecha: ${fecha}`, `Cliente: ${c?.nombre ?? ""}`,
          `Factura: ${recibo.factura.prefijo}-${recibo.factura.numero}`, `*Valor recibido: ${fmtPesos(recibo.pago.valor)}*`,
          `Método: ${metodo}${recibo.pago.referencia ? ` (ref. ${recibo.pago.referencia})` : ""}`,
          recibo.saldo > 0 ? `Saldo pendiente: ${fmtPesos(recibo.saldo)}` : "Factura pagada en su totalidad.", "", "Gracias por su pago."].join("\n");
        return (
          <Modal titulo="Recibo de pago" ancho="max-w-md" onCerrar={() => setRecibo(null)}
            pie={<>
              <EnviarComprobante telefono={c?.telefono} email={c?.email} asunto={`Recibo de pago factura ${recibo.factura.prefijo}-${recibo.factura.numero} · ${empresa}`} texto={texto} />
              <button type="button" onClick={() => window.print()} className={btnPrimario}>Imprimir</button>
            </>}>
            <div className="zona-impresion space-y-3 bg-white p-6 text-sm">
              <div className="text-center">
                <div className="text-base font-bold text-slate-900">{empresa}</div>
                <div className="text-xs uppercase tracking-wider text-slate-500">Recibo de pago</div>
                <div className="mt-3 text-3xl font-bold text-emerald-700">{fmtPesos(recibo.pago.valor)}</div>
                <div className="text-xs text-slate-500">{fecha}</div>
              </div>
              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {[["Cliente", c?.nombre ?? ""], ["Factura", `${recibo.factura.prefijo}-${recibo.factura.numero}`], ["Método", metodo],
                  ...(recibo.pago.referencia ? [["Referencia", recibo.pago.referencia]] : []),
                  [recibo.saldo > 0 ? "Saldo pendiente" : "Estado", recibo.saldo > 0 ? fmtPesos(recibo.saldo) : "Pagada"]].map(([k, v]) => (
                  <div key={k} className="flex justify-between px-3 py-2"><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>
                ))}
              </dl>
              <p className="pt-2 text-center text-[11px] text-slate-400">Desarrollado por DHSoftwareData</p>
            </div>
          </Modal>
        );
      })()}
    </Marco>
  );
}
