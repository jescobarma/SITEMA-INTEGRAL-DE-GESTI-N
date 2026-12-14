"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, type Membresia } from "@/lib/supabase";

type Ctx = {
  cargando: boolean;
  sesion: Session | null;
  membresias: Membresia[];
  activa: Membresia | null;
  elegirEmpresa: (empresaId: string) => void;
  salir: (motivo?: "inactividad") => Promise<void>;
  recargar: () => Promise<void>;
};

const SesionCtx = createContext<Ctx | null>(null);
const CLAVE = "empresa_activa";

export function SesionProvider({ children }: { children: React.ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [sesion, setSesion] = useState<Session | null>(null);
  const [membresias, setMembresias] = useState<Membresia[]>([]);
  const [activaId, setActivaId] = useState<string | null>(null);

  const cargarMembresias = useCallback(async (s: Session | null) => {
    if (!s) {
      setMembresias([]);
      setCargando(false);
      return;
    }
    const { data } = await supabase
      .from("miembros")
      .select("empresa_id, rol, nombre, empresas(razon_social, nombre_comercial, configuracion)")
      .eq("user_id", s.user.id)
      .eq("activo", true);
    const lista = (data ?? []) as unknown as Membresia[];
    setMembresias(lista);
    const guardada = localStorage.getItem(CLAVE);
    setActivaId(lista.find((m) => m.empresa_id === guardada)?.empresa_id ?? lista[0]?.empresa_id ?? null);
    setCargando(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      cargarMembresias(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSesion(s);
      cargarMembresias(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [cargarMembresias]);

  const elegirEmpresa = (empresaId: string) => {
    localStorage.setItem(CLAVE, empresaId);
    setActivaId(empresaId);
  };

  const salir = async (motivo?: "inactividad") => {
    localStorage.removeItem(CLAVE);
    if (motivo) localStorage.setItem("cierre_motivo", motivo);
    await supabase.auth.signOut();
  };

  const recargar = async () => {
    const { data } = await supabase.auth.getSession();
    await cargarMembresias(data.session);
  };

  const activa = membresias.find((m) => m.empresa_id === activaId) ?? null;

  return (
    <SesionCtx.Provider value={{ cargando, sesion, membresias, activa, elegirEmpresa, salir, recargar }}>
      {children}
    </SesionCtx.Provider>
  );
}

export function useSesion() {
  const ctx = useContext(SesionCtx);
  if (!ctx) throw new Error("useSesion debe usarse dentro de SesionProvider");
  return ctx;
}
