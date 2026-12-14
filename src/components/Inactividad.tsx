"use client";

import { useEffect, useRef, useState } from "react";
import { useSesion } from "@/components/Sesion";
import { MINUTOS_INACTIVIDAD_DEFECTO } from "@/lib/supabase";

const AVISO_SEGUNDOS = 60;
const CLAVE = "ultima_actividad";
const EVENTOS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "wheel"] as const;

// Cierra la sesión tras N minutos sin actividad (N se configura por empresa).
// Avisa 60 segundos antes y comparte la última actividad entre pestañas.
export function Inactividad() {
  const { sesion, activa, salir } = useSesion();
  const [restante, setRestante] = useState<number | null>(null);
  const ultimoGuardado = useRef(0);
  const salirRef = useRef(salir);
  useEffect(() => { salirRef.current = salir; }, [salir]);

  const minutos = Number(activa?.empresas?.configuracion?.minutos_inactividad) || MINUTOS_INACTIVIDAD_DEFECTO;

  const usuarioId = sesion?.user.id;

  useEffect(() => {
    if (!usuarioId) return;
    const limiteMs = minutos * 60_000;

    const marcar = () => {
      const ahora = Date.now();
      if (ahora - ultimoGuardado.current > 5_000) {
        ultimoGuardado.current = ahora;
        localStorage.setItem(CLAVE, String(ahora));
      }
    };
    localStorage.setItem(CLAVE, String(Date.now()));
    EVENTOS.forEach((e) => window.addEventListener(e, marcar, { passive: true }));

    const reloj = window.setInterval(() => {
      const ultima = Number(localStorage.getItem(CLAVE)) || Date.now();
      const faltan = Math.ceil((ultima + limiteMs - Date.now()) / 1000);
      if (faltan <= 0) {
        window.clearInterval(reloj);
        salirRef.current("inactividad");
      } else {
        setRestante(faltan <= AVISO_SEGUNDOS ? faltan : null);
      }
    }, 1_000);

    return () => {
      EVENTOS.forEach((e) => window.removeEventListener(e, marcar));
      window.clearInterval(reloj);
    };
  }, [usuarioId, minutos]);

  if (restante === null) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030E22]/70 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="inact-titulo">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-2xl font-bold text-amber-700">{restante}</div>
        <h2 id="inact-titulo" className="text-lg font-semibold text-slate-900">¿Sigues ahí?</h2>
        <p className="mt-1 text-sm text-slate-600">Por seguridad, tu sesión se cerrará en {restante} segundos por inactividad.</p>
        <div className="mt-5 flex gap-3">
          <button onClick={() => salir()} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Cerrar sesión</button>
          <button
            autoFocus
            onClick={() => { localStorage.setItem(CLAVE, String(Date.now())); setRestante(null); }}
            className="flex-1 rounded-xl bg-gradient-to-r from-[#1E6FE8] to-[#0EA5E9] py-2.5 text-sm font-semibold text-white shadow hover:brightness-110"
          >
            Seguir conectado
          </button>
        </div>
      </div>
    </div>
  );
}
