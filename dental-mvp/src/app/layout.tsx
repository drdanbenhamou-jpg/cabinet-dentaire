// src/app/layout.tsx
import type { Metadata, Viewport } from 'next';
import './globals.css';
import PWARegister from '@/components/PWARegister';
import PWAInstallPrompt from '@/components/PWAInstallPrompt';

export const metadata: Metadata = {
  title: 'CabinetSync – Estimation Mutuelle Dentaire',
  description: 'Estimez votre remboursement mutuelle avant votre soin dentaire',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CabinetSync',
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    title: 'CabinetSync – Remboursement Mutuelle Dentaire',
    description: 'Estimez votre remboursement mutuelle avant votre soin dentaire',
  },
};

export const viewport: Viewport = {
  themeColor: '#1e3a5f',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        {/* PWA iOS */}
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/icon-152x152.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-192x192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="CabinetSync" />
        {/* Splash screen iOS (optionnel) */}
        <link rel="mask-icon" href="/icons/icon-512x512.png" color="#1e3a5f" />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased">
        <PWARegister />
        {children}
        <PWAInstallPrompt />
      </body>
    </html>
  );
}
