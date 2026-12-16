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

export const metadata: Metadata = {
  title: '0xSWARM — 8-Bit Arcade Survival',
  description:
    'Survive relentless cyber swarms in 0xSWARM, a high-speed 8-bit retro arcade survival shooter with real-time weapon evolutions, phase dash, boss fights, and chiptune audio.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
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
