import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { ProveedorToasts } from "@/components/Toasts";
import { RegistroSW } from "@/components/RegistroSW";

// Tipografía sobria de uso institucional/financiero.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Mi Cartera · Gestión de gastos",
  description:
    "Cartera digital personal que funciona sin conexión y te avisa cuando estás por agotar tu presupuesto.",
  applicationName: "Mi Cartera",
  appleWebApp: { capable: true, title: "Mi Cartera", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#1e3a8a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-MX" className={`${plex.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-100 font-sans text-slate-800">
        <ProveedorToasts>{children}</ProveedorToasts>
        <RegistroSW />
      </body>
    </html>
  );
}
