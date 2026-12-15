"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase, recurso } from "@/lib/supabase";
import { campo, etiqueta, mensajeError, numeroWhatsApp } from "@/components/ui";
import { HojaCotizacion, descargarBlob, generarPdfCotizacion, nombreArchivoPdf, nombreEmpresa, numeroCot, type DatosCotizacion } from "@/components/cotizacion/documento";

/** Página pública: el cliente abre el enlace, revisa, descarga el PDF y aprueba o rechaza */
export default function Pagina() {
  return (
    <Suspense fallback={<Cargando />}>
      <CotizacionPublica />
    </Suspense>
  );
}

const Cargando = () => (
  <div className="flex min-h-screen items-center justify-center bg-slate-100">
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-[#1E6FE8]" />
  </div>
);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function CotizacionPublica() {
  const token = useSearchParams().get("t") ?? "";
  const [d, setD] = useState<DatosCotizacion | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [paso, setPaso] = useState<"inicio" | "aprobar" | "rechazar">("inicio");
  const [nombre, setNombre] = useState("");
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!UUID.test(token)) { setNoExiste(true); return; }
    const { data, error } = await supabase.rpc("ver_cotizacion_publica", { p_token: token });
    if (error || !data) { setNoExiste(true); return; }
    setD(data as DatosCotizacion);
    document.title = `Cotización ${numeroCot(data as DatosCotizacion)} · ${nombreEmpresa(data as DatosCotizacion)}`;
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { cargar(); }, [cargar]);

  async function responder(e: React.FormEvent) {
    e.preventDefault();
    if (paso === "inicio") return;
    setEnviando(true); setError(null);
    const { error } = await supabase.rpc("responder_cotizacion_publica", {
      p_token: token, p_decision: paso === "aprobar" ? "aprobada" : "rechazada", p_nombre: nombre, p_comentario: comentario || null,
    });
    setEnviando(false);
    if (error) { setError(mensajeError(error, "No se pudo registrar su respuesta.")); return; }
    setPaso("inicio"); await cargar();
  }

  async function pdf() {
    if (!d) return;
    setGenerando(true);
    try { descargarBlob(await generarPdfCotizacion(d, window.location.href), nombreArchivoPdf(d)); }
    catch { setError("No se pudo generar el PDF."); }
    setGenerando(false);
  }

  if (noExiste) return (
    <Marco>
      <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
        <div className="text-lg font-semibold text-slate-900">Cotización no disponible</div>
        <p className="mt-2 text-sm text-slate-600">El enlace no es válido o la cotización ya no existe. Por favor comuníquese con su asesor comercial.</p>
      </div>
    </Marco>
  );
  if (!d) return <Cargando />;

  const puedeResponder = d.estado === "pendiente" && d.vigente;
  const telContacto = d.vendedor?.telefono || d.empresa?.telefono;
  const wa = telContacto ? `https://wa.me/${numeroWhatsApp(telContacto)}?text=${encodeURIComponent(`Buen día. Escribo en relación con la cotización ${numeroCot(d)}.`)}` : null;

  return (
    <Marco empresa={nombreEmpresa(d)}>
      <Banda d={d} />

      <div className="no-imprimir mb-4 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end">
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Contactar al asesor</a>}
        <button type="button" onClick={() => window.print()} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Imprimir</button>
        <button type="button" onClick={pdf} disabled={generando} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#030E22] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b1a38] disabled:opacity-60">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M12 12v6m-3-3 3 3 3-3" /></svg>
          {generando ? "Generando…" : "Descargar PDF"}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl shadow-lg ring-1 ring-slate-200">
        <HojaCotizacion d={d} />
      </div>

      {puedeResponder && (
        <form onSubmit={responder} className="no-imprimir mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
          {paso === "inicio" ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-base font-semibold text-slate-900">¿Desea aceptar esta propuesta?</div>
                <p className="text-sm text-slate-600">Su respuesta le llega de inmediato a {nombreEmpresa(d)}.</p>
              </div>
              <div className="grid grid-cols-[auto_1fr] gap-2 sm:flex">
                <button type="button" onClick={() => setPaso("rechazar")} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Rechazar</button>
                <button type="button" onClick={() => setPaso("aprobar")} className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow hover:bg-emerald-500">Aprobar cotización</button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="text-base font-semibold text-slate-900">{paso === "aprobar" ? "Confirmar aprobación" : "Rechazar cotización"}</div>
              <label className="block">
                <span className={etiqueta}>Nombre de quien {paso === "aprobar" ? "aprueba" : "responde"} *</span>
                <input className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} maxLength={120} autoFocus placeholder="Nombre y apellido" />
              </label>
              <label className="block">
                <span className={etiqueta}>{paso === "aprobar" ? "Comentario o instrucción de entrega (opcional)" : "Motivo (opcional)"}</span>
                <textarea className={campo} rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={500} />
              </label>
              {paso === "aprobar" && <p className="text-xs text-slate-500">Al aprobar, acepta los productos, precios y condiciones descritos en la cotización {numeroCot(d)}.</p>}
              {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setPaso("inicio"); setError(null); }} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Volver</button>
                <button disabled={enviando} className={`rounded-xl px-6 py-3 text-sm font-semibold text-white shadow disabled:opacity-60 ${paso === "aprobar" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"}`}>
                  {enviando ? "Enviando…" : paso === "aprobar" ? "Aprobar cotización" : "Confirmar rechazo"}
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </Marco>
  );
}

function Banda({ d }: { d: DatosCotizacion }) {
  let banda: [string, string] | null = null;
  if (d.estado === "aprobada" || d.estado === "convertida") banda = ["Cotización aprobada. Gracias por su confianza; su asesor se comunicará con usted para coordinar el pedido.", "border-emerald-200 bg-emerald-50 text-emerald-800"];
  else if (d.estado === "rechazada") banda = ["Esta cotización fue rechazada. Si desea una nueva propuesta, comuníquese con su asesor.", "border-red-200 bg-red-50 text-red-800"];
  else if (!d.vigente) banda = ["Esta cotización está vencida. Solicite una actualización a su asesor comercial.", "border-slate-300 bg-slate-100 text-slate-700"];
  if (!banda) return null;
  return <div className={`no-imprimir mb-4 rounded-2xl border px-5 py-4 text-sm font-medium ${banda[1]}`}>{banda[0]}</div>;
}

function Marco({ children, empresa }: { children: React.ReactNode; empresa?: string }) {
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="no-imprimir bg-[#030E22]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <span className="truncate text-sm font-semibold text-white">{empresa ?? "Cotización"}</span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D9A42B]">Cotización en línea</span>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-3 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="no-imprimir flex items-center justify-center gap-2 pb-8 text-xs text-slate-500">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={recurso("/marca/dh-simbolo.png")} alt="" className="h-5 w-auto rounded" />
        Desarrollado por DHSoftwareData
      </footer>
    </div>
  );
}
