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
    if (!('serviceWorker' in navigator) || !('caches' in window)) return;

    if (import.meta.env.DEV) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((reg) => reg.unregister()))
        .catch(() => {});
      return;
    }

    // La primera visita carga antes de que el service worker tome el control, así que
    // sus páginas no quedan guardadas. Se guardan aquí para poder jugar sin conexión.
    navigator.serviceWorker.ready
      .then(async () => {
        const pages: [string, string][] = [
          ['ruta-libre-pages', '/'],
          ['ruta-libre-game-html', gameUrl],
        ];
        for (const [name, url] of pages) {
          const cache = await caches.open(name);
          if (!(await cache.match(url))) await cache.add(url);
        }
      })
      .catch(() => {});
  }, [gameUrl]);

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
