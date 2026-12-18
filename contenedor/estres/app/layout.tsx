import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Panel de Estrés - Servidor de Aplicaciones",
  description:
    "Aplicación web de generación de carga controlada (HTTP flood, query flood, insert flood y lock contention) para el mini-proyecto de Sistemas Operativos.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
