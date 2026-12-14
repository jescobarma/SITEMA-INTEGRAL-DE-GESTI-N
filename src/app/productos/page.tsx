"use client";

import { useCallback, useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtNumero } from "@/lib/supabase";

type Producto = {
  id: string; codigo: string; nombre: string; presentacion: string | null;
  unidad_venta: string; iva_porcentaje: number; stock_minimo: number;
  maneja_vencimiento: boolean; dias_alerta_vencimiento: number; activo: boolean;
};

const VACIO = { codigo: "", nombre: "", presentacion: "", unidad_venta: "unidad", iva_porcentaje: "19", stock_minimo: "0", dias_alerta_vencimiento: "30", maneja_vencimiento: true };

export default function Productos() {
  const { activa } = useSesion();
  const [lista, setLista] = useState<Producto[]>([]);
  const [buscar, setBuscar] = useState("");
  const [form, setForm] = useState(VACIO);
  const [msg, setMsg] = useState<string | null>(null);
  const puedeEditar = activa && ["gerente", "administrativo"].includes(activa.rol);

  const cargar = useCallback(async () => {
    if (!activa) return;
    let q = supabase.from("productos")
      .select("id,codigo,nombre,presentacion,unidad_venta,iva_porcentaje,stock_minimo,maneja_vencimiento,dias_alerta_vencimiento,activo")
      .eq("empresa_id", activa.empresa_id).order("nombre").limit(200);
    const termino = buscar.replace(/[,()%*]/g, " ").trim();
    if (termino) q = q.or(`nombre.ilike.%${termino}%,codigo.ilike.%${termino}%`);
    const { data } = await q;
    setLista((data ?? []) as Producto[]);
  }, [activa, buscar]);

  // Carga de datos asíncrona al cambiar la empresa o el filtro
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    if (!activa) return;
    const { error } = await supabase.from("productos").insert({
      empresa_id: activa.empresa_id,
      codigo: form.codigo.trim(),
      nombre: form.nombre.trim(),
      presentacion: form.presentacion || null,
      unidad_venta: form.unidad_venta,
      iva_porcentaje: Number(form.iva_porcentaje),
      stock_minimo: Number(form.stock_minimo),
      maneja_vencimiento: form.maneja_vencimiento,
      dias_alerta_vencimiento: Number(form.dias_alerta_vencimiento),
    });
    if (error) setMsg(error.code === "23505" ? "Ya existe un producto con ese código." : error.message);
    else { setMsg("Producto creado."); setForm(VACIO); cargar(); }
  }

  const campo = "mt-1 w-full rounded-lg border px-3 py-2";

  return (
    <Marco titulo="Productos">
      {puedeEditar && (
        <form onSubmit={crear} className="mb-6 grid grid-cols-1 gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">Código<input required className={campo} value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} /></label>
          <label className="text-sm lg:col-span-2">Nombre<input required className={campo} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></label>
          <label className="text-sm">Presentación<input className={campo} placeholder="Botella 350 ml" value={form.presentacion} onChange={(e) => setForm({ ...form, presentacion: e.target.value })} /></label>
          <label className="text-sm">Unidad de venta
            <select className={campo} value={form.unidad_venta} onChange={(e) => setForm({ ...form, unidad_venta: e.target.value })}>
              {["unidad", "paca", "caja", "canasta", "six_pack", "garrafa"].map((u) => <option key={u}>{u}</option>)}
            </select>
          </label>
          <label className="text-sm">IVA %<input type="number" min="0" className={campo} value={form.iva_porcentaje} onChange={(e) => setForm({ ...form, iva_porcentaje: e.target.value })} /></label>
          <label className="text-sm">Stock mínimo<input type="number" min="0" className={campo} value={form.stock_minimo} onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })} /></label>
          <label className="text-sm">Avisar vencimiento (días)<input type="number" min="0" className={campo} value={form.dias_alerta_vencimiento} onChange={(e) => setForm({ ...form, dias_alerta_vencimiento: e.target.value })} /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.maneja_vencimiento} onChange={(e) => setForm({ ...form, maneja_vencimiento: e.target.checked })} />Maneja fecha de vencimiento</label>
          <div className="flex items-end gap-3 lg:col-span-3">
            <button className="rounded-lg bg-slate-900 px-4 py-2 text-white">Crear producto</button>
            {msg && <span className="text-sm text-slate-600">{msg}</span>}
          </div>
        </form>
      )}
      <input placeholder="Buscar por nombre o código" className="mb-4 w-full rounded-lg border px-3 py-2 sm:w-80" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left"><tr>
            <th className="p-3">Código</th><th className="p-3">Nombre</th><th className="p-3">Unidad</th>
            <th className="p-3 text-right">IVA</th><th className="p-3 text-right">Mínimo</th><th className="p-3">Vencimiento</th>
          </tr></thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-3 font-mono">{p.codigo}</td>
                <td className="p-3">{p.nombre}<div className="text-xs text-slate-500">{p.presentacion}</div></td>
                <td className="p-3">{p.unidad_venta}</td>
                <td className="p-3 text-right">{fmtNumero(p.iva_porcentaje)}%</td>
                <td className="p-3 text-right">{fmtNumero(p.stock_minimo)}</td>
                <td className="p-3">{p.maneja_vencimiento ? `Sí, aviso ${p.dias_alerta_vencimiento} días` : "No"}</td>
              </tr>
            ))}
            {lista.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-500">No hay productos.</td></tr>}
          </tbody>
        </table>
      </div>
    </Marco>
  );
}
