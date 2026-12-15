"use client";

import { useCallback, useState } from "react";
import { Marco } from "@/components/Marco";
import { NuevaVenta } from "@/components/ventas/NuevaVenta";
import { ListaVentas } from "@/components/ventas/ListaVentas";
import { ListaCotizaciones, type CargaCotizacion } from "@/components/ventas/Cotizaciones";

export default function Ventas() {
  const [pestana, setPestana] = useState<"nueva" | "cotizaciones" | "lista">("nueva");
  const [version, setVersion] = useState(0);
  const [carga, setCarga] = useState<CargaCotizacion | null>(null);
  const cargaUsada = useCallback(() => setCarga(null), []);

  return (
    <Marco titulo="Ventas">
      <div className="mb-6 inline-flex rounded-2xl border border-slate-300 bg-white p-1 shadow-sm" role="tablist">
        {([["nueva", "Nueva venta"], ["cotizaciones", "Cotizaciones"], ["lista", "Ventas realizadas"]] as const).map(([id, texto]) => (
          <button key={id} role="tab" aria-selected={pestana === id} onClick={() => setPestana(id)}
            className={`rounded-xl px-5 py-2 text-sm font-semibold transition ${pestana === id ? "bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] text-white shadow" : "text-slate-600 hover:bg-slate-100"}`}>
            {texto}
          </button>
        ))}
      </div>
      {/* Las dos vistas quedan montadas para no perder el carrito al cambiar de pestaña */}
      <div hidden={pestana !== "nueva"}>
        <NuevaVenta onVendida={() => setVersion((v) => v + 1)} onCotizada={() => setVersion((v) => v + 1)} carga={carga} onCargaUsada={cargaUsada} />
      </div>
      <div hidden={pestana !== "cotizaciones"}>
        <ListaCotizaciones version={version} onConvertir={(c) => { setCarga(c); setPestana("nueva"); }} />
      </div>
      <div hidden={pestana !== "lista"}><ListaVentas version={version} /></div>
    </Marco>
  );
}
