/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect, useRef, useState} from 'react';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';

declare const __APP_BUILD_ID__: string;

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const gameUrl = `/assets/aistudio/Ruta_libre_a32be200.html?v=${encodeURIComponent(
    typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'latest',
  )}`;

  // El juego avisa si está en el menú: solo ahí se ofrece instalar, nunca encima de la partida.
  const [inMenu, setInMenu] = useState(true);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'dwl:menu') {
        setInMenu(Boolean(e.data.open));
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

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
    // sus páginas no quedan guardadas. Se guardan aquí, sin esperar a que termine la
    // instalación, para poder jugar sin conexión en cuanto esté lista.
    const savePages = async () => {
      const pages: [string, string][] = [
        ['ruta-libre-pages', '/'],
        ['ruta-libre-game-html', gameUrl],
      ];
      for (const [name, url] of pages) {
        const cache = await caches.open(name);
        if (!(await cache.match(url))) await cache.add(url);
      }
    };
    savePages().catch(() => {});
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

        {inMenu && (
          <div className="fixed right-4 top-12 z-40">
            <PWAInstallButton />
          </div>
        )}

        <OfflineIndicator />
      </div>
    </main>
  );
}
