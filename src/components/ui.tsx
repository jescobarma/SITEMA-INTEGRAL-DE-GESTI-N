"use client";

// Piezas de interfaz compartidas por los módulos
export const campo = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 outline-none focus:border-[#1E6FE8] focus:ring-4 focus:ring-[#1E6FE8]/15 disabled:bg-slate-100";
export const etiqueta = "block text-sm font-medium text-slate-700";
export const btnPrimario = "rounded-xl bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white shadow hover:brightness-110 disabled:opacity-60";
export const btnSecundario = "rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50";

export function Modal({ titulo, onCerrar, children, pie, ancho = "max-w-3xl", onSubmit }: {
  titulo: string; onCerrar: () => void; children: React.ReactNode; pie?: React.ReactNode; ancho?: string;
  onSubmit?: (e: React.FormEvent) => void;
}) {
  const Caja = onSubmit ? "form" : "div";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#030E22]/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={onCerrar}>
      <Caja onSubmit={onSubmit} onClick={(e: React.MouseEvent) => e.stopPropagation()}
        className={`flex max-h-[94vh] w-full ${ancho} flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-lg px-2 text-2xl leading-none text-slate-400 hover:text-slate-700">×</button>
        </div>
        <div className="overflow-y-auto">{children}</div>
        {pie && <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 px-6 py-4">{pie}</div>}
      </Caja>
    </div>
  );
}

export function Pestanas<T extends string>({ valor, opciones, onCambio }: {
  valor: T; opciones: readonly (readonly [T, string])[]; onCambio: (v: T) => void;
}) {
  return (
    <div className="mb-6 inline-flex flex-wrap rounded-2xl border border-slate-300 bg-white p-1 shadow-sm" role="tablist">
      {opciones.map(([id, texto]) => (
        <button key={id} type="button" role="tab" aria-selected={valor === id} onClick={() => onCambio(id)}
          className={`rounded-xl px-5 py-2 text-sm font-semibold transition ${valor === id ? "bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] text-white shadow" : "text-slate-600 hover:bg-slate-100"}`}>
          {texto}
        </button>
      ))}
    </div>
  );
}

export function Indicador({ titulo, valor, nota, tono = "normal" }: { titulo: string; valor: string; nota?: string; tono?: "normal" | "alerta" | "critica" | "bien" }) {
  const color = tono === "critica" ? "text-red-600" : tono === "alerta" ? "text-amber-600" : tono === "bien" ? "text-emerald-700" : "text-[#030E22]";
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-sm text-slate-500">{titulo}</div>
      <div className={`mt-1 text-2xl font-bold ${color}`}>{valor}</div>
      {nota && <div className="mt-0.5 text-xs text-slate-500">{nota}</div>}
    </div>
  );
}

export function Aviso({ tipo, children }: { tipo: "error" | "ok"; children: React.ReactNode }) {
  return tipo === "error"
    ? <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{children}</p>
    : <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{children}</p>;
}

export const Vacio = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">{children}</p>
);

// Traduce los errores del servidor a un mensaje claro
export const mensajeError = (e: { message?: string; code?: string } | null | undefined, defecto: string) =>
  !e ? defecto : e.code === "23505" ? "Ya existe un registro con ese documento o código." : e.code === "42501" ? "No tienes permiso para esta acción." : e.message || defecto;

/** Buscador grande con lupa, bien visible */
export function Buscador({ valor, onCambio, placeholder, className = "", autoFocus, onKeyDown }: {
  valor: string; onCambio: (v: string) => void; placeholder: string; className?: string; autoFocus?: boolean;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className={`relative w-full ${className}`}>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#1E6FE8]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
      <input type="search" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        autoFocus={autoFocus} onKeyDown={onKeyDown}
        className="w-full rounded-2xl border-2 bg-white py-3 pl-12 pr-4 text-base text-slate-900 outline-none" />
    </div>
  );
}

// Número de WhatsApp: si es un celular colombiano de 10 dígitos se antepone el 57
export const numeroWhatsApp = (tel: string | null | undefined) => {
  const d = (tel ?? "").replace(/\D/g, "");
  if (!d) return "";
  return d.length === 10 && d.startsWith("3") ? `57${d}` : d;
};

/** Botones para enviar un comprobante por WhatsApp o por correo */
export function EnviarComprobante({ telefono, email, asunto, texto }: { telefono?: string | null; email?: string | null; asunto: string; texto: string }) {
  const wa = `https://wa.me/${numeroWhatsApp(telefono)}?text=${encodeURIComponent(texto)}`;
  const correo = `mailto:${email ?? ""}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`;
  return (
    <>
      <a href={wa} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow hover:brightness-105"
        title={telefono ? `Enviar al ${telefono}` : "Elegir el contacto en WhatsApp"}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3Z" /></svg>
        WhatsApp
      </a>
      <a href={correo} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        title={email ? `Enviar a ${email}` : "Escribir el correo del cliente"}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
        Correo
      </a>
    </>
  );
}
