"use client";

import { useCallback, useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtPesos } from "@/lib/supabase";
import { Aviso, Modal, Vacio, btnPrimario, btnSecundario, campo, etiqueta, mensajeError } from "@/components/ui";

type Cliente = {
  id: string; tipo_documento: string; numero_documento: string; digito_verificacion: number | null; tipo_persona: string;
  razon_social: string; nombre_comercial: string | null; responsable_iva: boolean; email_facturacion: string | null;
  telefono: string | null; direccion: string | null; barrio: string | null; ciudad: string | null; departamento: string | null;
  zona_id: string | null; cupo_credito: number; plazo_dias: number; notas: string | null; activo: boolean;
};
type Opcion = { id: string; nombre: string };
const CONSUMIDOR_FINAL = "222222222222";
const COLS = "id,tipo_documento,numero_documento,digito_verificacion,tipo_persona,razon_social,nombre_comercial,responsable_iva,email_facturacion,telefono,direccion,barrio,ciudad,departamento,zona_id,cupo_credito,plazo_dias,notas,activo";
const NUEVO: Omit<Cliente, "id"> = {
  tipo_documento: "CC", numero_documento: "", digito_verificacion: null, tipo_persona: "natural", razon_social: "",
  nombre_comercial: "", responsable_iva: false, email_facturacion: "", telefono: "", direccion: "", barrio: "", ciudad: "",
  departamento: "", zona_id: null, cupo_credito: 0, plazo_dias: 0, notas: "", activo: true,
};

export default function Clientes() {
  const { activa } = useSesion();
  const gestion = !!activa && ["gerente", "administrativo"].includes(activa.rol);
  const [lista, setLista] = useState<Cliente[]>([]);
  const [saldos, setSaldos] = useState<Record<string, { saldo: number; vencido: number }>>({});
  const [zonas, setZonas] = useState<Opcion[]>([]);
  const [buscar, setBuscar] = useState("");
  const [form, setForm] = useState<(Omit<Cliente, "id"> & { id?: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (!activa) return;
    let q = supabase.from("clientes").select(COLS).eq("empresa_id", activa.empresa_id).neq("numero_documento", CONSUMIDOR_FINAL)
      .order("activo", { ascending: false }).order("razon_social").limit(500);
    const t = buscar.replace(/[,()%*]/g, " ").trim();
    if (t) q = q.or(`razon_social.ilike.%${t}%,nombre_comercial.ilike.%${t}%,numero_documento.ilike.%${t}%,telefono.ilike.%${t}%`);
    const { data } = await q;
    setLista((data ?? []) as Cliente[]);
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
    const { data: fs } = await supabase.from("facturas").select("cliente_id,saldo,fecha_vencimiento")
      .eq("empresa_id", activa.empresa_id).eq("estado", "emitida").gt("saldo", 0).limit(2000);
    const s: Record<string, { saldo: number; vencido: number }> = {};
    for (const f of fs ?? []) {
      const x = (s[f.cliente_id] ??= { saldo: 0, vencido: 0 });
      x.saldo += Number(f.saldo);
      if (f.fecha_vencimiento && f.fecha_vencimiento < hoy) x.vencido += Number(f.saldo);
    }
    setSaldos(s);
  }, [activa, buscar]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    if (!activa) return;
    supabase.from("zonas").select("id,nombre").eq("empresa_id", activa.empresa_id).eq("activo", true).order("nombre")
      .then(({ data }) => setZonas(data ?? []));
  }, [activa]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!activa || !form) return;
    setGuardando(true); setError(null);
    const { id, ...resto } = form;
    const datos = {
      ...resto,
      numero_documento: resto.numero_documento.trim(), razon_social: resto.razon_social.trim(),
      tipo_persona: resto.tipo_documento === "NIT" ? "juridica" : resto.tipo_persona,
      digito_verificacion: resto.digito_verificacion === null || String(resto.digito_verificacion) === "" ? null : Number(resto.digito_verificacion),
      cupo_credito: Number(resto.cupo_credito) || 0, plazo_dias: Number(resto.plazo_dias) || 0,
      nombre_comercial: resto.nombre_comercial?.trim() || null, email_facturacion: resto.email_facturacion?.trim() || null,
      telefono: resto.telefono?.trim() || null, direccion: resto.direccion?.trim() || null, barrio: resto.barrio?.trim() || null,
      ciudad: resto.ciudad?.trim() || null, departamento: resto.departamento?.trim() || null, notas: resto.notas?.trim() || null,
      zona_id: resto.zona_id || null,
    };
    const { error } = id
      ? await supabase.from("clientes").update(datos).eq("id", id)
      : await supabase.from("clientes").insert({ ...datos, empresa_id: activa.empresa_id });
    setGuardando(false);
    if (error) { setError(mensajeError(error, "No se pudo guardar el cliente.")); return; }
    setAviso(id ? "Cliente actualizado." : `Cliente "${datos.razon_social}" creado.`);
    setForm(null); cargar();
    window.setTimeout(() => setAviso(null), 4000);
  }

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    form && setForm({ ...form, [k]: e.target.value });

  return (
    <Marco titulo="Clientes">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input placeholder="Buscar por nombre, documento o teléfono" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 sm:max-w-md"
          value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <button onClick={() => { setError(null); setForm({ ...NUEVO }); }} className={btnPrimario}>+ Nuevo cliente</button>
      </div>
      {aviso && <div className="mb-4"><Aviso tipo="ok">{aviso}</Aviso></div>}

      {lista.length === 0 ? <Vacio>No hay clientes todavía. Usa &quot;Nuevo cliente&quot; para crear el primero.</Vacio> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((c) => {
            const s = saldos[c.id];
            return (
              <button key={c.id} type="button" onClick={() => { setError(null); setForm({ ...NUEVO, ...c }); }}
                className={`flex flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#1E6FE8]/50 hover:shadow-lg ${c.activo ? "" : "opacity-50"}`}>
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#030E22] text-sm font-bold text-white">
                    {c.razon_social.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-slate-900">{c.nombre_comercial || c.razon_social}</div>
                    {c.nombre_comercial && <div className="truncate text-xs text-slate-500">{c.razon_social}</div>}
                    <div className="text-xs text-slate-500">{c.tipo_documento} {c.numero_documento}{c.digito_verificacion != null && `-${c.digito_verificacion}`}</div>
                  </div>
                  {!c.activo && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] text-slate-600">Inactivo</span>}
                </div>
                <div className="mt-3 space-y-0.5 text-xs text-slate-600">
                  {c.telefono && <div>Tel. {c.telefono}</div>}
                  {(c.direccion || c.ciudad) && <div className="truncate">{[c.direccion, c.barrio, c.ciudad].filter(Boolean).join(", ")}</div>}
                </div>
                <div className="mt-auto grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div><div className="text-slate-400">Cupo</div><div className="font-semibold text-slate-800">{Number(c.cupo_credito) > 0 ? fmtPesos(c.cupo_credito) : "Contado"}</div></div>
                  <div><div className="text-slate-400">Debe</div><div className="font-semibold text-slate-800">{fmtPesos(s?.saldo ?? 0)}</div></div>
                  <div><div className="text-slate-400">Vencido</div><div className={`font-semibold ${s?.vencido ? "text-red-600" : "text-slate-800"}`}>{fmtPesos(s?.vencido ?? 0)}</div></div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {form && (
        <Modal titulo={form.id ? "Editar cliente" : "Nuevo cliente"} onCerrar={() => setForm(null)} onSubmit={guardar}
          pie={<>
            <button type="button" onClick={() => setForm(null)} className={btnSecundario}>Cancelar</button>
            <button disabled={guardando} className={btnPrimario}>{guardando ? "Guardando…" : form.id ? "Guardar cambios" : "Guardar cliente"}</button>
          </>}>
          <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
            <label className={etiqueta}>Tipo de documento
              <select className={campo} value={form.tipo_documento} onChange={set("tipo_documento")}>
                {[["CC", "Cédula"], ["NIT", "NIT"], ["CE", "Cédula de extranjería"], ["PAS", "Pasaporte"], ["TI", "Tarjeta de identidad"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <label className={etiqueta}>Número *<input required className={campo} value={form.numero_documento} onChange={set("numero_documento")} /></label>
            {form.tipo_documento === "NIT" && <label className={etiqueta}>Dígito de verificación<input type="number" min="0" max="9" className={campo} value={form.digito_verificacion ?? ""} onChange={set("digito_verificacion")} /></label>}
            <label className={`${etiqueta} sm:col-span-2`}>Nombre o razón social *<input required className={campo} value={form.razon_social} onChange={set("razon_social")} /></label>
            <label className={etiqueta}>Nombre del negocio<input className={campo} value={form.nombre_comercial ?? ""} onChange={set("nombre_comercial")} placeholder="Tienda La Esquina" /></label>
            <label className={etiqueta}>Teléfono<input className={campo} value={form.telefono ?? ""} onChange={set("telefono")} /></label>
            <label className={etiqueta}>Correo para facturas<input type="email" className={campo} value={form.email_facturacion ?? ""} onChange={set("email_facturacion")} /></label>
            <label className={etiqueta}>Zona / ruta
              <select className={campo} value={form.zona_id ?? ""} onChange={set("zona_id")}>
                <option value="">Sin zona</option>
                {zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
              </select>
            </label>
            <label className={`${etiqueta} sm:col-span-2`}>Dirección<input className={campo} value={form.direccion ?? ""} onChange={set("direccion")} /></label>
            <label className={etiqueta}>Barrio<input className={campo} value={form.barrio ?? ""} onChange={set("barrio")} /></label>
            <label className={etiqueta}>Ciudad<input className={campo} value={form.ciudad ?? ""} onChange={set("ciudad")} /></label>
            <label className={etiqueta}>Departamento<input className={campo} value={form.departamento ?? ""} onChange={set("departamento")} /></label>
            <label className="flex items-center gap-2 text-sm text-slate-700 lg:pt-7">
              <input type="checkbox" className="h-4 w-4" checked={form.responsable_iva} onChange={(e) => setForm({ ...form, responsable_iva: e.target.checked })} /> Responsable de IVA
            </label>
            <label className={etiqueta}>Cupo de crédito ($)<input type="number" min="0" disabled={!gestion} className={campo} value={form.cupo_credito} onChange={set("cupo_credito")} /></label>
            <label className={etiqueta}>Plazo (días)<input type="number" min="0" disabled={!gestion} className={campo} value={form.plazo_dias} onChange={set("plazo_dias")} /></label>
            {!gestion && <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-1 lg:pt-7">El cupo y el plazo los asigna gerencia o administración.</p>}
            <label className={`${etiqueta} sm:col-span-2 lg:col-span-3`}>Notas<textarea rows={2} className={campo} value={form.notas ?? ""} onChange={set("notas")} /></label>
            {form.id && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} /> Cliente activo
              </label>
            )}
          </div>
          {error && <div className="mx-6 mb-4"><Aviso tipo="error">{error}</Aviso></div>}
        </Modal>
      )}
    </Marco>
  );
}
