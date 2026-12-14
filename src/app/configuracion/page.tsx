"use client";

import { useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, MINUTOS_INACTIVIDAD_DEFECTO } from "@/lib/supabase";

const OPCIONES_MINUTOS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 240];

type Empresa = {
  razon_social: string; nit: string; nombre_comercial: string | null; email: string | null;
  telefono: string | null; direccion: string | null; ciudad: string | null;
  configuracion: Record<string, unknown> | null;
};

export default function Configuracion() {
  const { activa, recargar } = useSesion();
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [minutos, setMinutos] = useState(MINUTOS_INACTIVIDAD_DEFECTO);
  const [estado, setEstado] = useState<"" | "guardando" | "ok" | "error">("");

  useEffect(() => {
    if (!activa) return;
    supabase.from("empresas")
      .select("razon_social,nit,nombre_comercial,email,telefono,direccion,ciudad,configuracion")
      .eq("id", activa.empresa_id).single()
      .then(({ data }) => {
        if (!data) return;
        setEmpresa(data as Empresa);
        setMinutos(Number((data as Empresa).configuracion?.minutos_inactividad) || MINUTOS_INACTIVIDAD_DEFECTO);
      });
  }, [activa]);

  if (activa && activa.rol !== "gerente") {
    return <Marco titulo="Configuración"><p className="text-slate-600">Solo la gerencia puede cambiar la configuración.</p></Marco>;
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!activa || !empresa) return;
    setEstado("guardando");
    const { error } = await supabase.from("empresas").update({
      nombre_comercial: empresa.nombre_comercial || null,
      email: empresa.email || null,
      telefono: empresa.telefono || null,
      direccion: empresa.direccion || null,
      ciudad: empresa.ciudad || null,
      configuracion: { ...(empresa.configuracion ?? {}), minutos_inactividad: minutos },
    }).eq("id", activa.empresa_id);
    if (error) { setEstado("error"); return; }
    await recargar();
    setEstado("ok");
  }

  const campo = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 outline-none focus:border-[#1E6FE8] focus:ring-4 focus:ring-[#1E6FE8]/15";
  const set = (k: keyof Empresa) => (e: React.ChangeEvent<HTMLInputElement>) => empresa && setEmpresa({ ...empresa, [k]: e.target.value });

  return (
    <Marco titulo="Configuración">
      {!empresa ? <p className="text-slate-500">Cargando…</p> : (
        <form onSubmit={guardar} className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Datos de la empresa</h2>
            <p className="mb-4 text-sm text-slate-500">{empresa.razon_social} · NIT {empresa.nit}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">Nombre comercial<input className={campo} value={empresa.nombre_comercial ?? ""} onChange={set("nombre_comercial")} /></label>
              <label className="text-sm font-medium text-slate-700">Correo<input type="email" className={campo} value={empresa.email ?? ""} onChange={set("email")} /></label>
              <label className="text-sm font-medium text-slate-700">Teléfono<input className={campo} value={empresa.telefono ?? ""} onChange={set("telefono")} /></label>
              <label className="text-sm font-medium text-slate-700">Dirección<input className={campo} value={empresa.direccion ?? ""} onChange={set("direccion")} /></label>
              <label className="text-sm font-medium text-slate-700">Ciudad<input className={campo} value={empresa.ciudad ?? ""} onChange={set("ciudad")} /></label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Seguridad</h2>
            <p className="mb-4 text-sm text-slate-500">Aplica a todos los usuarios de esta empresa.</p>
            <label className="text-sm font-medium text-slate-700">
              Cerrar la sesión después de
              <select className={campo} value={minutos} onChange={(e) => setMinutos(Number(e.target.value))}>
                {OPCIONES_MINUTOS.map((m) => (
                  <option key={m} value={m}>{m < 60 ? `${m} minutos` : `${m / 60} hora${m > 60 ? "s" : ""}`} sin actividad</option>
                ))}
              </select>
            </label>
            <p className="mt-3 text-xs text-slate-500">Un minuto antes se muestra un aviso para seguir conectado.</p>
          </section>

          <div className="flex items-center gap-4 lg:col-span-2">
            <button disabled={estado === "guardando"} className="rounded-xl bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] px-6 py-2.5 font-semibold text-white shadow hover:brightness-110 disabled:opacity-60">
              {estado === "guardando" ? "Guardando…" : "Guardar cambios"}
            </button>
            {estado === "ok" && <span className="text-sm text-emerald-700">Cambios guardados.</span>}
            {estado === "error" && <span className="text-sm text-red-700">No se pudo guardar. Intenta de nuevo.</span>}
          </div>
        </form>
      )}
    </Marco>
  );
}
