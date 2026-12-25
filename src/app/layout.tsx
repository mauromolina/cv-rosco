import type { Metadata, Viewport } from "next";
import { Antonio, Inter } from "next/font/google";
import "./globals.css";

// Inter con el eje "opsz": en tamaños grandes se dibuja como Inter Display.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"] });
const antonio = Antonio({ variable: "--font-antonio", subsets: ["latin"], weight: ["600"] });

export const metadata: Metadata = {
  title: "Rosco · JCV Awards",
  description: "El rosco de los JCV Awards · Jóvenes de Cristo Viviente.",
  robots: { index: false, follow: false },
  icons: { icon: "/icon.png", shortcut: "/icon.png", apple: "/icon.png" },
};

export const viewport: Viewport = { themeColor: "#05061A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${inter.variable} ${antonio.variable}`}>{children}</body>
    </html>
  );
}
