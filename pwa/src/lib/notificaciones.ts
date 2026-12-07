// Notificaciones nativas del sistema (Notification API + Service Worker).

export function soportaNotificaciones() {
  return typeof window !== "undefined" && "Notification" in window;
}

/**
 * Pide permiso de forma segura: nunca lanza ni bloquea la app.
 * Devuelve el estado final del permiso ("unsupported" si el navegador no lo soporta).
 */
export async function pedirPermiso(): Promise<NotificationPermission | "unsupported"> {
  if (!soportaNotificaciones()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    // Safari antiguo usa la versión con callback.
    return new Promise((resolve) => {
      try {
        Notification.requestPermission((p) => resolve(p));
      } catch {
        resolve("denied");
      }
    });
  }
}

/**
 * Pide al Service Worker que muestre la notificación nativa.
 * Si no hay Service Worker activo (p. ej. en `next dev`), usa la Notification API directa.
 */
export async function notificarSistema(titulo: string, cuerpo: string) {
  if (!soportaNotificaciones() || Notification.permission !== "granted") return false;

  const mensaje = { tipo: "ALERTA_PRESUPUESTO", titulo, cuerpo };
  try {
    if ("serviceWorker" in navigator) {
      const sw =
        navigator.serviceWorker.controller ??
        (await navigator.serviceWorker.getRegistration())?.active;
      if (sw) {
        sw.postMessage(mensaje);
        return true;
      }
    }
    new Notification(titulo, { body: cuerpo, icon: "/icon-192x192.png" });
    return true;
  } catch {
    return false;
  }
}
