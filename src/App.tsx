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

  // Si se abrió una copia guardada y ya hay una versión nueva en el servidor, se recarga
  // sola. Nunca en mitad de una partida: espera a estar en el menú.
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
    const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
    const check = async () => {
      if (!mine || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/?check=${Date.now()}`, {cache: 'no-store'});
        const html = res.ok ? await res.text() : '';
        if (html.includes('id="root"') && !html.includes(new URL(mine.src).pathname)) setStale(true);
      } catch {
        // sin conexión: se sigue con la copia guardada
      }
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  useEffect(() => {
    // Una sola recarga por minuto como mucho, por si el servidor aún reparte las dos versiones.
    if (!stale || !inMenu || Date.now() - Number(sessionStorage.getItem('dwl_reload') || 0) < 60000) return;
    sessionStorage.setItem('dwl_reload', String(Date.now()));
    window.location.reload();
  }, [stale, inMenu]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070a11] flex flex-col">
      <div className="relative flex-1 min-h-0 w-full">
        <iframe
          ref={iframeRef}
          src={gameUrl}
          title="Ruta libre"
          allow="gamepad; autoplay; fullscreen"
          onLoad={() => {
            const frame = iframeRef.current;
            const doc = frame?.contentDocument;
            if (doc && !doc.documentElement.dataset.dwlBikeImagesInstalled) {
              doc.documentElement.dataset.dwlBikeImagesInstalled = 'true';
              const images = [
                'https://www.yamaha-motor.eu/content/dam/yamaha-motor-europe-migrated/at-assets/kampagnen/studio3.jpg',
                './image_a6e0371c.png',
                'https://storage.kawasaki.eu/public/kawasaki.eu/en-EU/model/19ZR900B_40SGY1DLS1CG_A.jpg',
                'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Honda_CBR1000RR_Fireblade_-_Indonesia_International_Motor_Show_2017_-_Side_view_-_April_30_2017.jpg/960px-Honda_CBR1000RR_Fireblade_-_Indonesia_International_Motor_Show_2017_-_Side_view_-_April_30_2017.jpg',
                'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/BMW_S1000RR_NEC_Birmingham_2009.jpg/960px-BMW_S1000RR_NEC_Birmingham_2009.jpg'
              ];
              const style = doc.createElement('style');
              style.textContent = '.bc-photo{width:100%;height:82px;display:block;object-fit:contain;object-position:center;background:#eef1f5;border:1px solid rgba(255,255,255,.12);border-radius:6px;padding:3px;box-sizing:border-box}';
              doc.head.appendChild(style);

              const addPhotos = () => {
                doc.querySelectorAll('#bikeCards .bike-card').forEach((card, index) => {
                  if (card.querySelector('.bc-photo') || !images[index]) return;
                  const photo = doc.createElement('img');
                  photo.className = 'bc-photo';
                  photo.src = images[index];
                  photo.alt = 'Foto de referencia: ' + (card.querySelector('.bc-name')?.textContent?.trim() || 'motocicleta');
                  photo.loading = 'lazy';
                  photo.decoding = 'async';
                  photo.onerror = () => { photo.hidden = true; };
                  card.insertBefore(photo, card.firstChild);
                });
              };

              const cards = doc.getElementById('bikeCards');
              if (cards) {
                new MutationObserver(addPhotos).observe(cards, {childList:true});
                addPhotos();
              }
            }
            frame?.contentWindow?.focus();
          }}
          className="w-full h-full border-0 block bg-[#070a11]"
        />

        {inMenu && (
          <div className="fixed right-4 top-12 max-sm:top-24 z-40">
            <PWAInstallButton />
          </div>
        )}

        <OfflineIndicator />
      </div>
    </main>
  );
}
