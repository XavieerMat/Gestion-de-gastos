"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useToast } from "./Toasts";
import { pedirPermiso, soportaNotificaciones } from "@/lib/notificaciones";

// ---------- Conexión ----------
function suscribirConexion(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}
export function useEnLinea() {
  return useSyncExternalStore(
    suscribirConexion,
    () => navigator.onLine,
    () => true
  );
}

// ---------- Permiso de notificaciones ----------
type EstadoPermiso = NotificationPermission | "unsupported";
const oyentesPermiso = new Set<() => void>();
function suscribirPermiso(cb: () => void) {
  oyentesPermiso.add(cb);
  return () => oyentesPermiso.delete(cb);
}
function leerPermiso(): EstadoPermiso {
  return soportaNotificaciones() ? Notification.permission : "unsupported";
}
export function usePermisoNotificaciones() {
  return useSyncExternalStore(suscribirPermiso, leerPermiso, () => "default" as EstadoPermiso);
}

// ---------- Instalación ----------
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function suscribirModoApp(cb: () => void) {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useInstalada() {
  return useSyncExternalStore(
    suscribirModoApp,
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false
  );
}

export function BarraEstado() {
  const enLinea = useEnLinea();
  const permiso = usePermisoNotificaciones();
  const instalada = useInstalada();
  const toast = useToast();
  const [promptInstalar, setPromptInstalar] = useState<BeforeInstallPromptEvent | null>(null);
  const primeraVez = useRef(true);

  // Aviso por Toast cuando cambia la conexión (no en la carga inicial).
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    toast(
      enLinea
        ? { tipo: "exito", titulo: "Conexión restablecida", mensaje: "Estás en línea de nuevo." }
        : { tipo: "info", titulo: "Modo offline", mensaje: "Puedes seguir registrando: todo se guarda en tu dispositivo." }
    );
  }, [enLinea, toast]);

  useEffect(() => {
    const alPedir = (e: Event) => {
      e.preventDefault(); // Evita el mini-banner y usamos nuestro botón.
      setPromptInstalar(e as BeforeInstallPromptEvent);
    };
    const alInstalar = () => {
      setPromptInstalar(null);
      toast({ tipo: "exito", titulo: "App instalada", mensaje: "Ábrela desde tu pantalla de inicio." });
    };
    window.addEventListener("beforeinstallprompt", alPedir);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alPedir);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, [toast]);

  async function instalar() {
    if (!promptInstalar) return;
    await promptInstalar.prompt();
    const { outcome } = await promptInstalar.userChoice;
    setPromptInstalar(null);
    if (outcome === "dismissed") {
      toast({ tipo: "info", titulo: "Instalación cancelada", mensaje: "Puedes instalarla más tarde." });
    }
  }

  async function activarAlertas() {
    const resultado = await pedirPermiso();
    oyentesPermiso.forEach((cb) => cb());
    if (resultado === "granted") {
      toast({ tipo: "exito", titulo: "Alertas activadas", mensaje: "Te avisaremos al llegar al 80 % de tu presupuesto." });
    } else if (resultado === "unsupported") {
      toast({ tipo: "info", titulo: "Sin soporte", mensaje: "Este navegador no permite notificaciones. Verás las alertas dentro de la app." });
    } else {
      toast({ tipo: "gasto", titulo: "Permiso no concedido", mensaje: "La app sigue funcionando; verás las alertas dentro de ella." });
    }
  }

  const chip = "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium";
  const botonChip = `${chip} bg-white text-blue-900 hover:bg-blue-50`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`${chip} ${enLinea ? "bg-blue-800 text-blue-50" : "bg-amber-300 text-amber-950"}`}
        aria-live="polite"
      >
        <span className={`size-2 rounded-full ${enLinea ? "bg-emerald-400" : "bg-amber-700"}`} />
        {enLinea ? "En línea" : "Modo offline"}
      </span>

      {permiso === "granted" ? (
        <span className={`${chip} bg-blue-800 text-blue-50`}>Alertas activas</span>
      ) : permiso !== "unsupported" ? (
        <button type="button" onClick={activarAlertas} className={botonChip}>
          {permiso === "denied" ? "Alertas bloqueadas" : "Activar alertas"}
        </button>
      ) : null}

      {instalada ? (
        <span className={`${chip} bg-blue-800 text-blue-50`}>App instalada</span>
      ) : (
        promptInstalar && (
          <button type="button" onClick={instalar} className={botonChip}>
            Instalar app
          </button>
        )
      )}
    </div>
  );
}
