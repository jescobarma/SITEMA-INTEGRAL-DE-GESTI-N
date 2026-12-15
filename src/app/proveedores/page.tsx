"use client";

import { useCallback, useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtPesos } from "@/lib/supabase";
import { Aviso, Modal, Vacio, btnPrimario, btnSecundario, campo, etiqueta, mensajeError } from "@/components/ui";

type Proveedor = {
  id: string; tipo_documento: string; numero_documento: string; digito_verificacion: number | null; razon_social: string;
  contacto_nombre: string | null; email: string | null; telefono: string | null; direccion: string | null; ciudad: string | null;
  plazo_dias: number; notas: string | null; activo: boolean;
};
const COLS = "id,tipo_documento,numero_documento,digito_verificacion,razon_social,contacto_nombre,email,telefono,direccion,ciudad,plazo_dias,notas,activo";
const NUEVO: Omit<Proveedor, "id"> = {
  tipo_documento: "NIT", numero_documento: "", digito_verificacion: null, razon_social: "", contacto_nombre: "", email: "",
  telefono: "", direccion: "", ciudad: "", plazo_dias: 30, notas: "", activo: true,
};

export default function Proveedores() {
  const { activa } = useSesion();
  const gestion = !!activa && ["gerente", "administrativo"].includes(activa.rol);
  const [lista, setLista] = useState<Proveedor[]>([]);
  const [porPagar, setPorPagar] = useState<Record<string, number>>({});
  const [buscar, setBuscar] = useState("");
  const [form, setForm] = useState<(Omit<Proveedor, "id"> & { id?: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (!activa) return;
    let q = supabase.from("proveedores").select(COLS).eq("empresa_id", activa.empresa_id)
      .order("activo", { ascending: false }).order("razon_social").limit(500);
    const t = buscar.replace(/[,()%*]/g, " ").trim();
    if (t) q = q.or(`razon_social.ilike.%${t}%,numero_documento.ilike.%${t}%,contacto_nombre.ilike.%${t}%`);
    const { data } = await q;
    setLista((data ?? []) as Proveedor[]);
    const { data: cs } = await supabase.from("compras").select("proveedor_id,saldo")
      .eq("empresa_id", activa.empresa_id).eq("estado", "registrada").gt("saldo", 0).limit(2000);
    const s: Record<string, number> = {};
    for (const c of cs ?? []) s[c.proveedor_id] = (s[c.proveedor_id] ?? 0) + Number(c.saldo);
    setPorPagar(s);
  }, [activa, buscar]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!activa || !form) return;
    setGuardando(true); setError(null);
    const { id, ...r } = form;
    const datos = {
      ...r, numero_documento: r.numero_documento.trim(), razon_social: r.razon_social.trim(),
      digito_verificacion: r.digito_verificacion === null || String(r.digito_verificacion) === "" ? null : Number(r.digito_verificacion),
      plazo_dias: Number(r.plazo_dias) || 0, contacto_nombre: r.contacto_nombre?.trim() || null, email: r.email?.trim() || null,
      telefono: r.telefono?.trim() || null, direccion: r.direccion?.trim() || null, ciudad: r.ciudad?.trim() || null, notas: r.notas?.trim() || null,
    };
    const { error } = id
      ? await supabase.from("proveedores").update(datos).eq("id", id)
      : await supabase.from("proveedores").insert({ ...datos, empresa_id: activa.empresa_id });
    setGuardando(false);
    if (error) { setError(mensajeError(error, "No se pudo guardar el proveedor.")); return; }
    setAviso(id ? "Proveedor actualizado." : `Proveedor "${datos.razon_social}" creado.`);
    setForm(null); cargar();
    window.setTimeout(() => setAviso(null), 4000);
  }

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    form && setForm({ ...form, [k]: e.target.value });

  return (
    <Marco titulo="Proveedores">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input placeholder="Buscar por nombre, NIT o contacto" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 sm:max-w-md"
          value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        {gestion && <button onClick={() => { setError(null); setForm({ ...NUEVO }); }} className={btnPrimario}>+ Nuevo proveedor</button>}
      </div>
      {aviso && <div className="mb-4"><Aviso tipo="ok">{aviso}</Aviso></div>}

      {lista.length === 0 ? <Vacio>No hay proveedores todavía.</Vacio> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((p) => (
            <button key={p.id} type="button" disabled={!gestion} onClick={() => { setError(null); setForm({ ...NUEVO, ...p }); }}
              className={`flex flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition ${gestion ? "hover:-translate-y-0.5 hover:border-[#1E6FE8]/50 hover:shadow-lg" : "cursor-default"} ${p.activo ? "" : "opacity-50"}`}>
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D9A42B] to-amber-600 text-sm font-bold text-white">
                  {p.razon_social.split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-slate-900">{p.razon_social}</div>
                  <div className="text-xs text-slate-500">{p.tipo_documento} {p.numero_documento}{p.digito_verificacion != null && `-${p.digito_verificacion}`}</div>
                </div>
              </div>
              <div className="mt-3 space-y-0.5 text-xs text-slate-600">
                {p.contacto_nombre && <div>Contacto: {p.contacto_nombre}</div>}
                {p.telefono && <div>Tel. {p.telefono}</div>}
                {p.email && <div className="truncate">{p.email}</div>}
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                <div><div className="text-slate-400">Plazo de pago</div><div className="font-semibold text-slate-800">{p.plazo_dias} días</div></div>
                {gestion && <div><div className="text-slate-400">Le debemos</div><div className={`font-semibold ${porPagar[p.id] ? "text-amber-600" : "text-slate-800"}`}>{fmtPesos(porPagar[p.id] ?? 0)}</div></div>}
              </div>
            </button>
          ))}
        </div>
      )}

      {form && (
        <Modal titulo={form.id ? "Editar proveedor" : "Nuevo proveedor"} onCerrar={() => setForm(null)} onSubmit={guardar}
          pie={<>
            <button type="button" onClick={() => setForm(null)} className={btnSecundario}>Cancelar</button>
            <button disabled={guardando} className={btnPrimario}>{guardando ? "Guardando…" : form.id ? "Guardar cambios" : "Guardar proveedor"}</button>
          </>}>
          <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
            <label className={etiqueta}>Tipo de documento
              <select className={campo} value={form.tipo_documento} onChange={set("tipo_documento")}>
                {[["NIT", "NIT"], ["CC", "Cédula"], ["CE", "Cédula de extranjería"], ["NIT_EXT", "NIT extranjero"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <label className={etiqueta}>Número *<input required className={campo} value={form.numero_documento} onChange={set("numero_documento")} /></label>
            <label className={etiqueta}>Dígito de verificación<input type="number" min="0" max="9" className={campo} value={form.digito_verificacion ?? ""} onChange={set("digito_verificacion")} /></label>
            <label className={`${etiqueta} sm:col-span-2`}>Razón social *<input required className={campo} value={form.razon_social} onChange={set("razon_social")} /></label>
            <label className={etiqueta}>Plazo de pago (días)<input type="number" min="0" className={campo} value={form.plazo_dias} onChange={set("plazo_dias")} /></label>
            <label className={etiqueta}>Persona de contacto<input className={campo} value={form.contacto_nombre ?? ""} onChange={set("contacto_nombre")} /></label>
            <label className={etiqueta}>Teléfono<input className={campo} value={form.telefono ?? ""} onChange={set("telefono")} /></label>
            <label className={etiqueta}>Correo<input type="email" className={campo} value={form.email ?? ""} onChange={set("email")} /></label>
            <label className={`${etiqueta} sm:col-span-2`}>Dirección<input className={campo} value={form.direccion ?? ""} onChange={set("direccion")} /></label>
            <label className={etiqueta}>Ciudad<input className={campo} value={form.ciudad ?? ""} onChange={set("ciudad")} /></label>
            <label className={`${etiqueta} sm:col-span-2 lg:col-span-3`}>Notas<textarea rows={2} className={campo} value={form.notas ?? ""} onChange={set("notas")} /></label>
            {form.id && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} /> Proveedor activo
              </label>
            )}
          </div>
          {error && <div className="mx-6 mb-4"><Aviso tipo="error">{error}</Aviso></div>}
        </Modal>
      )}
    </Marco>
  );
}
