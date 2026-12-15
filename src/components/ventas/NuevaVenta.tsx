"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero, fmtPesos, hoyBogota } from "@/lib/supabase";
import { Comprobante } from "@/components/ventas/Comprobante";
import { Buscador } from "@/components/ui";
import { DocumentoCotizacion, type CargaCotizacion } from "@/components/ventas/Cotizaciones";

type Producto = {
  id: string; codigo: string; nombre: string; presentacion: string | null; foto_path: string | null; codigo_barras: string | null;
  iva_porcentaje: number; impuesto_consumo: number; impuesto_saludable: number;
};
type Cliente = { id: string; razon_social: string; tipo_documento: string; numero_documento: string; cupo_credito: number; plazo_dias: number };
type Linea = { producto: Producto; cantidad: number; precio: number; descuento: number };
type Bodega = { id: string; nombre: string; es_principal: boolean };

const CONSUMIDOR_FINAL = "222222222222";
const fotoUrl = (ruta: string | null) => (ruta ? supabase.storage.from("productos").getPublicUrl(ruta).data.publicUrl : null);
const r2 = (n: number) => Math.round(n * 100) / 100;

// El mismo cálculo que hace la base de datos al guardar
function calcular(l: Linea) {
  const bruto = r2(l.cantidad * l.precio);
  const sub = r2(bruto * (1 - l.descuento / 100));
  const iva = r2(sub * Number(l.producto.iva_porcentaje) / 100);
  const ic = r2(l.cantidad * (Number(l.producto.impuesto_consumo) + Number(l.producto.impuesto_saludable)));
  return { bruto, sub, iva, ic, total: sub + iva + ic };
}

export function NuevaVenta({ onVendida, carga, onCargaUsada, onCotizada }: {
  onVendida: () => void; carga?: CargaCotizacion | null; onCargaUsada?: () => void; onCotizada?: () => void;
}) {
  const { activa } = useSesion();
  const empresa = activa?.empresa_id;
  const gestion = !!activa && ["gerente", "administrativo"].includes(activa.rol);
  const descMax = gestion ? 100 : Number(activa?.empresas?.configuracion?.descuento_maximo_vendedor ?? 0);

  const [productos, setProductos] = useState<Producto[]>([]);
  const [precios, setPrecios] = useState<Record<string, number>>({});
  const [stock, setStock] = useState<Record<string, number>>({});
  const [bodegas, setBodegas] = useState<Bodega[]>([]);
  const [bodega, setBodega] = useState("");
  const [buscar, setBuscar] = useState("");
  const [carrito, setCarrito] = useState<Linea[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [buscarCliente, setBuscarCliente] = useState("");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [nuevoCliente, setNuevoCliente] = useState<null | { tipo_documento: string; numero_documento: string; razon_social: string; telefono: string; direccion: string }>(null);
  const [formaPago, setFormaPago] = useState<"contado" | "credito">("contado");
  const [notas, setNotas] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vendida, setVendida] = useState<string | null>(null);
  const [deuda, setDeuda] = useState(0);
  const [cotizacion, setCotizacion] = useState<{ id: string; etiqueta: string } | null>(null);
  const [cotizada, setCotizada] = useState<string | null>(null);

  // Montar la venta desde una cotización aprobada (con sus precios y descuentos)
  useEffect(() => {
    if (!carga || productos.length === 0) return;
    const lineas: Linea[] = [];
    for (const i of carga.items) {
      const p = productos.find((x) => x.id === i.producto_id);
      if (p) lineas.push({ producto: p, cantidad: i.cantidad, precio: i.precio, descuento: i.descuento });
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCarrito(lineas);
    setCliente(carga.cliente);
    setCotizacion({ id: carga.id, etiqueta: carga.etiqueta });
    setError(lineas.length < carga.items.length ? "Algún producto de la cotización ya no está activo y no se agregó." : null);
    onCargaUsada?.();
  }, [carga, productos, onCargaUsada]);

  // Lo que el cliente ya debe (para mostrarlo al vender a crédito)
  useEffect(() => {
    if (!empresa || !cliente) return;
    supabase.from("facturas").select("saldo").eq("empresa_id", empresa).eq("cliente_id", cliente.id).eq("estado", "emitida").gt("saldo", 0)
      .then(({ data }) => setDeuda((data ?? []).reduce((t, f) => t + Number(f.saldo), 0)));
  }, [empresa, cliente]);

  const cargarStock = useCallback(async () => {
    if (!empresa || !bodega) return;
    // Disponible = existencias de la bodega menos lo que está en lotes vencidos (no se venden)
    const [{ data: ex }, { data: lt }] = await Promise.all([
      supabase.from("existencias").select("producto_id,cantidad").eq("empresa_id", empresa).eq("bodega_id", bodega),
      supabase.from("existencias_lote").select("producto_id,cantidad,lotes(fecha_vencimiento)")
        .eq("empresa_id", empresa).eq("bodega_id", bodega).gt("cantidad", 0).lt("lotes.fecha_vencimiento", hoyBogota()),
    ]);
    const s: Record<string, number> = {};
    for (const x of ex ?? []) s[x.producto_id] = (s[x.producto_id] ?? 0) + Number(x.cantidad);
    for (const x of (lt ?? []) as unknown as { producto_id: string; cantidad: number; lotes: { fecha_vencimiento: string | null } | null }[]) {
      if (x.lotes?.fecha_vencimiento && x.lotes.fecha_vencimiento < hoyBogota()) s[x.producto_id] = (s[x.producto_id] ?? 0) - Number(x.cantidad);
    }
    setStock(s);
  }, [empresa, bodega]);

  useEffect(() => {
    if (!empresa) return;
    supabase.from("productos").select("id,codigo,nombre,presentacion,foto_path,codigo_barras,iva_porcentaje,impuesto_consumo,impuesto_saludable")
      .eq("empresa_id", empresa).eq("activo", true).order("nombre").limit(1000)
      .then(({ data }) => setProductos((data ?? []) as Producto[]));
    supabase.from("precios").select("producto_id,precio,listas_precio!inner(es_predeterminada)")
      .eq("empresa_id", empresa).eq("activo", true).eq("listas_precio.es_predeterminada", true)
      .then(({ data }) => setPrecios(Object.fromEntries((data ?? []).map((x) => [x.producto_id, Number(x.precio)]))));
    supabase.from("bodegas").select("id,nombre,es_principal").eq("empresa_id", empresa).eq("activo", true)
      .order("es_principal", { ascending: false }).order("nombre")
      .then(({ data }) => { setBodegas(data ?? []); if (data?.[0]) setBodega(data[0].id); });
  }, [empresa]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargarStock(); }, [cargarStock]);

  useEffect(() => {
    if (!empresa) return;
    const t = buscarCliente.replace(/[,()%*]/g, " ").trim();
    if (t.length < 2) return;
    const id = window.setTimeout(() => {
      supabase.from("clientes").select("id,razon_social,tipo_documento,numero_documento,cupo_credito,plazo_dias")
        .eq("empresa_id", empresa).eq("activo", true).neq("numero_documento", CONSUMIDOR_FINAL)
        .or(`razon_social.ilike.%${t}%,nombre_comercial.ilike.%${t}%,numero_documento.ilike.%${t}%`).order("razon_social").limit(8)
        .then(({ data }) => setClientes((data ?? []) as Cliente[]));
    }, 250);
    return () => window.clearTimeout(id);
  }, [buscarCliente, empresa]);

  const visibles = useMemo(() => {
    const t = buscar.trim().toLowerCase();
    if (!t) return productos;
    return productos.filter((p) => p.nombre.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t) || p.codigo_barras === t);
  }, [productos, buscar]);

  const enCarrito = (id: string) => carrito.find((l) => l.producto.id === id)?.cantidad ?? 0;

  function agregar(p: Producto) {
    setError(null);
    if (precios[p.id] == null) return;
    const disp = stock[p.id] ?? 0;
    if (enCarrito(p.id) + 1 > disp) { setError(`No hay más unidades disponibles de ${p.nombre}.`); return; }
    setCarrito((c) => c.some((l) => l.producto.id === p.id)
      ? c.map((l) => (l.producto.id === p.id ? { ...l, cantidad: l.cantidad + 1 } : l))
      : [...c, { producto: p, cantidad: 1, precio: precios[p.id], descuento: 0 }]);
  }

  const cambiar = (id: string, cambio: Partial<Linea>) =>
    setCarrito((c) => c.map((l) => (l.producto.id === id ? { ...l, ...cambio } : l)));
  const quitar = (id: string) => setCarrito((c) => c.filter((l) => l.producto.id !== id));

  const totales = carrito.reduce((t, l) => {
    const x = calcular(l);
    return { desc: t.desc + (x.bruto - x.sub), sub: t.sub + x.sub, iva: t.iva + x.iva, ic: t.ic + x.ic, total: t.total + x.total };
  }, { desc: 0, sub: 0, iva: 0, ic: 0, total: 0 });

  const unidades = carrito.reduce((n, l) => n + l.cantidad, 0);

  async function crearCliente(e: React.FormEvent) {
    e.preventDefault();
    if (!empresa || !nuevoCliente) return;
    const { data, error } = await supabase.from("clientes").insert({
      empresa_id: empresa,
      tipo_documento: nuevoCliente.tipo_documento,
      tipo_persona: nuevoCliente.tipo_documento === "NIT" ? "juridica" : "natural",
      numero_documento: nuevoCliente.numero_documento.trim(),
      razon_social: nuevoCliente.razon_social.trim(),
      telefono: nuevoCliente.telefono.trim() || null,
      direccion: nuevoCliente.direccion.trim() || null,
    }).select("id,razon_social,tipo_documento,numero_documento,cupo_credito,plazo_dias").single();
    if (error || !data) { setError(error?.code === "23505" ? "Ya existe un cliente con ese documento." : "No se pudo crear el cliente."); return; }
    setCliente(data as Cliente);
    setNuevoCliente(null);
    setError(null);
  }

  async function guardar() {
    if (!empresa || carrito.length === 0) return;
    setGuardando(true);
    setError(null);
    const p_items = carrito.map((l) => ({
      producto_id: l.producto.id, cantidad: l.cantidad, descuento_pct: l.descuento,
      ...(gestion && l.precio !== precios[l.producto.id] ? { precio_unitario: l.precio } : {}),
    }));
    const { data, error } = await supabase.rpc("crear_venta", {
      p_empresa: empresa, p_items, p_cliente: cliente?.id ?? null, p_bodega: bodega || null,
      p_forma_pago: formaPago, p_notas: notas.trim() || null, p_cotizacion: cotizacion?.id ?? null,
    });
    setGuardando(false);
    if (error || !data) { setError(error?.message ?? "No se pudo guardar la venta."); return; }
    setVendida((data as { id: string }).id);
    setCarrito([]); setCliente(null); setFormaPago("contado"); setNotas(""); setBuscarCliente(""); setCotizacion(null);
    cargarStock();
    onVendida();
  }

  async function guardarCotizacion() {
    if (!empresa || carrito.length === 0) return;
    setGuardando(true);
    setError(null);
    const p_items = carrito.map((l) => ({
      producto_id: l.producto.id, cantidad: l.cantidad, descuento_pct: l.descuento,
      ...(gestion && l.precio !== precios[l.producto.id] ? { precio_unitario: l.precio } : {}),
    }));
    const { data, error } = await supabase.rpc("crear_cotizacion", {
      p_empresa: empresa, p_items, p_cliente: cliente?.id ?? null, p_validez_dias: 15, p_notas: notas.trim() || null,
    });
    setGuardando(false);
    if (error || !data) { setError(error?.message ?? "No se pudo guardar la cotización."); return; }
    setCotizada((data as { id: string }).id);
    setCarrito([]); setCliente(null); setFormaPago("contado"); setNotas(""); setBuscarCliente("");
    onCotizada?.();
  }

  const campo = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#1E6FE8] focus:ring-4 focus:ring-[#1E6FE8]/15";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      {/* Catálogo */}
      <section>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <Buscador placeholder="Buscar producto por nombre, código o código de barras" valor={buscar} onCambio={setBuscar}
            onKeyDown={(e) => { if (e.key === "Enter" && visibles.length === 1) { agregar(visibles[0]); setBuscar(""); } }} />
          {bodegas.length > 1 && (
            <select aria-label="Bodega" className={`${campo} sm:w-56`} value={bodega} onChange={(e) => { setBodega(e.target.value); setCarrito([]); }}>
              {bodegas.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
            </select>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {visibles.map((p) => {
            const precio = precios[p.id];
            const disp = (stock[p.id] ?? 0) - enCarrito(p.id);
            const bloqueado = precio == null || disp <= 0;
            return (
              <button key={p.id} type="button" onClick={() => agregar(p)} disabled={bloqueado}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition ${bloqueado ? "cursor-not-allowed border-slate-200 opacity-55" : "border-slate-200 hover:-translate-y-0.5 hover:border-[#1E6FE8]/60 hover:shadow-lg"}`}>
                <div className="relative aspect-[4/3] w-full bg-white">
                  {p.foto_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fotoUrl(p.foto_path)!} alt={p.nombre} loading="lazy" className="h-full w-full object-contain p-2" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-2xl font-bold text-slate-300">{p.nombre.slice(0, 2).toUpperCase()}</div>
                  )}
                  {enCarrito(p.id) > 0 && (
                    <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#1E6FE8] px-2 text-xs font-bold text-white shadow">{fmtNumero(enCarrito(p.id))}</span>
                  )}
                </div>
                <div className="flex flex-1 flex-col border-t border-slate-100 p-3">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">{p.nombre}</span>
                  <div className="mt-auto flex items-end justify-between pt-2">
                    <span className={`font-bold ${precio == null ? "text-xs text-amber-600" : "text-[#030E22]"}`}>{precio == null ? "Sin precio" : fmtPesos(precio)}</span>
                    <span className={`text-[11px] ${disp > 0 ? "text-slate-500" : "font-medium text-red-500"}`}>{disp > 0 ? `${fmtNumero(disp)} disp.` : "Agotado"}</span>
                  </div>
                </div>
              </button>
            );
          })}
          {visibles.length === 0 && <p className="col-span-full rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">No hay productos que coincidan.</p>}
        </div>
      </section>

      {/* Carrito */}
      <aside id="venta-actual" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#030E22] px-5 py-4 text-white">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Venta actual</h2>
              <span className="text-xs text-slate-400">{fmtNumero(unidades)} {unidades === 1 ? "unidad" : "unidades"}</span>
            </div>
          </div>
          {cotizacion && (
            <div className="flex items-center justify-between gap-2 border-b border-[#D9A42B]/30 bg-[#D9A42B]/10 px-4 py-2.5 text-xs text-amber-900">
              <span>Venta desde la cotización <b className="font-mono">{cotizacion.etiqueta}</b>. Se respetan los precios cotizados.</span>
              <button type="button" onClick={() => { setCotizacion(null); setCarrito([]); setCliente(null); }} className="shrink-0 font-semibold text-amber-900 underline">Quitar</button>
            </div>
          )}

          {/* Cliente */}
          <div className="border-b border-slate-100 p-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Cliente</span>
              {!nuevoCliente && <button type="button" onClick={() => setNuevoCliente({ tipo_documento: "CC", numero_documento: "", razon_social: "", telefono: "", direccion: "" })} className="text-[#1E6FE8] hover:underline">+ Cliente nuevo</button>}
            </div>
            {cliente ? (
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">{cliente.razon_social}</div>
                  <div className="text-xs text-slate-500">{cliente.tipo_documento} {cliente.numero_documento}</div>
                </div>
                <button type="button" onClick={() => { setCliente(null); setFormaPago("contado"); }} className="ml-2 text-lg text-slate-400 hover:text-slate-700" aria-label="Quitar cliente">×</button>
              </div>
            ) : nuevoCliente ? (
              <form onSubmit={crearCliente} className="space-y-2 rounded-xl bg-slate-50 p-3">
                <div className="flex gap-2">
                  <select className={`${campo} w-24`} value={nuevoCliente.tipo_documento} onChange={(e) => setNuevoCliente({ ...nuevoCliente, tipo_documento: e.target.value })}>
                    {["CC", "NIT", "CE", "PAS", "TI"].map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <input required placeholder="Número de documento" className={campo} value={nuevoCliente.numero_documento} onChange={(e) => setNuevoCliente({ ...nuevoCliente, numero_documento: e.target.value })} />
                </div>
                <input required placeholder="Nombre o razón social" className={campo} value={nuevoCliente.razon_social} onChange={(e) => setNuevoCliente({ ...nuevoCliente, razon_social: e.target.value })} />
                <div className="flex gap-2">
                  <input placeholder="Teléfono" className={campo} value={nuevoCliente.telefono} onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })} />
                  <input placeholder="Dirección" className={campo} value={nuevoCliente.direccion} onChange={(e) => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })} />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setNuevoCliente(null)} className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200">Cancelar</button>
                  <button className="rounded-lg bg-[#030E22] px-3 py-1.5 text-sm font-medium text-white">Guardar cliente</button>
                </div>
              </form>
            ) : (
              <div className="relative">
                <input placeholder="Consumidor final · buscar por nombre o documento" className={campo} value={buscarCliente}
                  onChange={(e) => { setBuscarCliente(e.target.value); if (e.target.value.trim().length < 2) setClientes([]); }} />
                {buscarCliente.trim().length >= 2 && clientes.length > 0 && (
                  <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                    {clientes.map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => { setCliente(c); setBuscarCliente(""); setClientes([]); }} className="w-full px-3 py-2 text-left hover:bg-slate-50">
                          <span className="block text-sm font-medium text-slate-900">{c.razon_social}</span>
                          <span className="text-xs text-slate-500">{c.tipo_documento} {c.numero_documento}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Líneas */}
          <div className="max-h-[42vh] divide-y divide-slate-100 overflow-y-auto">
            {carrito.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-400">Toca un producto para agregarlo a la venta.</p>}
            {carrito.map((l) => {
              const x = calcular(l);
              const max = stock[l.producto.id] ?? 0;
              return (
                <div key={l.producto.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium leading-snug text-slate-900">{l.producto.nombre}</span>
                    <button type="button" onClick={() => quitar(l.producto.id)} className="text-slate-400 hover:text-red-500" aria-label={`Quitar ${l.producto.nombre}`}>×</button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex items-center rounded-lg border border-slate-300">
                      <button type="button" onClick={() => l.cantidad > 1 ? cambiar(l.producto.id, { cantidad: l.cantidad - 1 }) : quitar(l.producto.id)} className="px-2.5 py-1 text-slate-600 hover:bg-slate-100" aria-label="Menos">−</button>
                      <input type="number" min="1" max={max} aria-label="Cantidad" className="w-14 border-x border-slate-300 py-1 text-center text-sm outline-none"
                        value={l.cantidad} onChange={(e) => { const n = Math.max(1, Math.min(max, Math.floor(Number(e.target.value) || 1))); cambiar(l.producto.id, { cantidad: n }); }} />
                      <button type="button" onClick={() => l.cantidad < max ? cambiar(l.producto.id, { cantidad: l.cantidad + 1 }) : setError(`Solo hay ${fmtNumero(max)} disponibles de ${l.producto.nombre}.`)} className="px-2.5 py-1 text-slate-600 hover:bg-slate-100" aria-label="Más">+</button>
                    </div>
                    <span className="text-xs text-slate-400">×</span>
                    {gestion && !cotizacion ? (
                      <input type="number" min="0" aria-label="Precio unitario" className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm"
                        value={l.precio} onChange={(e) => cambiar(l.producto.id, { precio: Math.max(0, Number(e.target.value) || 0) })} />
                    ) : (
                      <span className="text-sm text-slate-600">{fmtPesos(l.precio)}</span>
                    )}
                    <span className="ml-auto text-sm font-semibold text-slate-900">{fmtPesos(x.total)}</span>
                  </div>
                  {(descMax > 0 || l.descuento > 0) && (
                    <label className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                      Descuento
                      <input type="number" min="0" max={descMax} disabled={!!cotizacion} className="w-16 rounded-lg border border-slate-300 px-2 py-0.5 text-right"
                        value={l.descuento} onChange={(e) => cambiar(l.producto.id, { descuento: Math.max(0, Math.min(descMax, Number(e.target.value) || 0)) })} /> %
                      {Number(l.producto.impuesto_consumo) + Number(l.producto.impuesto_saludable) > 0 && <span className="ml-auto">Imp. consumo {fmtPesos(x.ic)}</span>}
                    </label>
                  )}
                </div>
              );
            })}
          </div>

          {/* Totales y pago */}
          <div className="space-y-3 border-t border-slate-200 bg-slate-50 p-4">
            <div className="space-y-1 text-sm">
              {totales.desc > 0 && <div className="flex justify-between text-slate-600"><span>Descuento</span><span>- {fmtPesos(totales.desc)}</span></div>}
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{fmtPesos(totales.sub)}</span></div>
              <div className="flex justify-between text-slate-600"><span>IVA</span><span>{fmtPesos(totales.iva)}</span></div>
              {totales.ic > 0 && <div className="flex justify-between text-slate-600"><span>Imp. al consumo</span><span>{fmtPesos(totales.ic)}</span></div>}
              <div className="flex justify-between pt-1 text-2xl font-bold text-[#030E22]"><span>Total</span><span>{fmtPesos(totales.total)}</span></div>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300 bg-white p-1 text-sm" role="group" aria-label="Forma de pago">
              {(["contado", "credito"] as const).map((fp) => (
                <button key={fp} type="button" onClick={() => setFormaPago(fp)} disabled={fp === "credito" && !cliente}
                  title={fp === "credito" && !cliente ? "Elige un cliente para vender a crédito" : undefined}
                  className={`rounded-lg py-1.5 font-medium disabled:cursor-not-allowed disabled:opacity-40 ${formaPago === fp ? "bg-[#030E22] text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                  {fp === "contado" ? "Contado" : "Crédito"}
                </button>
              ))}
            </div>
            {formaPago === "credito" && cliente && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Esta venta quedará como <b>saldo pendiente</b> de {cliente.razon_social} por {fmtPesos(totales.total)}, con vencimiento a {Number(cliente.plazo_dias) || 30} días.
                {deuda > 0 && <> Actualmente debe {fmtPesos(deuda)}; quedaría debiendo {fmtPesos(deuda + totales.total)}.</>}
              </div>
            )}
            <input placeholder="Notas (opcional)" className={campo} value={notas} onChange={(e) => setNotas(e.target.value)} />
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
            <button type="button" onClick={guardar} disabled={guardando || carrito.length === 0}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 py-3 text-base font-bold text-white shadow-lg shadow-emerald-600/20 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
              {guardando ? "Guardando…" : `Guardar venta${carrito.length ? ` · ${fmtPesos(totales.total)}` : ""}`}
            </button>
            {!cotizacion && (
              <button type="button" onClick={guardarCotizacion} disabled={guardando || carrito.length === 0}
                className="w-full rounded-xl border-2 border-[#D9A42B] bg-white py-2.5 text-sm font-bold text-[#9A6F12] hover:bg-[#D9A42B]/10 disabled:cursor-not-allowed disabled:opacity-50">
                Guardar como cotización
              </button>
            )}
          </div>
        </div>
      </aside>

      {carrito.length > 0 && (
        <button type="button" onClick={() => document.getElementById("venta-actual")?.scrollIntoView({ behavior: "smooth" })}
          className="fixed inset-x-4 bottom-4 z-30 flex items-center justify-between rounded-2xl bg-[#030E22] px-5 py-3.5 text-white shadow-2xl lg:hidden">
          <span className="text-sm">Ver venta · {fmtNumero(unidades)} {unidades === 1 ? "unidad" : "unidades"}</span>
          <span className="font-bold">{fmtPesos(totales.total)} →</span>
        </button>
      )}

      {cotizada && <DocumentoCotizacion cotizacionId={cotizada} titulo="Cotización guardada" onCerrar={() => setCotizada(null)} />}
      {vendida && <Comprobante facturaId={vendida} titulo="¡Venta registrada!" onCerrar={() => setVendida(null)}>
        <button type="button" onClick={() => setVendida(null)} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Nueva venta</button>
      </Comprobante>}
    </div>
  );
}
