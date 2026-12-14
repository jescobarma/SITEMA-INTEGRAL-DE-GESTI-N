import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
}

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export type Rol = "gerente" | "administrativo" | "vendedor" | "bodega" | "conductor";

export type Membresia = {
  empresa_id: string;
  rol: Rol;
  nombre: string;
  empresas: {
    razon_social: string;
    nombre_comercial: string | null;
    configuracion: { minutos_inactividad?: number; descuento_maximo_vendedor?: number } | null;
  } | null;
};

export const fmtNumero = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(Number(n ?? 0));

export const fmtFecha = (d: string | null | undefined) =>
  d ? new Date(d + (d.length === 10 ? "T12:00:00" : "")).toLocaleDateString("es-CO") : "";

// Rutas de archivos públicos: en GitHub Pages la app vive bajo /<repo>/
export const recurso = (ruta: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${ruta}`;

export const MINUTOS_INACTIVIDAD_DEFECTO = 30;

export const fmtPesos = (n: number | string | null | undefined) =>
  "$ " + new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(Math.round(Number(n ?? 0)));

// Fecha de hoy en Colombia (AAAA-MM-DD)
export const hoyBogota = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
