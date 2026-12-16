import type { Metadata, Viewport } from 'next';
import { Press_Start_2P, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const pressStart2P = Press_Start_2P({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-pixel',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const FAVICON_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' fill='%230b0e14'/%3E%3Crect x='7' y='2' width='2' height='2' fill='%23ccffff'/%3E%3Crect x='6' y='4' width='4' height='2' fill='%2300f5d4'/%3E%3Crect x='5' y='6' width='6' height='3' fill='%2300f5d4'/%3E%3Crect x='3' y='9' width='10' height='3' fill='%2300f5d4'/%3E%3Crect x='7' y='7' width='2' height='2' fill='%2305070e'/%3E%3Crect x='4' y='12' width='2' height='2' fill='%23ffb703'/%3E%3Crect x='10' y='12' width='2' height='2' fill='%23ffb703'/%3E%3C/svg%3E";

export const metadata: Metadata = {
  title: '0xSWARM — 8-Bit Arcade Survival',
  description:
    'Survive relentless cyber swarms in 0xSWARM, a high-speed 8-bit retro arcade survival shooter with real-time weapon evolutions, phase dash, boss fights, and chiptune audio.',
  icons: {
    icon: FAVICON_SVG,
    shortcut: FAVICON_SVG,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0b0e14',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${pressStart2P.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-mono bg-[#0b0e14] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
