// Íconos de línea simples, en SVG, para el menú de módulos.
type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const IconoVentas = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><rect x="5" y="13" width="38" height="22" rx="3" /><rect x="9" y="17" width="30" height="14" rx="2" /><circle cx="24" cy="24" r="4" /><path d="M14 24h.01M34 24h.01" /></svg>
);
export const IconoCaja = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><rect x="8" y="22" width="32" height="18" rx="2" /><path d="M12 22v-8h24v8M16 8h16v6H16zM14 28h4M22 28h4M30 28h4M14 33h4M22 33h4M30 33h4" /></svg>
);
export const IconoCompras = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M4 14h24v18H4zM28 20h8l6 6v6H28z" /><circle cx="12" cy="35" r="3.5" /><circle cx="35" cy="35" r="3.5" /></svg>
);
export const IconoInventario = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M24 5 41 14v20L24 43 7 34V14z" /><path d="M7 14l17 9 17-9M24 23v20M15.5 9.5l17 9" /></svg>
);
export const IconoClientes = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M6 22 24 7l18 15M10 19v22h28V19" /><circle cx="24" cy="26" r="4" /><path d="M17 38c1-4 4-6 7-6s6 2 7 6" /></svg>
);
export const IconoProductos = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M18 6h12v6l3 5v23a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2V17l3-5z" /><path d="M15 24h18v9H15z" /></svg>
);
export const IconoAlertas = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M24 6 44 40H4z" /><path d="M24 19v10M24 34h.01" /></svg>
);
export const IconoProveedores = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M6 40V20l10 6v-6l10 6v-6l10 6V8h6v32z" /><path d="M12 34h4M22 34h4M32 34h4" /></svg>
);
export const IconoCartera = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><rect x="8" y="6" width="28" height="36" rx="2" /><path d="M14 14h16M14 21h16M14 28h9" /><circle cx="35" cy="34" r="7" /><path d="M35 31v6M33 33h4" /></svg>
);
export const IconoReportes = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M6 42h36M10 42V26h6v16M21 42V16h6v26M32 42V8h6v34" /></svg>
);
export const IconoAjustes = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} strokeWidth={1.4}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
);
export const IconoInicio = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} {...base}><path d="M6 22 24 7l18 15M11 18v22h26V18" /></svg>
);
