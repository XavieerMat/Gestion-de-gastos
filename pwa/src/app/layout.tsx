import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ProveedorToasts } from "@/components/Toasts";
import { RegistroSW } from "@/components/RegistroSW";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mi Cartera · Gestión de gastos",
  description:
    "Cartera digital personal que funciona sin conexión y te avisa cuando estás por agotar tu presupuesto.",
  applicationName: "Mi Cartera",
  appleWebApp: { capable: true, title: "Mi Cartera", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png", icon: "/icon-192x192.png" },
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50">
        <ProveedorToasts>{children}</ProveedorToasts>
        <RegistroSW />
      </body>
    </html>
  );
}
