/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect, useRef} from 'react';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';

declare const __APP_BUILD_ID__: string;

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const gameUrl = `/assets/aistudio/Ruta_libre_a32be200.html?v=${encodeURIComponent(
    typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'latest',
  )}`;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Remove legacy caches / stale SW registrations that previously pinned old HTML builds
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((reg) => {
            if (import.meta.env.DEV) {
              reg.unregister().catch(() => {});
            } else {
              reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    }
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => {
          keys.forEach((k) => {
            if (k.startsWith('workbox-precache')) {
              caches.delete(k).catch(() => {});
            }
          });
        })
        .catch(() => {});
    }
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070a11] flex flex-col">
      <div className="relative flex-1 min-h-0 w-full">
        <iframe
          ref={iframeRef}
          src={gameUrl}
          title="Ruta libre"
          allow="gamepad; autoplay; fullscreen"
          onLoad={() => iframeRef.current?.contentWindow?.focus()}
          className="w-full h-full border-0 block bg-[#070a11]"
        />

        <div className="fixed right-4 top-12 z-40">
          <PWAInstallButton />
        </div>

        <OfflineIndicator />
      </div>
    </main>
  );
}
