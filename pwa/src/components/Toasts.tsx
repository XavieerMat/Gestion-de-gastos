"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type TipoToast = "exito" | "gasto" | "peligro" | "info";

interface Toast {
  id: number;
  tipo: TipoToast;
  titulo: string;
  mensaje?: string;
  accion?: { texto: string; alPulsar: () => void };
}

type MostrarToast = (t: Omit<Toast, "id">) => void;

const ContextoToast = createContext<MostrarToast>(() => {});
export const useToast = () => useContext(ContextoToast);

const DURACION = 3000;

const ESTILOS: Record<TipoToast, { caja: string; icono: string; simbolo: string }> = {
  exito: { caja: "border-emerald-200 bg-emerald-50/95 text-emerald-900", icono: "bg-emerald-500", simbolo: "✓" },
  gasto: { caja: "border-amber-200 bg-amber-50/95 text-amber-900", icono: "bg-amber-500", simbolo: "−" },
  peligro: { caja: "border-rose-200 bg-rose-50/95 text-rose-900", icono: "bg-rose-500", simbolo: "✕" },
  info: { caja: "border-sky-200 bg-sky-50/95 text-sky-900", icono: "bg-sky-500", simbolo: "i" },
};

export function ProveedorToasts({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const siguiente = useRef(1);

  const cerrar = useCallback((id: number) => {
    setToasts((ts) => ts.filter((t) => t.id !== id));
  }, []);

  const mostrar = useCallback<MostrarToast>((t) => {
    const id = siguiente.current++;
    // Máximo 4 visibles para no tapar la pantalla.
    setToasts((ts) => [...ts.slice(-3), { ...t, id }]);
  }, []);

  return (
    <ContextoToast.Provider value={mostrar}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end"
      >
        {toasts.map((t) => (
          <ItemToast key={t.id} toast={t} alCerrar={cerrar} />
        ))}
      </div>
    </ContextoToast.Provider>
  );
}

function ItemToast({ toast, alCerrar }: { toast: Toast; alCerrar: (id: number) => void }) {
  const e = ESTILOS[toast.tipo];

  useEffect(() => {
    const timer = setTimeout(() => alCerrar(toast.id), DURACION);
    return () => clearTimeout(timer);
  }, [toast.id, alCerrar]);

  return (
    <div
      role="status"
      className={`toast-entrada pointer-events-auto relative flex overflow-hidden w-full max-w-sm items-start gap-3 rounded-2xl border p-3.5 shadow-[0_10px_30px_-12px_rgb(15_23_42/0.25)] backdrop-blur ${e.caja}`}
    >
      <span
        aria-hidden
        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${e.icono}`}
      >
        {e.simbolo}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{toast.titulo}</p>
        {toast.mensaje && <p className="text-sm opacity-80">{toast.mensaje}</p>}
      </div>
      {toast.accion && (
        <button
          type="button"
          onClick={() => {
            toast.accion!.alPulsar();
            alCerrar(toast.id);
          }}
          className="shrink-0 rounded-md px-2 py-1 text-sm font-semibold underline-offset-2 hover:underline"
        >
          {toast.accion.texto}
        </button>
      )}
      <span aria-hidden className={`toast-progreso absolute bottom-0 left-0 h-0.5 ${e.icono}`} />
    </div>
  );
}
