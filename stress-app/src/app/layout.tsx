import './globals.css';

export const metadata = {
  title: 'StressLab - Servidor Bajo Estrés',
  description: 'Dashboard de generación de carga HTTP y PostgreSQL',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
