"use client";

import { useEffect } from "react";

/** Registra el Service Worker (solo en producción para no cachear el servidor de desarrollo). */
export function RegistroSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Envía al SW los JS/CSS ya cargados en esta primera visita para que queden en caché.
        const urls = performance
          .getEntriesByType("resource")
          .map((e) => e.name)
          .filter((u) => u.startsWith(location.origin) && u.includes("/_next/"));
        reg.active?.postMessage({ tipo: "CACHEAR_URLS", urls: [location.pathname, ...urls] });
      })
      .catch(() => {
        // Sin SW la app sigue funcionando en línea.
      });
  }, []);

  return null;
}
