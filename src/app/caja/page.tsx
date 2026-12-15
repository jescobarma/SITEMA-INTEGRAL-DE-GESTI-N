"use client";

import { useCallback, useEffect, useState } from "react";
import { Marco } from "@/components/Marco";
import { useSesion } from "@/components/Sesion";
import { supabase, fmtPesos } from "@/lib/supabase";
import { DetalleMovimiento, DetalleSesion, type Mov, type Seccion } from "@/components/DetalleCaja";
import { Aviso, Indicador, Vacio, btnPrimario, btnSecundario, campo, etiqueta, mensajeError } from "@/components/ui";

type Sesion = { id: string; usuario_id: string; miembro_id: string | null; abierta_en: string; base: number; cerrada_en: string | null; esperado: number | null; contado: number | null; diferencia: number | null };
type Resumen = { base: number; ventas_contado: number; num_ventas: number; ventas_anuladas: number; recaudos_efectivo: number; recaudos_otros: number; ingresos: number; egresos: number; pagos_proveedores: number; esperado: number };

const hora = (d: string) => new Date(d).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" });

export default function Caja() {
  const { activa, sesion } = useSesion();
  const gestion = !!activa && ["gerente", "administrativo"].includes(activa.rol);
  const [abierta, setAbierta] = useState<Sesion | null>(null);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [movs, setMovs] = useState<Mov[]>([]);
  const [historial, setHistorial] = useState<Sesion[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [cargado, setCargado] = useState(false);
  const [base, setBase] = useState("");
  const [mov, setMov] = useState({ tipo: "egreso", concepto: "", valor: "" });
  const [cierre, setCierre] = useState({ contado: "", notas: "" });
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [verMov, setVerMov] = useState<Mov | null>(null);
  const [verSesion, setVerSesion] = useState<{ id: string; seccion: Seccion; cajero: string } | null>(null);

  const cargar = useCallback(async () => {
    if (!activa || !sesion) return;
    const { data: ab } = await supabase.from("caja_sesiones").select("id,usuario_id,miembro_id,abierta_en,base,cerrada_en,esperado,contado,diferencia")
      .eq("empresa_id", activa.empresa_id).eq("usuario_id", sesion.user.id).is("cerrada_en", null).maybeSingle();
    setAbierta(ab as Sesion | null);
    if (ab) {
      const [r, m] = await Promise.all([
        supabase.rpc("resumen_caja", { p_sesion: ab.id }),
        supabase.from("caja_movimientos").select("id,tipo,concepto,valor,creado_en").eq("sesion_id", ab.id).order("creado_en", { ascending: false }),
      ]);
      setResumen(r.data as Resumen | null);
      setMovs((m.data ?? []) as Mov[]);
    }
    const { data: h } = await supabase.from("caja_sesiones").select("id,usuario_id,miembro_id,abierta_en,base,cerrada_en,esperado,contado,diferencia")
      .eq("empresa_id", activa.empresa_id).not("cerrada_en", "is", null).order("abierta_en", { ascending: false }).limit(30);
    setHistorial((h ?? []) as Sesion[]);
    const ids = [...new Set((h ?? []).map((x) => x.miembro_id).filter(Boolean))] as string[];
    if (ids.length) {
      const { data: ms } = await supabase.from("miembros").select("id,nombre").in("id", ids);
      setNombres(Object.fromEntries((ms ?? []).map((x) => [x.id, x.nombre])));
    }
    setCargado(true);
  }, [activa, sesion]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);

  const ok = (t: string) => { setAviso(t); window.setTimeout(() => setAviso(null), 5000); };

  async function abrir(e: React.FormEvent) {
    e.preventDefault();
    if (!activa) return;
    setError(null);
    const { error } = await supabase.rpc("abrir_caja", { p_empresa: activa.empresa_id, p_base: Number(base) || 0 });
    if (error) { setError(mensajeError(error, "No se pudo abrir la caja.")); return; }
    setBase(""); ok("Caja abierta. Las ventas de contado y los abonos en efectivo se suman automáticamente.");
    cargar();
  }

  async function registrarMov(e: React.FormEvent) {
    e.preventDefault();
    if (!abierta) return;
    setError(null);
    const { error } = await supabase.rpc("movimiento_caja", { p_sesion: abierta.id, p_tipo: mov.tipo, p_concepto: mov.concepto, p_valor: Number(mov.valor) });
    if (error) { setError(mensajeError(error, "No se pudo registrar el movimiento.")); return; }
    setMov({ tipo: mov.tipo, concepto: "", valor: "" }); cargar();
  }

  async function cerrar(e: React.FormEvent) {
    e.preventDefault();
    if (!abierta) return;
    if (!window.confirm("¿Cerrar la caja? Después no se pueden agregar movimientos.")) return;
    setError(null);
    const { data, error } = await supabase.rpc("cerrar_caja", { p_sesion: abierta.id, p_contado: Number(cierre.contado), p_notas: cierre.notas || null });
    if (error) { setError(mensajeError(error, "No se pudo cerrar la caja.")); return; }
    const d = Number((data as { diferencia: number }).diferencia);
    ok(d === 0 ? "Caja cerrada y cuadrada." : d > 0 ? `Caja cerrada con un sobrante de ${fmtPesos(d)}.` : `Caja cerrada con un faltante de ${fmtPesos(-d)}.`);
    setCierre({ contado: "", notas: "" }); setResumen(null); setMovs([]);
    cargar();
  }

  const dif = cierre.contado !== "" && resumen ? Number(cierre.contado) - Number(resumen.esperado) : null;

  return (
    <Marco titulo="Caja">
      {aviso && <div className="mb-4"><Aviso tipo="ok">{aviso}</Aviso></div>}
      {error && <div className="mb-4"><Aviso tipo="error">{error}</Aviso></div>}

      {cargado && !abierta && (
        <form onSubmit={abrir} className="mb-8 flex flex-col gap-4 rounded-3xl bg-[#030E22] p-6 text-white sm:flex-row sm:items-end md:p-8">
          <div className="flex-1">
            <h2 className="text-xl font-semibold">Tu caja está cerrada</h2>
            <p className="mt-1 text-sm text-slate-300">Ábrela con el dinero base que tienes para dar vueltas. Desde ese momento se suman tus ventas de contado y los abonos en efectivo.</p>
          </div>
          <label className="block text-sm text-slate-300 sm:w-56">Base inicial ($)
            <input type="number" min="0" className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-white outline-none focus:border-[#0EA5E9]" value={base} onChange={(e) => setBase(e.target.value)} placeholder="0" />
          </label>
          <button className="rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-3 font-bold shadow-lg hover:brightness-110">Abrir caja</button>
        </form>
      )}

      {abierta && resumen && (
        <div className="mb-8 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Caja abierta</span>
            <span className="text-sm text-slate-500">desde {hora(abierta.abierta_en)}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador titulo="Base inicial" valor={fmtPesos(resumen.base)} />
            <button type="button" onClick={() => abierta && setVerSesion({ id: abierta.id, seccion: "ventas", cajero: activa?.nombre ?? "" })} className="text-left transition hover:-translate-y-0.5 [&>div]:hover:border-[#1E6FE8]/60" title="Ver detalle"><Indicador titulo="Ventas de contado" valor={fmtPesos(resumen.ventas_contado)} nota={`${resumen.num_ventas} ventas`} /></button>
            <button type="button" onClick={() => abierta && setVerSesion({ id: abierta.id, seccion: "abonos", cajero: activa?.nombre ?? "" })} className="text-left transition hover:-translate-y-0.5 [&>div]:hover:border-[#1E6FE8]/60" title="Ver detalle"><Indicador titulo="Abonos en efectivo" valor={fmtPesos(resumen.recaudos_efectivo)} nota={Number(resumen.recaudos_otros) ? `+ ${fmtPesos(resumen.recaudos_otros)} por otros medios` : undefined} /></button>
            <button type="button" onClick={() => abierta && setVerSesion({ id: abierta.id, seccion: "ingresos", cajero: activa?.nombre ?? "" })} className="text-left transition hover:-translate-y-0.5 [&>div]:hover:border-[#1E6FE8]/60" title="Ver detalle"><Indicador titulo="Otros ingresos" valor={fmtPesos(resumen.ingresos)} /></button>
            <button type="button" onClick={() => abierta && setVerSesion({ id: abierta.id, seccion: "gastos", cajero: activa?.nombre ?? "" })} className="text-left transition hover:-translate-y-0.5 [&>div]:hover:border-[#1E6FE8]/60" title="Ver detalle"><Indicador titulo="Gastos y salidas" valor={fmtPesos(Number(resumen.egresos) + Number(resumen.pagos_proveedores))} tono={Number(resumen.egresos) ? "alerta" : "normal"} /></button>
            <div className="rounded-2xl bg-gradient-to-br from-[#1E6FE8] to-[#0EA5E9] p-4 text-white shadow-lg sm:col-span-2 lg:col-span-3">
              <div className="text-sm text-white/80">Efectivo que debe haber en caja</div>
              <div className="mt-1 text-3xl font-bold">{fmtPesos(resumen.esperado)}</div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <form onSubmit={registrarMov} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-slate-900">Registrar ingreso o gasto</h3>
              <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-300 p-1 text-sm">
                {(["egreso", "ingreso"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setMov({ ...mov, tipo: t })} className={`rounded-lg py-1.5 font-medium ${mov.tipo === t ? "bg-[#030E22] text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                    {t === "egreso" ? "Gasto / salida" : "Ingreso"}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_140px]">
                <label className={etiqueta}>Concepto *<input required className={campo} value={mov.concepto} onChange={(e) => setMov({ ...mov, concepto: e.target.value })} placeholder={mov.tipo === "egreso" ? "Combustible, almuerzo…" : "Préstamo, sobrante…"} /></label>
                <label className={etiqueta}>Valor *<input required type="number" min="1" className={campo} value={mov.valor} onChange={(e) => setMov({ ...mov, valor: e.target.value })} /></label>
              </div>
              <div className="mt-3 flex justify-end"><button className={btnSecundario}>Registrar</button></div>
              {movs.length > 0 && (
                <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                  {movs.map((m) => (
                    <li key={m.id} onClick={() => setVerMov(m)} title="Ver detalle" className="flex cursor-pointer items-center justify-between px-3 py-2 hover:bg-slate-50">
                      <span>{m.concepto}<span className="block text-xs text-slate-400">{hora(m.creado_en)}</span></span>
                      <span className={`font-semibold ${m.tipo === "egreso" ? "text-red-600" : "text-emerald-700"}`}>{m.tipo === "egreso" ? "−" : "+"} {fmtPesos(m.valor)} <span className="text-slate-400">›</span></span>
                    </li>
                  ))}
                </ul>
              )}
            </form>

            <form onSubmit={cerrar} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-slate-900">Cierre de caja</h3>
              <p className="mt-1 text-sm text-slate-500">Toca cualquier total o movimiento para ver su detalle. Cuenta el efectivo que tienes y escríbelo. El sistema calcula si sobra o falta.</p>
              <div className="mt-3 grid gap-3">
                <label className={etiqueta}>Efectivo contado *<input required type="number" min="0" className={campo} value={cierre.contado} onChange={(e) => setCierre({ ...cierre, contado: e.target.value })} /></label>
                {dif !== null && (
                  <div className={`rounded-xl px-4 py-3 text-sm font-semibold ${dif === 0 ? "bg-emerald-50 text-emerald-700" : dif > 0 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}>
                    {dif === 0 ? "Cuadra exacto" : dif > 0 ? `Sobran ${fmtPesos(dif)}` : `Faltan ${fmtPesos(-dif)}`}
                  </div>
                )}
                <label className={etiqueta}>Observaciones<input className={campo} value={cierre.notas} onChange={(e) => setCierre({ ...cierre, notas: e.target.value })} /></label>
              </div>
              <div className="mt-4 flex justify-end"><button className={btnPrimario}>Cerrar caja</button></div>
            </form>
          </div>
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold text-slate-900">{gestion ? "Cierres de caja" : "Mis cierres de caja"}</h2>
      {historial.length === 0 ? <Vacio>Todavía no hay cierres de caja.</Vacio> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600"><tr>
              <th className="p-3">Abierta</th><th className="p-3">Cerrada</th>{gestion && <th className="p-3">Usuario</th>}
              <th className="p-3 text-right">Base</th><th className="p-3 text-right">Esperado</th><th className="p-3 text-right">Contado</th><th className="p-3 text-right">Diferencia</th>
            </tr></thead>
            <tbody>
              {historial.map((s) => (
                <tr key={s.id} onClick={() => setVerSesion({ id: s.id, seccion: "todo", cajero: (s.miembro_id && nombres[s.miembro_id]) || activa?.nombre || "" })} title="Ver detalle" className="cursor-pointer border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-3">{hora(s.abierta_en)}</td><td className="p-3">{s.cerrada_en && hora(s.cerrada_en)}</td>
                  {gestion && <td className="p-3">{(s.miembro_id && nombres[s.miembro_id]) || "—"}</td>}
                  <td className="p-3 text-right">{fmtPesos(s.base)}</td><td className="p-3 text-right">{fmtPesos(s.esperado)}</td><td className="p-3 text-right">{fmtPesos(s.contado)}</td>
                  <td className={`p-3 text-right font-semibold ${Number(s.diferencia) === 0 ? "text-emerald-700" : Number(s.diferencia) > 0 ? "text-amber-600" : "text-red-600"}`}>
                    {Number(s.diferencia) === 0 ? "Cuadrada" : `${Number(s.diferencia) > 0 ? "+" : "−"} ${fmtPesos(Math.abs(Number(s.diferencia)))}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {verMov && <DetalleMovimiento mov={verMov} cajero={activa?.nombre ?? ""} onCerrar={() => setVerMov(null)} />}
      {verSesion && <DetalleSesion sesionId={verSesion.id} seccion={verSesion.seccion} cajero={verSesion.cajero} onCerrar={() => setVerSesion(null)} />}
    </Marco>
  );
}
