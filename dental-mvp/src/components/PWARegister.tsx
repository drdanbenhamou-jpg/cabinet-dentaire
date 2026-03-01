'use client';
// src/components/PWARegister.tsx
// Enregistre le service worker côté client

import { useEffect } from 'react';

export default function PWARegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            console.log('[PWA] Service Worker enregistré:', reg.scope);
          })
          .catch((err) => {
            console.warn('[PWA] Service Worker échec:', err);
          });
      });
    }
  }, []);

  return null;
}
