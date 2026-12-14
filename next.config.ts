import type { NextConfig } from "next";

// Exportación estática: la app es solo interfaz. Toda la lógica y la
// seguridad viven en Supabase (RLS y funciones), no en este código.
const nextConfig: NextConfig = {
  output: "export",
  // En GitHub Pages la app vive en /<nombre-del-repo>/; en local, en la raíz.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
