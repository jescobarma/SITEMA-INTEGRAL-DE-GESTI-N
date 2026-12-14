import { recurso } from "@/lib/supabase";

// Firma del desarrollador del software (DHSoftwareData).
export function DesarrolladoPor({ oscuro = false }: { oscuro?: boolean }) {
  return (
    <div className={`flex items-center justify-center gap-2 text-xs ${oscuro ? "text-slate-400" : "text-slate-500"}`}>
      <span>Desarrollado por</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={recurso("/marca/dh-simbolo.png")} alt="" className="h-5 w-auto rounded-sm" />
      <span className="font-semibold">
        <span className="text-[#1E6FE8]">DH</span>
        <span className={oscuro ? "text-white" : "text-slate-800"}>Software</span>
        <span className="text-[#D9A42B]">Data</span>
      </span>
    </div>
  );
}
