"use client";

import { useCallback, useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero, fmtPesos, fmtFecha, hoyBogota } from "@/lib/supabase";
import { Aviso, Indicador, Modal, Pestanas, Vacio, btnPrimario, btnSecundario, campo, etiqueta, mensajeError } from "@/components/ui";

type Prod = { id: string; codigo: string; nombre: string; iva_porcentaje: number; maneja_vencimiento: boolean };
type Prov = { id: string; razon_social: string; plazo_dias: number };
type Linea = { producto_id: string; cantidad: string; costo_unitario: string; iva_pct: string; fecha_vencimiento: string; lote: string };
type Compra = {
  id: string; prefijo: string; numero: number; proveedor_id: string; factura_proveedor: string | null; fecha: string;
  forma_pago: string; fecha_vencimiento: string | null; subtotal: number; iva: number; total: number; saldo: number; estado: string; notas: string | null;
};
type Item = { id: string; descripcion: string; cantidad: number; costo_unitario: number; iva_pct: number; lote: string | null; fecha_vencimiento: string | null; total: number };
type Pago = { id: string; fecha: string; valor: number; metodo: string; referencia: string | null };

const LINEA: Linea = { producto_id: "", cantidad: "", costo_unitario: "", iva_pct: "", fecha_vencimiento: "", lote: "" };
const METODOS = [["transferencia", "Transferencia"], ["efectivo", "Efectivo (sale de mi caja)"], ["tarjeta", "Tarjeta"], ["otro", "Otro"]] as const;

export default function Compras() {
  const { activa } = useSesion();
  const gestion = !!activa && ["gerente", "administrativo"].includes(activa.rol);
  const [pestana, setPestana] = useState<"nueva" | "lista">("nueva");
  const [productos, setProductos] = useState<Prod[]>([]);
  const [proveedores, setProveedores] = useState<Prov[]>([]);
  const [proveedor, setProveedor] = useState("");
  const [factura, setFactura] = useState("");
  const [fecha, setFecha] = useState(hoyBogota());
  const [formaPago, setFormaPago] = useState<"contado" | "credito">("credito");
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([{ ...LINEA }]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [lista, setLista] = useState<Compra[]>([]);
  const [abierta, setAbierta] = useState<Compra | null>(null);
  const [detalle, setDetalle] = useState<{ items: Item[]; pagos: Pago[] }>({ items: [], pagos: [] });
  const [pago, setPago] = useState({ valor: "", metodo: "transferencia", referencia: "" });
  const [errorPago, setErrorPago] = useState<string | null>(null);

  useEffect(() => {
    if (!activa) return;
    const e = activa.empresa_id;
    supabase.from("productos").select("id,codigo,nombre,iva_porcentaje,maneja_vencimiento").eq("empresa_id", e).eq("activo", true).order("nombre").limit(2000)
      .then(({ data }) => setProductos((data ?? []) as Prod[]));
    supabase.from("proveedores").select("id,razon_social,plazo_dias").eq("empresa_id", e).eq("activo", true).order("razon_social")
      .then(({ data }) => setProveedores((data ?? []) as Prov[]));
  }, [activa]);

  const cargarLista = useCallback(async () => {
    if (!activa) return;
    const { data } = await supabase.from("compras").select("id,prefijo,numero,proveedor_id,factura_proveedor,fecha,forma_pago,fecha_vencimiento,subtotal,iva,total,saldo,estado,notas")
      .eq("empresa_id", activa.empresa_id).order("fecha", { ascending: false }).order("numero", { ascending: false }).limit(300);
    setLista((data ?? []) as Compra[]);
  }, [activa]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargarLista(); }, [cargarLista]);

  const prod = (id: string) => productos.find((p) => p.id === id);
  const calc = (l: Linea) => {
    const sub = Math.round((Number(l.cantidad) || 0) * (Number(l.costo_unitario) || 0) * 100) / 100;
    const ivap = l.iva_pct === "" ? Number(prod(l.producto_id)?.iva_porcentaje ?? 0) : Number(l.iva_pct);
    const iva = Math.round(sub * ivap) / 100;
    return { sub, iva, total: sub + iva };
  };
  const tot = lineas.reduce((t, l) => { const c = calc(l); return { sub: t.sub + c.sub, iva: t.iva + c.iva, total: t.total + c.total }; }, { sub: 0, iva: 0, total: 0 });
  const cambiar = (i: number, k: keyof Linea, v: string) => setLineas(lineas.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!activa) return;
    const validas = lineas.filter((l) => l.producto_id && Number(l.cantidad) > 0);
    if (!proveedor) { setError("Elige el proveedor."); return; }
    if (validas.length === 0) { setError("Agrega al menos un producto con cantidad."); return; }
    const sinFecha = validas.find((l) => prod(l.producto_id)?.maneja_vencimiento && !l.fecha_vencimiento);
    if (sinFecha) { setError(`Falta la fecha de vencimiento de ${prod(sinFecha.producto_id)?.nombre}.`); return; }
    setGuardando(true); setError(null);
    const { data, error } = await supabase.rpc("registrar_compra", {
      p_empresa: activa.empresa_id, p_proveedor: proveedor, p_bodega: null, p_factura_proveedor: factura || null,
      p_forma_pago: formaPago, p_fecha: fecha, p_notas: notas || null,
      p_items: validas.map((l) => ({
        producto_id: l.producto_id, cantidad: Number(l.cantidad), costo_unitario: Number(l.costo_unitario) || 0,
        ...(l.iva_pct !== "" ? { iva_pct: Number(l.iva_pct) } : {}),
        ...(l.fecha_vencimiento ? { fecha_vencimiento: l.fecha_vencimiento } : {}), ...(l.lote ? { lote: l.lote } : {}),
      })),
    });
    setGuardando(false);
    if (error || !data) { setError(mensajeError(error, "No se pudo registrar la compra.")); return; }
    const r = data as { prefijo: string; numero: number; total: number };
    setAviso(`Compra ${r.prefijo}-${r.numero} registrada por ${fmtPesos(r.total)}. El inventario ya entró a la bodega.`);
    setLineas([{ ...LINEA }]); setFactura(""); setNotas("");
    cargarLista();
    window.setTimeout(() => setAviso(null), 6000);
  }

  async function abrir(c: Compra) {
    setAbierta(c); setErrorPago(null); setPago({ valor: "", metodo: "transferencia", referencia: "" });
    const [it, pg] = await Promise.all([
      supabase.from("compra_items").select("id,descripcion,cantidad,costo_unitario,iva_pct,lote,fecha_vencimiento,total").eq("compra_id", c.id),
      supabase.from("pagos_proveedores").select("id,fecha,valor,metodo,referencia").eq("compra_id", c.id).order("fecha"),
    ]);
    setDetalle({ items: (it.data ?? []) as Item[], pagos: (pg.data ?? []) as Pago[] });
  }

  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    if (!abierta) return;
    const { error } = await supabase.rpc("registrar_pago_proveedor", {
      p_compra: abierta.id, p_valor: Number(pago.valor), p_metodo: pago.metodo, p_referencia: pago.referencia || null,
    });
    if (error) { setErrorPago(mensajeError(error, "No se pudo registrar el pago.")); return; }
    await cargarLista();
    const { data } = await supabase.from("compras").select("id,prefijo,numero,proveedor_id,factura_proveedor,fecha,forma_pago,fecha_vencimiento,subtotal,iva,total,saldo,estado,notas").eq("id", abierta.id).single();
    if (data) abrir(data as Compra);
  }

  const nombreProv = (id: string) => proveedores.find((p) => p.id === id)?.razon_social ?? "";
  const porPagar = lista.filter((c) => c.estado === "registrada").reduce((s, c) => s + Number(c.saldo), 0);
  const vencido = lista.filter((c) => c.estado === "registrada" && Number(c.saldo) > 0 && c.fecha_vencimiento && c.fecha_vencimiento < hoyBogota()).reduce((s, c) => s + Number(c.saldo), 0);

  if (activa && !gestion) {
    return <Marco titulo="Compras"><Vacio>Las compras las registra gerencia o administración.</Vacio></Marco>;
  }

  return (
    <Marco titulo="Compras">
      <Pestanas valor={pestana} onCambio={setPestana} opciones={[["nueva", "Nueva compra"], ["lista", "Compras y cuentas por pagar"]] as const} />
      {aviso && <div className="mb-4"><Aviso tipo="ok">{aviso}</Aviso></div>}

      {pestana === "nueva" && (
        <form onSubmit={guardar} className="space-y-5">
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <label className={`${etiqueta} sm:col-span-2`}>Proveedor *
              <select required className={campo} value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
                <option value="">Elige el proveedor…</option>
                {proveedores.map((p) => <option key={p.id} value={p.id}>{p.razon_social}</option>)}
              </select>
              {proveedores.length === 0 && <span className="mt-1 block text-xs text-amber-600">Primero crea el proveedor en el módulo Proveedores.</span>}
            </label>
            <label className={etiqueta}>N.º factura del proveedor<input className={campo} value={factura} onChange={(e) => setFactura(e.target.value)} placeholder="FE-12345" /></label>
            <label className={etiqueta}>Fecha<input type="date" className={campo} value={fecha} max={hoyBogota()} onChange={(e) => setFecha(e.target.value)} /></label>
            <div className={etiqueta}>Forma de pago
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-slate-300 p-1 text-sm">
                {(["credito", "contado"] as const).map((f) => (
                  <button key={f} type="button" onClick={() => setFormaPago(f)} className={`rounded-lg py-1.5 font-medium ${formaPago === f ? "bg-[#030E22] text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                    {f === "credito" ? "Crédito" : "Contado"}
                  </button>
                ))}
              </div>
            </div>
            <label className={`${etiqueta} sm:col-span-2 lg:col-span-3`}>Notas<input className={campo} value={notas} onChange={(e) => setNotas(e.target.value)} /></label>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[880px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-600"><tr>
                <th className="p-3">Producto</th><th className="w-24 p-3">Cantidad</th><th className="w-32 p-3">Costo unitario</th><th className="w-20 p-3">IVA %</th>
                <th className="w-40 p-3">Vence</th><th className="w-32 p-3">Lote</th><th className="w-32 p-3 text-right">Total</th><th className="w-10" />
              </tr></thead>
              <tbody>
                {lineas.map((l, i) => {
                  const p = prod(l.producto_id);
                  const fila = "w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-[#1E6FE8] disabled:bg-slate-100";
                  return (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="p-2">
                        <select className={fila} value={l.producto_id} onChange={(e) => cambiar(i, "producto_id", e.target.value)} aria-label="Producto">
                          <option value="">Elige un producto…</option>
                          {productos.map((x) => <option key={x.id} value={x.id}>{x.codigo} · {x.nombre}</option>)}
                        </select>
                      </td>
                      <td className="p-2"><input type="number" min="0" className={fila} value={l.cantidad} onChange={(e) => cambiar(i, "cantidad", e.target.value)} aria-label="Cantidad" /></td>
                      <td className="p-2"><input type="number" min="0" className={fila} value={l.costo_unitario} onChange={(e) => cambiar(i, "costo_unitario", e.target.value)} aria-label="Costo unitario" /></td>
                      <td className="p-2"><input type="number" min="0" className={fila} value={l.iva_pct} placeholder={p ? String(Number(p.iva_porcentaje)) : ""} onChange={(e) => cambiar(i, "iva_pct", e.target.value)} aria-label="IVA" /></td>
                      <td className="p-2"><input type="date" disabled={!!p && !p.maneja_vencimiento} min={hoyBogota()} className={fila} value={l.fecha_vencimiento} onChange={(e) => cambiar(i, "fecha_vencimiento", e.target.value)} aria-label="Fecha de vencimiento" /></td>
                      <td className="p-2"><input className={fila} value={l.lote} placeholder="Automático" onChange={(e) => cambiar(i, "lote", e.target.value)} aria-label="Lote" /></td>
                      <td className="p-3 text-right font-semibold">{fmtPesos(calc(l).total)}</td>
                      <td className="p-2 text-center">
                        {lineas.length > 1 && <button type="button" onClick={() => setLineas(lineas.filter((_, j) => j !== i))} className="text-lg text-slate-400 hover:text-red-500" aria-label="Quitar">×</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="flex flex-col gap-4 border-t border-slate-200 p-4 sm:flex-row sm:items-end sm:justify-between">
              <button type="button" onClick={() => setLineas([...lineas, { ...LINEA }])} className={btnSecundario}>+ Agregar producto</button>
              <div className="w-full max-w-xs space-y-1 text-sm">
                <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{fmtPesos(tot.sub)}</span></div>
                <div className="flex justify-between text-slate-600"><span>IVA</span><span>{fmtPesos(tot.iva)}</span></div>
                <div className="flex justify-between text-xl font-bold text-[#030E22]"><span>Total</span><span>{fmtPesos(tot.total)}</span></div>
              </div>
            </div>
          </div>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="flex justify-end">
            <button disabled={guardando} className="rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-8 py-3 font-bold text-white shadow-lg shadow-emerald-600/20 hover:brightness-110 disabled:opacity-50">
              {guardando ? "Registrando…" : "Registrar compra y entrada a bodega"}
            </button>
          </div>
        </form>
      )}

      {pestana === "lista" && (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <Indicador titulo="Por pagar a proveedores" valor={fmtPesos(porPagar)} tono={porPagar ? "alerta" : "normal"} />
            <Indicador titulo="Vencido" valor={fmtPesos(vencido)} tono={vencido ? "critica" : "normal"} />
            <Indicador titulo="Compras registradas" valor={fmtNumero(lista.length)} nota="Últimas 300" />
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600"><tr>
                <th className="p-3">Compra</th><th className="p-3">Fecha</th><th className="p-3">Proveedor</th><th className="p-3">Factura prov.</th>
                <th className="p-3 text-right">Total</th><th className="p-3 text-right">Saldo</th><th className="p-3">Vence</th>
              </tr></thead>
              <tbody>
                {lista.map((c) => {
                  const venc = Number(c.saldo) > 0 && c.fecha_vencimiento && c.fecha_vencimiento < hoyBogota();
                  return (
                    <tr key={c.id} onClick={() => abrir(c)} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-mono font-semibold">{c.prefijo}-{c.numero}</td>
                      <td className="p-3">{fmtFecha(c.fecha)}</td>
                      <td className="p-3">{nombreProv(c.proveedor_id)}</td>
                      <td className="p-3 text-slate-500">{c.factura_proveedor ?? "—"}</td>
                      <td className="p-3 text-right font-medium">{fmtPesos(c.total)}</td>
                      <td className={`p-3 text-right font-semibold ${Number(c.saldo) > 0 ? (venc ? "text-red-600" : "text-amber-600") : "text-emerald-700"}`}>{Number(c.saldo) > 0 ? fmtPesos(c.saldo) : "Pagada"}</td>
                      <td className={`p-3 ${venc ? "font-medium text-red-600" : ""}`}>{c.fecha_vencimiento ? fmtFecha(c.fecha_vencimiento) : "—"}</td>
                    </tr>
                  );
                })}
                {lista.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-slate-500">Aún no hay compras registradas.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {abierta && (
        <Modal titulo={`Compra ${abierta.prefijo}-${abierta.numero}`} onCerrar={() => setAbierta(null)} pie={<button onClick={() => setAbierta(null)} className={btnSecundario}>Cerrar</button>}>
          <div className="space-y-5 p-6 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
              <div><div className="text-xs text-slate-500">Proveedor</div><div className="font-semibold">{nombreProv(abierta.proveedor_id)}</div></div>
              <div><div className="text-xs text-slate-500">Fecha</div><div className="font-semibold">{fmtFecha(abierta.fecha)}</div></div>
              <div><div className="text-xs text-slate-500">Total</div><div className="font-semibold">{fmtPesos(abierta.total)}</div></div>
              <div><div className="text-xs text-slate-500">Saldo</div><div className="font-semibold text-amber-600">{fmtPesos(abierta.saldo)}</div></div>
            </div>
            <table className="w-full text-xs">
              <thead className="border-b border-slate-200 text-left text-slate-500"><tr><th className="py-1.5">Producto</th><th className="py-1.5 text-right">Cant.</th><th className="py-1.5 text-right">Costo</th><th className="py-1.5">Lote / vence</th><th className="py-1.5 text-right">Total</th></tr></thead>
              <tbody>{detalle.items.map((i) => (
                <tr key={i.id} className="border-b border-slate-100">
                  <td className="py-1.5">{i.descripcion}</td><td className="py-1.5 text-right">{fmtNumero(i.cantidad)}</td><td className="py-1.5 text-right">{fmtPesos(i.costo_unitario)}</td>
                  <td className="py-1.5">{i.lote ?? "—"}{i.fecha_vencimiento && ` · ${fmtFecha(i.fecha_vencimiento)}`}</td><td className="py-1.5 text-right font-medium">{fmtPesos(i.total)}</td>
                </tr>
              ))}</tbody>
            </table>
            {detalle.pagos.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold text-slate-900">Pagos realizados</h3>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {detalle.pagos.map((p) => (
                    <li key={p.id} className="flex justify-between px-3 py-2 text-xs"><span>{fmtFecha(p.fecha.slice(0, 10))} · {p.metodo}{p.referencia && ` · ${p.referencia}`}</span><span className="font-semibold">{fmtPesos(p.valor)}</span></li>
                  ))}
                </ul>
              </div>
            )}
            {Number(abierta.saldo) > 0 && abierta.estado === "registrada" && (
              <form onSubmit={pagar} className="rounded-xl border border-[#1E6FE8]/20 bg-[#1E6FE8]/[0.04] p-4">
                <h3 className="font-semibold text-slate-900">Registrar pago al proveedor</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <label className={etiqueta}>Valor *<input required type="number" min="1" max={abierta.saldo} className={campo} value={pago.valor} onChange={(e) => setPago({ ...pago, valor: e.target.value })} /></label>
                  <label className={etiqueta}>Método
                    <select className={campo} value={pago.metodo} onChange={(e) => setPago({ ...pago, metodo: e.target.value })}>
                      {METODOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                  </label>
                  <label className={etiqueta}>Referencia<input className={campo} value={pago.referencia} onChange={(e) => setPago({ ...pago, referencia: e.target.value })} /></label>
                </div>
                {errorPago && <div className="mt-3"><Aviso tipo="error">{errorPago}</Aviso></div>}
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setPago({ ...pago, valor: String(abierta.saldo) })} className={btnSecundario}>Pagar todo</button>
                  <button className={btnPrimario}>Registrar pago</button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}
    </Marco>
  );
}
