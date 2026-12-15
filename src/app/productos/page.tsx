"use client";

import { useCallback, useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero, fmtPesos, fmtFecha, hoyBogota } from "@/lib/supabase";

type Producto = {
  id: string; codigo: string; nombre: string; presentacion: string | null;
  categoria_id: string | null; marca_id: string | null; codigo_barras: string | null;
  unidad_venta: string; unidades_por_empaque: number; iva_porcentaje: number;
  impuesto_consumo: number; stock_minimo: number; maneja_vencimiento: boolean;
  dias_alerta_vencimiento: number; activo: boolean; foto_path: string | null;
  categorias: { nombre: string } | null;
};
type Opcion = { id: string; nombre: string };

type Form = {
  id?: string; foto_path?: string | null; codigo: string; nombre: string; presentacion: string; categoria_id: string; marca_id: string;
  codigo_barras: string; unidad_venta: string; unidades_por_empaque: string; iva_porcentaje: string;
  impuesto_consumo: string; stock_minimo: string; maneja_vencimiento: boolean; dias_alerta_vencimiento: string; activo: boolean;
  precio: string;
  // Entrada de inventario (lote nuevo) al crear o editar
  cantidad: string; costo: string; lote: string; vence: string;
};
type Stock = { cantidad: number; vence: string | null; vencido: number };

const VACIO: Form = {
  codigo: "", nombre: "", presentacion: "", categoria_id: "", marca_id: "", codigo_barras: "",
  unidad_venta: "unidad", unidades_por_empaque: "1", iva_porcentaje: "19", impuesto_consumo: "0",
  stock_minimo: "0", maneja_vencimiento: true, dias_alerta_vencimiento: "30", activo: true, precio: "",
  cantidad: "", costo: "", lote: "", vence: "",
};

const fotoUrl = (ruta: string | null | undefined) =>
  ruta ? supabase.storage.from("productos").getPublicUrl(ruta).data.publicUrl : null;

// Ajusta la foto a un cuadro de 800×800 px con fondo blanco, sin recortarla,
// y la guarda en WebP para ahorrar espacio.
async function comprimir(archivo: File): Promise<Blob> {
  const img = await createImageBitmap(archivo);
  const lado = 800, margen = 40;
  const escala = Math.min((lado - margen * 2) / img.width, (lado - margen * 2) / img.height);
  const w = Math.round(img.width * escala), h = Math.round(img.height * escala);
  const lienzo = document.createElement("canvas");
  lienzo.width = lado;
  lienzo.height = lado;
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lado, lado);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (lado - w) / 2, (lado - h) / 2, w, h);
  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("imagen"))), "image/webp", 0.85));
}

const UNIDADES = ["unidad", "paca", "caja", "canasta", "six_pack", "garrafa"];

export default function Productos() {
  const { activa } = useSesion();
  const [lista, setLista] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Opcion[]>([]);
  const [marcas, setMarcas] = useState<Opcion[]>([]);
  const [buscar, setBuscar] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [foto, setFoto] = useState<{ archivo: File; vista: string } | null>(null);
  const [vista, setVista] = useState<"tarjetas" | "lista">("tarjetas");
  const [precios, setPrecios] = useState<Record<string, number>>({});
  const [stock, setStock] = useState<Record<string, Stock>>({});
  const puedeEditar = !!activa && ["gerente", "administrativo"].includes(activa.rol);

  const cargar = useCallback(async () => {
    if (!activa) return;
    let q = supabase.from("productos")
      .select("id,codigo,nombre,presentacion,categoria_id,marca_id,codigo_barras,unidad_venta,unidades_por_empaque,iva_porcentaje,impuesto_consumo,stock_minimo,maneja_vencimiento,dias_alerta_vencimiento,activo,foto_path,categorias(nombre)")
      .eq("empresa_id", activa.empresa_id).order("activo", { ascending: false }).order("nombre").limit(300);
    const termino = buscar.replace(/[,()%*]/g, " ").trim();
    if (termino) q = q.or(`nombre.ilike.%${termino}%,codigo.ilike.%${termino}%,codigo_barras.ilike.%${termino}%`);
    const { data } = await q;
    setLista((data ?? []) as unknown as Producto[]);
    const { data: pr } = await supabase.from("precios").select("producto_id,precio,listas_precio!inner(es_predeterminada)")
      .eq("empresa_id", activa.empresa_id).eq("activo", true).eq("listas_precio.es_predeterminada", true);
    setPrecios(Object.fromEntries((pr ?? []).map((x) => [x.producto_id, Number(x.precio)])));
    // Disponible = existencias totales menos lo que está en lotes vencidos; y el próximo vencimiento
    const [{ data: ex }, { data: lt }] = await Promise.all([
      supabase.from("existencias").select("producto_id,cantidad").eq("empresa_id", activa.empresa_id),
      supabase.from("existencias_lote").select("producto_id,cantidad,lotes(fecha_vencimiento)").eq("empresa_id", activa.empresa_id).gt("cantidad", 0),
    ]);
    const hoy = hoyBogota();
    const st: Record<string, Stock> = {};
    for (const x of ex ?? []) {
      const s0 = (st[x.producto_id] ??= { cantidad: 0, vence: null, vencido: 0 });
      s0.cantidad += Number(x.cantidad);
    }
    for (const x of (lt ?? []) as unknown as { producto_id: string; cantidad: number; lotes: { fecha_vencimiento: string | null } | null }[]) {
      const s0 = (st[x.producto_id] ??= { cantidad: 0, vence: null, vencido: 0 });
      const f = x.lotes?.fecha_vencimiento ?? null;
      if (f && f < hoy) { s0.vencido += Number(x.cantidad); s0.cantidad -= Number(x.cantidad); continue; }
      if (f && (!s0.vence || f < s0.vence)) s0.vence = f;
    }
    setStock(st);
  }, [activa, buscar]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);

  useEffect(() => {
    if (!activa) return;
    const e = activa.empresa_id;
    supabase.from("categorias").select("id,nombre").eq("empresa_id", e).eq("activo", true).order("nombre")
      .then(({ data }) => setCategorias(data ?? []));
    supabase.from("marcas").select("id,nombre").eq("empresa_id", e).eq("activo", true).order("nombre")
      .then(({ data }) => setMarcas(data ?? []));
  }, [activa]);

  function abrir(p?: Producto) {
    setError(null);
    setFoto(null);
    setForm(p ? {
      id: p.id, foto_path: p.foto_path, codigo: p.codigo, nombre: p.nombre, presentacion: p.presentacion ?? "",
      categoria_id: p.categoria_id ?? "", marca_id: p.marca_id ?? "", codigo_barras: p.codigo_barras ?? "",
      unidad_venta: p.unidad_venta, unidades_por_empaque: String(p.unidades_por_empaque),
      iva_porcentaje: String(p.iva_porcentaje), impuesto_consumo: String(p.impuesto_consumo),
      stock_minimo: String(p.stock_minimo), maneja_vencimiento: p.maneja_vencimiento,
      dias_alerta_vencimiento: String(p.dias_alerta_vencimiento), activo: p.activo,
      precio: precios[p.id] != null ? String(precios[p.id]) : "",
      cantidad: "", costo: "", lote: "", vence: "",
    } : { ...VACIO });
  }

  async function nuevaOpcion(tabla: "categorias" | "marcas") {
    if (!activa || !form) return;
    const nombre = window.prompt(tabla === "categorias" ? "Nombre de la nueva categoría" : "Nombre de la nueva marca")?.trim();
    if (!nombre) return;
    const { data, error } = await supabase.from(tabla).insert({ empresa_id: activa.empresa_id, nombre }).select("id,nombre").single();
    if (error || !data) { setError(error?.code === "23505" ? "Ya existe con ese nombre." : "No se pudo crear."); return; }
    if (tabla === "categorias") { setCategorias([...categorias, data].sort((a, b) => a.nombre.localeCompare(b.nombre))); setForm({ ...form, categoria_id: data.id }); }
    else { setMarcas([...marcas, data].sort((a, b) => a.nombre.localeCompare(b.nombre))); setForm({ ...form, marca_id: data.id }); }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!activa || !form) return;
    if (Number(form.cantidad) > 0 && form.maneja_vencimiento && !form.vence) {
      setError("Indica la fecha de vencimiento de las unidades que vas a cargar.");
      return;
    }
    if (Number(form.cantidad) > 0 && form.maneja_vencimiento && form.vence < hoyBogota()) {
      setError("La fecha de vencimiento ya pasó. Revisa la fecha.");
      return;
    }
    setGuardando(true);
    setError(null);
    const datos = {
      codigo: form.codigo.trim(),
      nombre: form.nombre.trim(),
      presentacion: form.presentacion.trim() || null,
      categoria_id: form.categoria_id || null,
      marca_id: form.marca_id || null,
      codigo_barras: form.codigo_barras.trim() || null,
      unidad_venta: form.unidad_venta,
      unidades_por_empaque: Number(form.unidades_por_empaque) || 1,
      iva_porcentaje: Number(form.iva_porcentaje) || 0,
      impuesto_consumo: Number(form.impuesto_consumo) || 0,
      stock_minimo: Number(form.stock_minimo) || 0,
      maneja_vencimiento: form.maneja_vencimiento,
      dias_alerta_vencimiento: Number(form.dias_alerta_vencimiento) || 0,
      activo: form.activo,
    };
    const { data: guardado, error } = form.id
      ? await supabase.from("productos").update(datos).eq("id", form.id).select("id").single()
      : await supabase.from("productos").insert({ ...datos, empresa_id: activa.empresa_id }).select("id").single();
    if (error || !guardado) {
      setGuardando(false);
      setError(error?.code === "23505" ? "Ya existe un producto con ese código." : "No se pudo guardar el producto. Revisa los datos.");
      return;
    }
    const cant = Number(form.cantidad) || 0;
    if (cant > 0) {
      const { data: bod } = await supabase.from("bodegas").select("id").eq("empresa_id", activa.empresa_id).eq("activo", true)
        .order("es_principal", { ascending: false }).limit(1).maybeSingle();
      const { error: em } = bod ? await supabase.from("movimientos_inventario").insert({
        empresa_id: activa.empresa_id, bodega_id: bod.id, producto_id: guardado.id, cantidad: cant,
        tipo: form.id ? "ajuste_entrada" : "inventario_inicial",
        costo_unitario: form.costo.trim() !== "" ? Number(form.costo) : null,
        lote: form.maneja_vencimiento ? (form.lote.trim() || `L${form.vence.replaceAll("-", "")}`) : (form.lote.trim() || null),
        fecha_vencimiento: form.maneja_vencimiento ? form.vence : null,
        documento_tipo: "ajuste", notas: form.id ? "Entrada desde Productos" : "Inventario inicial",
      }) : { error: { message: "No hay bodega" } };
      if (em) {
        setGuardando(false);
        setError("El producto se guardó, pero la cantidad no se pudo cargar al inventario. Revisa la fecha de vencimiento y el lote.");
        setForm({ ...form, id: guardado.id });
        cargar();
        return;
      }
    }
    if (form.precio.trim() !== "" && Number(form.precio) !== precios[guardado.id]) {
      const { error: ep } = await supabase.rpc("fijar_precio_general", { p_producto: guardado.id, p_precio: Number(form.precio) });
      if (ep) {
        setGuardando(false);
        setError("El producto se guardó, pero el precio de venta no. Revisa el valor e intenta de nuevo.");
        setForm({ ...form, id: guardado.id });
        cargar();
        return;
      }
    }
    if (foto) {
      try {
        const ruta = `${activa.empresa_id}/${guardado.id}/${Date.now()}.webp`;
        const { error: e1 } = await supabase.storage.from("productos").upload(ruta, await comprimir(foto.archivo), { contentType: "image/webp" });
        if (e1) throw e1;
        await supabase.from("productos").update({ foto_path: ruta }).eq("id", guardado.id);
        if (form.foto_path) await supabase.storage.from("productos").remove([form.foto_path]);
      } catch {
        setGuardando(false);
        setError("El producto se guardó, pero la foto no se pudo subir. Intenta con otra imagen (JPG, PNG o WebP).");
        setForm({ ...form, id: guardado.id });
        cargar();
        return;
      }
    }
    setGuardando(false);
    setFoto(null);
    setAviso(form.id ? "Cambios guardados." : `Producto "${datos.nombre}" guardado.`);
    setForm(null);
    cargar();
    window.setTimeout(() => setAviso(null), 4000);
  }

  const campo = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 outline-none focus:border-[#1E6FE8] focus:ring-4 focus:ring-[#1E6FE8]/15";
  const etiqueta = "block text-sm font-medium text-slate-700";
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    form && setForm({ ...form, [k]: e.target.value });

  return (
    <Marco titulo="Productos">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input placeholder="Buscar por nombre, código o código de barras"
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 sm:max-w-md" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <div className="flex items-center gap-3">
        <div className="flex rounded-xl border border-slate-300 bg-white p-1 text-sm" role="group" aria-label="Vista">
          {(["tarjetas", "lista"] as const).map((v) => (
            <button key={v} onClick={() => setVista(v)} aria-pressed={vista === v}
              className={`rounded-lg px-3 py-1.5 capitalize ${vista === v ? "bg-[#030E22] text-white" : "text-slate-600 hover:bg-slate-100"}`}>{v}</button>
          ))}
        </div>
        {puedeEditar && (
          <button onClick={() => abrir()} className="rounded-xl bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] px-5 py-2.5 font-semibold text-white shadow hover:brightness-110">
            + Nuevo producto
          </button>
        )}
        </div>
      </div>

      {aviso && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{aviso}</div>}

      {vista === "tarjetas" && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {lista.map((p) => {
            const st = stock[p.id] ?? { cantidad: 0, vence: null, vencido: 0 };
            const nivel = st.cantidad <= 0 ? "agotado" : st.cantidad <= Number(p.stock_minimo) ? "bajo" : "ok";
            const dias = st.vence ? Math.round((new Date(st.vence + "T12:00:00").getTime() - new Date(hoyBogota() + "T12:00:00").getTime()) / 86400000) : null;
            return (
            <button key={p.id} type="button" onClick={() => puedeEditar && abrir(p)} disabled={!puedeEditar}
              className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition ${puedeEditar ? "hover:-translate-y-0.5 hover:border-[#1E6FE8]/50 hover:shadow-lg" : "cursor-default"} ${p.activo ? "" : "opacity-50"}`}>
              <div className="relative aspect-[4/3] w-full bg-white">
                {p.foto_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fotoUrl(p.foto_path)!} alt={p.nombre} loading="lazy" className="h-full w-full object-contain p-4 transition group-hover:scale-105" />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-slate-400">
                    <span className="text-4xl font-bold text-slate-300">{p.nombre.slice(0, 2).toUpperCase()}</span>
                    <span className="mt-1 text-xs">Sin foto</span>
                  </div>
                )}
                {p.categorias?.nombre && (
                  <span className="absolute left-3 top-3 rounded-full bg-[#030E22]/80 px-2.5 py-0.5 text-[11px] font-medium text-white">{p.categorias.nombre}</span>
                )}
                <span className={`absolute right-3 top-3 flex flex-col items-center rounded-xl px-3 py-1.5 leading-none text-white shadow-lg ${nivel === "agotado" ? "bg-red-600" : nivel === "bajo" ? "bg-amber-500" : "bg-emerald-600"}`}>
                  {nivel === "agotado" ? (
                    <span className="py-1 text-xs font-bold uppercase">Agotado</span>
                  ) : (
                    <>
                      <span className="text-xl font-extrabold">{fmtNumero(st.cantidad)}</span>
                      <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wide">{nivel === "bajo" ? "Stock bajo" : "Disponibles"}</span>
                    </>
                  )}
                </span>
                {!p.activo && <span className="absolute bottom-3 right-3 rounded-full bg-slate-500 px-2 py-0.5 text-[11px] text-white">Inactivo</span>}
              </div>
              <div className="flex flex-1 flex-col border-t border-slate-100 p-4">
                <span className="font-mono text-[11px] text-slate-400">{p.codigo}</span>
                <span className="line-clamp-2 font-semibold leading-snug text-slate-900">{p.nombre}</span>
                {p.presentacion && <span className="mt-0.5 line-clamp-1 text-xs text-slate-500">{p.presentacion}</span>}
                <div className={`mt-2 text-xl font-bold ${precios[p.id] != null ? "text-[#030E22]" : "text-sm font-medium text-amber-600"}`}>
                  {precios[p.id] != null ? fmtPesos(precios[p.id]) : "Sin precio de venta"}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-100 pt-3 text-xs">
                  <div><dt className="text-slate-400">Unidad</dt><dd className="font-medium capitalize text-slate-700">{p.unidad_venta.replace("_", " ")}{p.unidades_por_empaque > 1 && ` × ${p.unidades_por_empaque}`}</dd></div>
                  <div><dt className="text-slate-400">Impuestos</dt><dd className="font-medium text-slate-700">IVA {fmtNumero(p.iva_porcentaje)}%{Number(p.impuesto_consumo) > 0 && ` + ${fmtPesos(p.impuesto_consumo)}`}</dd></div>
                  <div><dt className="text-slate-400">Stock mínimo</dt><dd className="font-medium text-slate-700">{fmtNumero(p.stock_minimo)}</dd></div>
                  <div>
                    <dt className="text-slate-400">Próximo vencimiento</dt>
                    <dd className={`font-medium ${!p.maneja_vencimiento || dias == null ? "text-slate-500" : dias <= 7 ? "text-red-600" : dias <= p.dias_alerta_vencimiento ? "text-amber-600" : "text-slate-700"}`}>
                      {!p.maneja_vencimiento ? "No aplica" : st.vence ? `${fmtFecha(st.vence)} (${dias} d)` : "—"}
                    </dd>
                  </div>
                </dl>
                {st.vencido > 0 && <div className="mt-2 rounded-lg bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700">{fmtNumero(st.vencido)} unidades vencidas (no se venden)</div>}
              </div>
            </button>
            );
          })}
          {lista.length === 0 && <p className="col-span-full rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">No hay productos. {puedeEditar && "Usa \"Nuevo producto\" para crear el primero."}</p>}
        </div>
      )}

      {vista === "lista" && (
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600"><tr>
            <th className="p-3">Código</th><th className="p-3">Producto</th><th className="p-3">Categoría</th><th className="p-3">Unidad</th>
            <th className="p-3 text-right">Disponible</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">IVA</th><th className="p-3 text-right">Mínimo</th><th className="p-3">Vencimiento</th><th className="p-3">Estado</th>
          </tr></thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id} onClick={() => puedeEditar && abrir(p)} className={`border-t border-slate-100 ${puedeEditar ? "cursor-pointer hover:bg-slate-50" : ""} ${p.activo ? "" : "opacity-50"}`}>
                <td className="p-3 font-mono">{p.codigo}</td>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    {p.foto_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fotoUrl(p.foto_path)!} alt="" className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5" />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">Sin foto</span>
                    )}
                    <span className="font-medium text-slate-900">{p.nombre}<span className="block text-xs font-normal text-slate-500">{p.presentacion}</span></span>
                  </div>
                </td>
                <td className="p-3">{p.categorias?.nombre ?? "—"}</td>
                <td className="p-3">{p.unidad_venta}{p.unidades_por_empaque > 1 && ` × ${p.unidades_por_empaque}`}</td>
                <td className={`p-3 text-right font-semibold ${(stock[p.id]?.cantidad ?? 0) <= 0 ? "text-red-600" : (stock[p.id]?.cantidad ?? 0) <= Number(p.stock_minimo) ? "text-amber-600" : "text-emerald-700"}`}>{fmtNumero(stock[p.id]?.cantidad ?? 0)}</td>
                <td className="p-3 text-right font-medium">{precios[p.id] != null ? `$ ${fmtNumero(precios[p.id])}` : "—"}</td>
                <td className="p-3 text-right">{fmtNumero(p.iva_porcentaje)}%</td>
                <td className="p-3 text-right">{fmtNumero(p.stock_minimo)}</td>
                <td className="p-3">{p.maneja_vencimiento ? `Aviso ${p.dias_alerta_vencimiento} días` : "No aplica"}</td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${p.activo ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{p.activo ? "Activo" : "Inactivo"}</span></td>
              </tr>
            ))}
            {lista.length === 0 && <tr><td colSpan={10} className="p-8 text-center text-slate-500">No hay productos. {puedeEditar && "Usa \"Nuevo producto\" para crear el primero."}</td></tr>}
          </tbody>
        </table>
      </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#030E22]/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setForm(null)}>
          <form onSubmit={guardar} onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">{form.id ? "Editar producto" : "Nuevo producto"}</h2>
              <button type="button" onClick={() => setForm(null)} aria-label="Cerrar" className="rounded-lg px-2 text-2xl leading-none text-slate-400 hover:text-slate-700">×</button>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex items-center gap-4 sm:col-span-2 lg:col-span-3">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50">
                  {foto || form.foto_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={foto?.vista ?? fotoUrl(form.foto_path)!} alt="Foto del producto" className="h-full w-full bg-white object-contain p-1" />
                  ) : (
                    <span className="px-2 text-center text-xs text-slate-400">Sin foto</span>
                  )}
                </div>
                <div>
                  <label className="inline-flex cursor-pointer items-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    {foto || form.foto_path ? "Cambiar foto" : "Subir foto"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) setFoto({ archivo: f, vista: URL.createObjectURL(f) }); }} />
                  </label>
                  <p className="mt-1.5 text-xs text-slate-500">JPG, PNG o WebP. Desde el celular puedes elegirla de la galería o tomarla con la cámara.</p>
                </div>
              </div>
              <label className={etiqueta}>Código *<input required className={campo} value={form.codigo} onChange={set("codigo")} /></label>
              <label className={`${etiqueta} lg:col-span-2`}>Nombre *<input required className={campo} value={form.nombre} onChange={set("nombre")} placeholder="Gaseosa cola 350 ml" /></label>
              <label className={etiqueta}>Presentación<input className={campo} value={form.presentacion} onChange={set("presentacion")} placeholder="Botella vidrio 350 ml" /></label>
              <label className={etiqueta}>
                <span className="flex justify-between">Categoría <button type="button" onClick={() => nuevaOpcion("categorias")} className="text-xs text-[#1E6FE8] hover:underline">+ Nueva</button></span>
                <select className={campo} value={form.categoria_id} onChange={set("categoria_id")}>
                  <option value="">Sin categoría</option>
                  {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </label>
              <label className={etiqueta}>
                <span className="flex justify-between">Marca <button type="button" onClick={() => nuevaOpcion("marcas")} className="text-xs text-[#1E6FE8] hover:underline">+ Nueva</button></span>
                <select className={campo} value={form.marca_id} onChange={set("marca_id")}>
                  <option value="">Sin marca</option>
                  {marcas.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
              </label>
              <label className={etiqueta}>Código de barras<input className={campo} value={form.codigo_barras} onChange={set("codigo_barras")} /></label>
              <label className={etiqueta}>Unidad de venta
                <select className={campo} value={form.unidad_venta} onChange={set("unidad_venta")}>
                  {UNIDADES.map((u) => <option key={u} value={u}>{u.replace("_", " ")}</option>)}
                </select>
              </label>
              <label className={etiqueta}>Unidades por empaque<input type="number" min="1" className={campo} value={form.unidades_por_empaque} onChange={set("unidades_por_empaque")} /></label>
              <label className={etiqueta}>Precio de venta ($, antes de IVA)<input type="number" min="0" step="1" className={campo} value={form.precio} onChange={set("precio")} placeholder="0" /></label>
              <label className={etiqueta}>IVA %<input type="number" min="0" step="0.01" className={campo} value={form.iva_porcentaje} onChange={set("iva_porcentaje")} /></label>
              <label className={etiqueta}>Imp. al consumo ($/unidad)<input type="number" min="0" step="0.01" className={campo} value={form.impuesto_consumo} onChange={set("impuesto_consumo")} /></label>
              <label className={etiqueta}>Stock mínimo<input type="number" min="0" className={campo} value={form.stock_minimo} onChange={set("stock_minimo")} /></label>
              <label className={etiqueta}>Avisar vencimiento (días antes)<input type="number" min="0" disabled={!form.maneja_vencimiento} className={`${campo} disabled:bg-slate-100`} value={form.dias_alerta_vencimiento} onChange={set("dias_alerta_vencimiento")} /></label>
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2 lg:col-span-1 lg:pt-7">
                <input type="checkbox" className="h-4 w-4" checked={form.maneja_vencimiento} onChange={(e) => setForm({ ...form, maneja_vencimiento: e.target.checked })} />
                Maneja fecha de vencimiento
              </label>
              {form.id && (
                <label className="flex items-center gap-2 text-sm text-slate-700 lg:pt-7">
                  <input type="checkbox" className="h-4 w-4" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} />
                  Producto activo
                </label>
              )}
            </div>

            <div className="mx-6 mb-5 rounded-2xl border border-[#1E6FE8]/20 bg-[#1E6FE8]/[0.04] p-5">
              <h3 className="font-semibold text-slate-900">{form.id ? "Agregar existencias (lote nuevo)" : "Inventario inicial"}</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {form.id ? "Opcional. Suma unidades a la bodega principal con su fecha de vencimiento." : "Opcional. Carga las unidades que ya tienes en bodega con su fecha de vencimiento."}
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className={etiqueta}>Cantidad<input type="number" min="0" step="1" className={campo} value={form.cantidad} onChange={set("cantidad")} placeholder="0" /></label>
                <label className={etiqueta}>Fecha de vencimiento{form.maneja_vencimiento && Number(form.cantidad) > 0 && " *"}
                  <input type="date" min={hoyBogota()} disabled={!form.maneja_vencimiento} required={form.maneja_vencimiento && Number(form.cantidad) > 0}
                    className={`${campo} disabled:bg-slate-100`} value={form.vence} onChange={set("vence")} />
                </label>
                <label className={etiqueta}>Lote<input className={campo} value={form.lote} onChange={set("lote")} placeholder="Automático" /></label>
                {puedeEditar && <label className={etiqueta}>Costo unitario ($)<input type="number" min="0" step="1" className={campo} value={form.costo} onChange={set("costo")} placeholder="Opcional" /></label>}
              </div>
            </div>

            {error && <p className="mx-6 mb-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

            <div className="sticky bottom-0 flex justify-end gap-3 border-t border-slate-200 bg-white px-6 py-4">
              <button type="button" onClick={() => setForm(null)} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button disabled={guardando} className="rounded-xl bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] px-6 py-2.5 text-sm font-semibold text-white shadow hover:brightness-110 disabled:opacity-60">
                {guardando ? "Guardando…" : form.id ? "Guardar cambios" : "Guardar producto"}
              </button>
            </div>
          </form>
        </div>
      )}
    </Marco>
  );
}
