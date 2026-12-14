"use client";

import { useRef, useState } from "react";
import { useSesion } from "@/components/Sesion";
import { supabase } from "@/lib/supabase";

// Recorta la foto al centro en un cuadrado de 320 px (WebP liviano)
async function recortar(archivo: File): Promise<Blob> {
  const img = await createImageBitmap(archivo);
  const lado = Math.min(img.width, img.height);
  const tam = 320;
  const lienzo = document.createElement("canvas");
  lienzo.width = tam;
  lienzo.height = tam;
  const ctx = lienzo.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tam, tam);
  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("imagen"))), "image/webp", 0.85));
}

/** Foto de perfil del usuario. Con `editable`, al tocarla se puede subir o cambiar. */
export function FotoPerfil({ className = "h-10 w-10 text-sm", editable = false }: { className?: string; editable?: boolean }) {
  const { sesion, activa } = useSesion();
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!sesion) return null;

  const meta = sesion.user.user_metadata as { foto_path?: string; foto_v?: number };
  const url = meta.foto_path
    ? `${supabase.storage.from("perfiles").getPublicUrl(meta.foto_path).data.publicUrl}?v=${meta.foto_v ?? 0}`
    : null;
  const nombre = activa?.nombre || sesion.user.email || "";
  const letras = nombre.split(/[\s.@_]+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  async function subir(archivo: File) {
    if (!sesion) return;
    setSubiendo(true);
    setError(null);
    try {
      const ruta = `${sesion.user.id}/perfil.webp`;
      const { error: e1 } = await supabase.storage.from("perfiles")
        .upload(ruta, await recortar(archivo), { contentType: "image/webp", upsert: true });
      if (e1) throw e1;
      const { error: e2 } = await supabase.auth.updateUser({ data: { foto_path: ruta, foto_v: Date.now() } });
      if (e2) throw e2;
    } catch {
      setError("No se pudo subir la foto. Usa JPG, PNG o WebP.");
    }
    setSubiendo(false);
  }

  const cara = (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#1E6FE8] to-[#0EA5E9] font-bold text-white ring-2 ring-white shadow-md ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Foto de perfil" className="h-full w-full object-cover" />
      ) : letras}
      {subiendo && <span className="absolute inset-0 flex items-center justify-center bg-black/50"><span className="h-1/3 w-1/3 animate-spin rounded-full border-2 border-white/40 border-t-white" /></span>}
    </span>
  );

  if (!editable) return cara;

  return (
    <div className="flex flex-col items-center">
      <button type="button" onClick={() => entrada.current?.click()} disabled={subiendo}
        className="group relative rounded-full" title={url ? "Cambiar foto de perfil" : "Subir foto de perfil"} aria-label={url ? "Cambiar foto de perfil" : "Subir foto de perfil"}>
        {cara}
        <span className="absolute bottom-0 right-0 flex h-[32%] w-[32%] items-center justify-center rounded-full bg-[#D9A42B] text-white shadow ring-2 ring-white transition group-hover:scale-110">
          <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" fill="currentColor" aria-hidden><path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" /></svg>
        </span>
      </button>
      <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) subir(f); e.target.value = ""; }} />
      {error && <p className="mt-2 max-w-48 text-center text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}
