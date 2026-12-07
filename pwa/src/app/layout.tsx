import type { Metadata, Viewport } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ProveedorToasts } from "@/components/Toasts";
import { RegistroSW } from "@/components/RegistroSW";

// Texto: Plus Jakarta Sans. Títulos y cifras: Outfit (geométrica, moderna).
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mi Cartera · Gestión de gastos",
  description:
    "Cartera digital personal que funciona sin conexión y te avisa cuando estás por agotar tu presupuesto.",
  applicationName: "Mi Cartera",
  appleWebApp: { capable: true, title: "Mi Cartera", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f6faf8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${jakarta.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f6faf8] font-sans text-slate-700">
        <ProveedorToasts>{children}</ProveedorToasts>
        <RegistroSW />
      </body>
    </html>
  );
}
