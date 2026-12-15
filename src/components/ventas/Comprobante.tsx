"use client";

import { useEffect, useState } from "react";
import { supabase, fmtNumero, fmtPesos } from "@/lib/supabase";
import { EnviarComprobante } from "@/components/ui";

export type Factura = {
  id: string; empresa_id: string; prefijo: string; numero: number; fecha: string; cliente_id: string; vendedor_id: string | null;
  forma_pago: "contado" | "credito"; fecha_vencimiento: string | null; subtotal: number; descuento: number; iva: number;
  impuesto_consumo: number; total: number; saldo: number; estado: "emitida" | "anulada"; estado_fe: string;
  notas: string | null; motivo_anulacion: string | null;
};
type Item = {
  id: string; descripcion: string; cantidad: number; precio_unitario: number; descuento_pct: number;
  iva_pct: number; subtotal: number; iva: number; impuesto_consumo: number; total: number;
};
type Empresa = { razon_social: string; nombre_comercial: string | null; nit: string; digito_verificacion: number | null; direccion: string | null; telefono: string | null; ciudad: string | null };
type Cliente = { razon_social: string; tipo_documento: string; numero_documento: string; direccion: string | null; telefono: string | null; email_facturacion: string | null };

export const COLUMNAS_FACTURA =
  "id,empresa_id,prefijo,numero,fecha,cliente_id,vendedor_id,forma_pago,fecha_vencimiento,subtotal,descuento,iva,impuesto_consumo,total,saldo,estado,estado_fe,notas,motivo_anulacion";

/** Comprobante de venta listo para imprimir. Las acciones extra (anular) llegan como hijos. */
export function Comprobante({ facturaId, onCerrar, children, titulo }: {
  facturaId: string; onCerrar: () => void; children?: React.ReactNode; titulo?: string;
}) {
  const [f, setF] = useState<Factura | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [vendedor, setVendedor] = useState<string>("");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data: fa } = await supabase.from("facturas").select(COLUMNAS_FACTURA).eq("id", facturaId).single();
      if (!vivo || !fa) return;
      const fx = fa as unknown as Factura;
      const [it, em, cl, ve] = await Promise.all([
        supabase.from("factura_items").select("id,descripcion,cantidad,precio_unitario,descuento_pct,iva_pct,subtotal,iva,impuesto_consumo,total").eq("factura_id", facturaId).order("id"),
        supabase.from("empresas").select("razon_social,nombre_comercial,nit,digito_verificacion,direccion,telefono,ciudad").eq("id", fx.empresa_id).single(),
        supabase.from("clientes").select("razon_social,tipo_documento,numero_documento,direccion,telefono,email_facturacion").eq("id", fx.cliente_id).single(),
        fx.vendedor_id ? supabase.from("miembros").select("nombre").eq("id", fx.vendedor_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (!vivo) return;
      setF(fx);
      setItems((it.data ?? []) as Item[]);
      setEmpresa(em.data as Empresa | null);
      setCliente(cl.data as Cliente | null);
      setVendedor((ve.data as { nombre: string } | null)?.nombre ?? "");
    })();
    return () => { vivo = false; };
  }, [facturaId]);

  const nombreEmpresa = empresa?.nombre_comercial ?? empresa?.razon_social ?? "";
  const fFecha = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("es-CO");
  const texto = !f ? "" : [
    `*${nombreEmpresa}*`,
    `Comprobante de venta *${f.prefijo}-${f.numero}*${f.estado === "anulada" ? " (ANULADA)" : ""}`,
    `Fecha: ${new Date(f.fecha).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}`,
    `Cliente: ${cliente?.razon_social ?? ""}`,
    "",
    ...items.map((i) => `${fmtNumero(i.cantidad)} x ${i.descripcion}: ${fmtPesos(i.total)}`),
    "",
    ...(Number(f.descuento) > 0 ? [`Descuento: -${fmtPesos(f.descuento)}`] : []),
    `Subtotal: ${fmtPesos(f.subtotal)}`,
    `IVA: ${fmtPesos(f.iva)}`,
    ...(Number(f.impuesto_consumo) > 0 ? [`Imp. al consumo: ${fmtPesos(f.impuesto_consumo)}`] : []),
    `*Total: ${fmtPesos(f.total)}*`,
    `Forma de pago: ${f.forma_pago === "credito" ? "Crédito" : "Contado"}`,
    ...(f.forma_pago === "credito" && f.estado === "emitida" ? [`Saldo pendiente: ${fmtPesos(f.saldo)}${f.fecha_vencimiento ? ` (vence ${fFecha(f.fecha_vencimiento)})` : ""}`] : []),
    "",
    "Gracias por su compra.",
  ].join("\n");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#030E22]/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={onCerrar}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="no-imprimir flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{titulo ?? "Detalle de la venta"}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-lg px-2 text-2xl leading-none text-slate-400 hover:text-slate-700">×</button>
        </div>

        <div className="overflow-y-auto">
          {!f ? (
            <div className="flex h-60 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#1E6FE8]" /></div>
          ) : (
            <div className="zona-impresion relative bg-white p-6 text-sm text-slate-800">
              {f.estado === "anulada" && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="-rotate-12 rounded-xl border-4 border-red-500/70 px-6 py-2 text-5xl font-black tracking-widest text-red-500/70">ANULADA</span>
                </div>
              )}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-base font-bold text-slate-900">{empresa?.nombre_comercial ?? empresa?.razon_social}</div>
                  {empresa?.nombre_comercial && <div className="text-xs text-slate-500">{empresa.razon_social}</div>}
                  <div className="text-xs text-slate-500">NIT {empresa?.nit}{empresa?.digito_verificacion != null && `-${empresa.digito_verificacion}`}</div>
                  {(empresa?.direccion || empresa?.ciudad) && <div className="text-xs text-slate-500">{[empresa?.direccion, empresa?.ciudad].filter(Boolean).join(", ")}</div>}
                  {empresa?.telefono && <div className="text-xs text-slate-500">Tel. {empresa.telefono}</div>}
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wider text-slate-500">Comprobante de venta</div>
                  <div className="font-mono text-xl font-bold text-[#030E22]">{f.prefijo}-{f.numero}</div>
                  <div className="text-xs text-slate-500">{new Date(f.fecha).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                <div>
                  <div className="text-slate-500">Cliente</div>
                  <div className="font-semibold text-slate-900">{cliente?.razon_social}</div>
                  <div className="text-slate-500">{cliente?.tipo_documento} {cliente?.numero_documento}</div>
                </div>
                <div className="text-right">
                  <div className="text-slate-500">Forma de pago</div>
                  <div className="font-semibold text-slate-900">{f.forma_pago === "credito" ? "Crédito" : "Contado"}</div>
                  {f.forma_pago === "credito" && f.fecha_vencimiento && <div className="text-slate-500">Vence {new Date(f.fecha_vencimiento + "T12:00:00").toLocaleDateString("es-CO")}</div>}
                  {vendedor && <div className="text-slate-500">Atendió: {vendedor}</div>}
                </div>
              </div>

              <table className="mt-4 w-full text-xs">
                <thead className="border-b border-slate-300 text-left text-slate-500">
                  <tr><th className="py-1.5">Producto</th><th className="py-1.5 text-right">Cant.</th><th className="py-1.5 text-right">Precio</th><th className="py-1.5 text-right">Total</th></tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id} className="border-b border-slate-100 align-top">
                      <td className="py-1.5 pr-2">
                        {i.descripcion}
                        <span className="block text-[11px] text-slate-400">
                          IVA {fmtNumero(i.iva_pct)}%{Number(i.descuento_pct) > 0 && ` · Desc. ${fmtNumero(i.descuento_pct)}%`}{Number(i.impuesto_consumo) > 0 && ` · Imp. consumo ${fmtPesos(i.impuesto_consumo)}`}
                        </span>
                      </td>
                      <td className="py-1.5 text-right">{fmtNumero(i.cantidad)}</td>
                      <td className="py-1.5 text-right">{fmtPesos(i.precio_unitario)}</td>
                      <td className="py-1.5 text-right font-medium">{fmtPesos(i.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto mt-4 w-full max-w-60 space-y-1 text-xs">
                {Number(f.descuento) > 0 && <Fila t="Descuento" v={`- ${fmtPesos(f.descuento)}`} />}
                <Fila t="Subtotal" v={fmtPesos(f.subtotal)} />
                <Fila t="IVA" v={fmtPesos(f.iva)} />
                {Number(f.impuesto_consumo) > 0 && <Fila t="Imp. al consumo" v={fmtPesos(f.impuesto_consumo)} />}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-base font-bold text-[#030E22]"><span>Total</span><span>{fmtPesos(f.total)}</span></div>
                {f.forma_pago === "credito" && f.estado === "emitida" && <Fila t="Saldo pendiente" v={fmtPesos(f.saldo)} />}
              </div>

              {f.notas && <p className="mt-4 text-xs text-slate-600"><span className="font-medium">Notas:</span> {f.notas}</p>}
              {f.estado === "anulada" && f.motivo_anulacion && <p className="mt-2 text-xs text-red-600"><span className="font-medium">Motivo de anulación:</span> {f.motivo_anulacion}</p>}
              <p className="mt-5 border-t border-dashed border-slate-300 pt-3 text-center text-[11px] text-slate-400">
                Documento interno de venta. {f.estado_fe === "aceptada" ? "Factura electrónica aceptada por la DIAN." : "La factura electrónica se emite por el proveedor autorizado."}
                <br />Desarrollado por DHSoftwareData
              </p>
            </div>
          )}
        </div>

        <div className="no-imprimir flex flex-wrap justify-end gap-3 border-t border-slate-200 px-6 py-4">
          {children}
          {f && <EnviarComprobante telefono={cliente?.telefono} email={cliente?.email_facturacion} asunto={`Comprobante ${f.prefijo}-${f.numero} · ${nombreEmpresa}`} texto={texto} />}
          <button type="button" onClick={() => window.print()} disabled={!f}
            className="rounded-xl bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white shadow hover:brightness-110 disabled:opacity-60">
            Imprimir
          </button>
        </div>
      </div>
    </div>
  );
}

const Fila = ({ t, v }: { t: string; v: string }) => (
  <div className="flex justify-between text-slate-600"><span>{t}</span><span>{v}</span></div>
);
