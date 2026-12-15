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
