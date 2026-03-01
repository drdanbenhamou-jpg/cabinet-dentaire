'use client';
// src/components/PWAInstallPrompt.tsx
// Affiche une bannière "Installer l'appli" sur mobile

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Détecter si déjà installé
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    // Détecter iOS (Safari)
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIsIOS(ios);

    // Déjà fermé manuellement ?
    const dismissed = localStorage.getItem('pwa-banner-dismissed');
    if (dismissed) return;

    if (ios) {
      // Sur iOS, on montre les instructions manuelles
      setTimeout(() => setShowBanner(true), 3000);
      return;
    }

    // Android / Chrome : écouter l'event natif
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setIsInstalled(true);
      setDeferredPrompt(null);
    }
    setShowBanner(false);
  }

  function handleDismiss() {
    setShowBanner(false);
    localStorage.setItem('pwa-banner-dismissed', '1');
  }

  if (!showBanner || isInstalled) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 safe-area-bottom">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 max-w-md mx-auto">
        <div className="flex items-start gap-3">
          {/* Icon */}
          <div className="w-12 h-12 bg-blue-900 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">
            🦷
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-800 text-sm">Installer l'appli</p>
            <p className="text-slate-500 text-xs mt-0.5">
              Accédez à votre dossier directement depuis votre écran d'accueil
            </p>

            {/* iOS instructions */}
            {isIOS && (
              <div className="mt-2 bg-blue-50 rounded-lg p-2 text-xs text-blue-800">
                Appuyez sur <strong>⬆️ Partager</strong> puis
                <strong> "Sur l'écran d'accueil"</strong>
              </div>
            )}
          </div>

          {/* Close */}
          <button
            onClick={handleDismiss}
            className="text-slate-400 hover:text-slate-600 text-xl leading-none flex-shrink-0 -mt-1"
          >
            ×
          </button>
        </div>

        {/* Install button (Android/Chrome) */}
        {!isIOS && deferredPrompt && (
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleDismiss}
              className="flex-1 py-2 text-sm text-slate-500 hover:text-slate-700"
            >
              Plus tard
            </button>
            <button
              onClick={handleInstall}
              className="flex-1 bg-blue-900 text-white py-2 rounded-xl text-sm font-medium hover:bg-blue-800 transition-colors"
            >
              📲 Installer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
