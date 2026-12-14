import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SesionProvider } from "@/components/Sesion";

export const metadata: Metadata = {
  title: "Sistema Integral de Gestión",
  description: "Gestión, inventario y analítica para distribuidoras",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">
        <SesionProvider>{children}</SesionProvider>
      </body>
    </html>
  );
}
