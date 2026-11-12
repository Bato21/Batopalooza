import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bato cumple 24",
  description:
    "Sábado 21 de noviembre · Santiago. Regístrate, elige tus canciones y recibe tu invitación.",
  openGraph: {
    title: "Bato cumple 24",
    description: "Estás invitado. Regístrate y elige tus canciones.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b10",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  // Sin `maximumScale`: bloquear el zoom rompe la galería (nadie puede acercar
  // una foto) y deja fuera a quien necesita agrandar el texto.
  viewportFit: "cover",
  // Con el teclado abierto, el viewport se encoge en vez de taparlo todo: así
  // el botón "Continuar" del onboarding no queda debajo del teclado.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${bricolage.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <div className="aurora" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
