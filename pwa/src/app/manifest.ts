import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mi Cartera · Gestión de gastos",
    short_name: "Mi Cartera",
    description:
      "Cartera digital personal que funciona sin conexión y te avisa cuando estás por agotar tu presupuesto.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "es-MX",
    background_color: "#1e3a8a",
    theme_color: "#1e3a8a",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
