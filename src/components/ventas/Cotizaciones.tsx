"use client";

import { useCallback, useEffect, useState } from "react";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero, fmtPesos, fmtFecha, hoyBogota } from "@/lib/supabase";
import { Aviso, Buscador, EnviarComprobante, btnPrimario, mensajeError } from "@/components/ui";

export type Cotizacion = {
  id: string; empresa_id: string; prefijo: string; numero: number; fecha: string; valida_hasta: string; cliente_id: string;
  vendedor_id: string | null; subtotal: number; descuento: number; iva: number; impuesto_consumo: number; total: number;
  estado: "pendiente" | "aprobada" | "rechazada" | "convertida"; notas: string | null; factura_id: string | null;
};
type Item = { id: string; producto_id: string; descripcion: string; cantidad: number; precio_unitario: number; descuento_pct: number; iva_pct: number; impuesto_consumo: number; total: number };
type Cliente = { id: string; razon_social: string; tipo_documento: string; numero_documento: string; cupo_credito: number; plazo_dias: number; telefono: string | null; email_facturacion: string | null };
type Empresa = { razon_social: string; nombre_comercial: string | null; nit: string; digito_verificacion: number | null; direccion: string | null; telefono: string | null; ciudad: string | null };

/** Lo que se le pasa a Nueva venta para montar la venta desde una cotización aprobada */
export type CargaCotizacion = {
  id: string; etiqueta: string;
  cliente: { id: string; razon_social: string; tipo_documento: string; numero_documento: string; cupo_credito: number; plazo_dias: number } | null;
  items: { producto_id: string; cantidad: number; precio: number; descuento: number }[];
};

const COLS = "id,empresa_id,prefijo,numero,fecha,valida_hasta,cliente_id,vendedor_id,subtotal,descuento,iva,impuesto_consumo,total,estado,notas,factura_id";
const CONSUMIDOR_FINAL = "222222222222";

export const estadoCotizacion = (c: Pick<Cotizacion, "estado" | "valida_hasta">) =>
  c.estado === "pendiente" && c.valida_hasta < hoyBogota() ? "vencida" : c.estado;
const ESTILO: Record<string, [string, string]> = {
  pendiente: ["Pendiente", "bg-amber-100 text-amber-700"], aprobada: ["Aprobada", "bg-emerald-100 text-emerald-700"],
  rechazada: ["Rechazada", "bg-red-100 text-red-700"], convertida: ["Convertida en venta", "bg-[#1E6FE8]/10 text-[#1E6FE8]"],
  vencida: ["Vencida", "bg-slate-200 text-slate-600"],
};
export const Estado = ({ e }: { e: string }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ESTILO[e][1]}`}>{ESTILO[e][0]}</span>;

/** Documento de cotización: ver, imprimir, enviar, aprobar/rechazar y convertir en venta */
export function DocumentoCotizacion({ cotizacionId, onCerrar, onCambio, onConvertir, titulo }: {
  cotizacionId: string; onCerrar: () => void; onCambio?: () => void; onConvertir?: (c: CargaCotizacion) => void; titulo?: string;
}) {
  const [c, setC] = useState<Cotizacion | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [vendedor, setVendedor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabase.from("cotizaciones").select(COLS).eq("id", cotizacionId).single();
      if (!vivo || !data) return;
      const cx = data as Cotizacion;
      const [it, em, cl, ve] = await Promise.all([
        supabase.from("cotizacion_items").select("id,producto_id,descripcion,cantidad,precio_unitario,descuento_pct,iva_pct,impuesto_consumo,total").eq("cotizacion_id", cx.id).order("id"),
        supabase.from("empresas").select("razon_social,nombre_comercial,nit,digito_verificacion,direccion,telefono,ciudad").eq("id", cx.empresa_id).single(),
        supabase.from("clientes").select("id,razon_social,tipo_documento,numero_documento,cupo_credito,plazo_dias,telefono,email_facturacion").eq("id", cx.cliente_id).single(),
        cx.vendedor_id ? supabase.from("miembros").select("nombre").eq("id", cx.vendedor_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (!vivo) return;
      setC(cx); setItems((it.data ?? []) as Item[]); setEmpresa(em.data as Empresa | null); setCliente(cl.data as Cliente | null);
      setVendedor((ve.data as { nombre: string } | null)?.nombre ?? "");
    })();
    return () => { vivo = false; };
  }, [cotizacionId, version]);

  async function cambiar(estado: "aprobada" | "rechazada" | "pendiente") {
    setError(null);
    const { error } = await supabase.rpc("cambiar_estado_cotizacion", { p_cotizacion: cotizacionId, p_estado: estado });
    if (error) { setError(mensajeError(error, "No se pudo cambiar el estado.")); return; }
    setVersion((v) => v + 1); onCambio?.();
  }

  function convertir() {
    if (!c || !onConvertir) return;
    onConvertir({
      id: c.id, etiqueta: `${c.prefijo}-${c.numero}`,
      cliente: cliente && cliente.numero_documento !== CONSUMIDOR_FINAL ? cliente : null,
      items: items.map((i) => ({ producto_id: i.producto_id, cantidad: Number(i.cantidad), precio: Number(i.precio_unitario), descuento: Number(i.descuento_pct) })),
    });
  }

  const nombreEmpresa = empresa?.nombre_comercial ?? empresa?.razon_social ?? "";
  const estado = c ? estadoCotizacion(c) : "pendiente";
  const texto = !c ? "" : [
    `*${nombreEmpresa}*`, `Cotización *${c.prefijo}-${c.numero}*`, `Fecha: ${fmtFecha(c.fecha.slice(0, 10))} · Válida hasta: ${fmtFecha(c.valida_hasta)}`,
    `Cliente: ${cliente?.razon_social ?? ""}`, "",
    ...items.map((i) => `${fmtNumero(i.cantidad)} x ${i.descripcion} a ${fmtPesos(i.precio_unitario)}${Number(i.descuento_pct) ? ` (-${fmtNumero(i.descuento_pct)}%)` : ""}: ${fmtPesos(i.total)}`),
    "", `Subtotal: ${fmtPesos(c.subtotal)}`, `IVA: ${fmtPesos(c.iva)}`,
    ...(Number(c.impuesto_consumo) > 0 ? [`Imp. al consumo: ${fmtPesos(c.impuesto_consumo)}`] : []),
    `*Total: ${fmtPesos(c.total)}*`, "", "Quedamos atentos a su aprobación.",
  ].join("\n");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#030E22]/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={onCerrar}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="no-imprimir flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{titulo ?? "Cotización"}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-lg px-2 text-2xl leading-none text-slate-400 hover:text-slate-700">×</button>
        </div>
        <div className="overflow-y-auto">
          {!c ? <div className="flex h-60 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#1E6FE8]" /></div> : (
            <div className="zona-impresion bg-white p-6 text-sm text-slate-800">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-base font-bold text-slate-900">{nombreEmpresa}</div>
                  <div className="text-xs text-slate-500">NIT {empresa?.nit}{empresa?.digito_verificacion != null && `-${empresa.digito_verificacion}`}</div>
                  {(empresa?.direccion || empresa?.ciudad) && <div className="text-xs text-slate-500">{[empresa?.direccion, empresa?.ciudad].filter(Boolean).join(", ")}</div>}
                  {empresa?.telefono && <div className="text-xs text-slate-500">Tel. {empresa.telefono}</div>}
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wider text-slate-500">Cotización</div>
                  <div className="font-mono text-xl font-bold text-[#D9A42B]">{c.prefijo}-{c.numero}</div>
                  <div className="text-xs text-slate-500">{fmtFecha(c.fecha.slice(0, 10))}</div>
                  <div className="no-imprimir mt-1"><Estado e={estado} /></div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                <div><div className="text-slate-500">Cliente</div><div className="font-semibold text-slate-900">{cliente?.razon_social}</div><div className="text-slate-500">{cliente?.tipo_documento} {cliente?.numero_documento}</div></div>
                <div className="text-right"><div className="text-slate-500">Válida hasta</div><div className="font-semibold text-slate-900">{fmtFecha(c.valida_hasta)}</div>{vendedor && <div className="text-slate-500">Asesor: {vendedor}</div>}</div>
              </div>
              <table className="mt-4 w-full text-xs">
                <thead className="border-b border-slate-300 text-left text-slate-500"><tr><th className="py-1.5">Producto</th><th className="py-1.5 text-right">Cant.</th><th className="py-1.5 text-right">Precio</th><th className="py-1.5 text-right">Total</th></tr></thead>
                <tbody>{items.map((i) => (
                  <tr key={i.id} className="border-b border-slate-100 align-top">
                    <td className="py-1.5 pr-2">{i.descripcion}<span className="block text-[11px] text-slate-400">IVA {fmtNumero(i.iva_pct)}%{Number(i.descuento_pct) > 0 && ` · Desc. ${fmtNumero(i.descuento_pct)}%`}</span></td>
                    <td className="py-1.5 text-right">{fmtNumero(i.cantidad)}</td><td className="py-1.5 text-right">{fmtPesos(i.precio_unitario)}</td><td className="py-1.5 text-right font-medium">{fmtPesos(i.total)}</td>
                  </tr>
                ))}</tbody>
              </table>
              <div className="ml-auto mt-4 w-full max-w-60 space-y-1 text-xs">
                {Number(c.descuento) > 0 && <div className="flex justify-between text-slate-600"><span>Descuento</span><span>- {fmtPesos(c.descuento)}</span></div>}
                <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{fmtPesos(c.subtotal)}</span></div>
                <div className="flex justify-between text-slate-600"><span>IVA</span><span>{fmtPesos(c.iva)}</span></div>
                {Number(c.impuesto_consumo) > 0 && <div className="flex justify-between text-slate-600"><span>Imp. al consumo</span><span>{fmtPesos(c.impuesto_consumo)}</span></div>}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-base font-bold text-[#030E22]"><span>Total</span><span>{fmtPesos(c.total)}</span></div>
              </div>
              {c.notas && <p className="mt-4 text-xs text-slate-600"><span className="font-medium">Notas:</span> {c.notas}</p>}
              <p className="mt-5 border-t border-dashed border-slate-300 pt-3 text-center text-[11px] text-slate-400">Precios sujetos a disponibilidad de inventario. Esta cotización no es una factura.<br />Desarrollado por DHSoftwareData</p>
            </div>
          )}
        </div>
        {error && <div className="no-imprimir px-6 pb-2"><Aviso tipo="error">{error}</Aviso></div>}
        {c && (
          <div className="no-imprimir flex flex-wrap justify-end gap-2 border-t border-slate-200 px-6 py-4">
            {(estado === "pendiente" || estado === "vencida") && <>
              <button onClick={() => cambiar("rechazada")} className="rounded-xl border border-red-300 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50">Rechazada</button>
              <button onClick={() => cambiar("aprobada")} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500">Aprobada por el cliente</button>
            </>}
            {(estado === "aprobada" || estado === "rechazada") && <button onClick={() => cambiar("pendiente")} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50">Volver a pendiente</button>}
            <EnviarComprobante telefono={cliente?.telefono} email={cliente?.email_facturacion} asunto={`Cotización ${c.prefijo}-${c.numero} · ${nombreEmpresa}`} texto={texto} />
            <button type="button" onClick={() => window.print()} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Imprimir</button>
            {estado === "aprobada" && onConvertir && <button onClick={convertir} className={btnPrimario}>Convertir en venta →</button>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Lista de cotizaciones */
export function ListaCotizaciones({ version, onConvertir }: { version: number; onConvertir: (c: CargaCotizacion) => void }) {
  const { activa } = useSesion();
  const [lista, setLista] = useState<Cotizacion[]>([]);
  const [clientes, setClientes] = useState<Record<string, string>>({});
  const [filtro, setFiltro] = useState<"abiertas" | "todas">("abiertas");
  const [buscar, setBuscar] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  const cargar = useCallback(async () => {
    if (!activa) return;
    let q = supabase.from("cotizaciones").select(COLS).eq("empresa_id", activa.empresa_id).order("fecha", { ascending: false }).limit(300);
    if (filtro === "abiertas") q = q.in("estado", ["pendiente", "aprobada"]);
    const n = buscar.replace(/\D/g, "");
    if (n) q = q.eq("numero", Number(n));
    const { data } = await q;
    const cs = (data ?? []) as Cotizacion[];
    setLista(cs);
    const ids = [...new Set(cs.map((c) => c.cliente_id))];
    if (ids.length) {
      const { data: cl } = await supabase.from("clientes").select("id,razon_social,nombre_comercial").in("id", ids);
      setClientes(Object.fromEntries((cl ?? []).map((x) => [x.id, x.nombre_comercial || x.razon_social])));
    }
  }, [activa, filtro, buscar]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar, version, recarga]);

  const aprobadas = lista.filter((c) => estadoCotizacion(c) === "aprobada");

  return (
    <div>
      {aprobadas.length > 0 && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Tienes <b>{aprobadas.length}</b> {aprobadas.length === 1 ? "cotización aprobada lista" : "cotizaciones aprobadas listas"} para convertir en venta.
        </div>
      )}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1 text-sm">
          {([["abiertas", "Pendientes y aprobadas"], ["todas", "Todas"]] as const).map(([id, t]) => (
            <button key={id} onClick={() => setFiltro(id)} aria-pressed={filtro === id} className={`rounded-lg px-4 py-1.5 ${filtro === id ? "bg-[#030E22] text-white" : "text-slate-600 hover:bg-slate-100"}`}>{t}</button>
          ))}
        </div>
        <Buscador placeholder="Buscar por número de cotización" valor={buscar} onCambio={setBuscar} className="sm:max-w-sm" />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600"><tr>
            <th className="p-3">Número</th><th className="p-3">Fecha</th><th className="p-3">Cliente</th><th className="p-3">Válida hasta</th><th className="p-3 text-right">Total</th><th className="p-3">Estado</th><th className="p-3" />
          </tr></thead>
          <tbody>
            {lista.map((c) => {
              const e = estadoCotizacion(c);
              return (
                <tr key={c.id} onClick={() => setAbierta(c.id)} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-3 font-mono font-semibold">{c.prefijo}-{c.numero}</td>
                  <td className="p-3">{fmtFecha(c.fecha.slice(0, 10))}</td>
                  <td className="p-3">{clientes[c.cliente_id]}</td>
                  <td className="p-3">{fmtFecha(c.valida_hasta)}</td>
                  <td className="p-3 text-right font-medium">{fmtPesos(c.total)}</td>
                  <td className="p-3"><Estado e={e} /></td>
                  <td className="p-3 text-right">{e === "aprobada" && <span className="rounded-lg bg-[#1E6FE8] px-3 py-1.5 text-xs font-semibold text-white">Convertir en venta</span>}</td>
                </tr>
              );
            })}
            {lista.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-slate-500">No hay cotizaciones. Arma la venta en &quot;Nueva venta&quot; y usa &quot;Guardar como cotización&quot;.</td></tr>}
          </tbody>
        </table>
      </div>
      {abierta && <DocumentoCotizacion cotizacionId={abierta} onCerrar={() => setAbierta(null)} onCambio={() => setRecarga((n) => n + 1)}
        onConvertir={(c) => { setAbierta(null); onConvertir(c); }} />}
    </div>
  );
}
