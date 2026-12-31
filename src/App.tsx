/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useRef} from 'react';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070a11] flex flex-col">
      <div className="relative flex-1 min-h-0 w-full">
        <iframe
          ref={iframeRef}
          src="/assets/aistudio/Ruta_libre_a32be200.html"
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
          }};
          className="w-full h-full border-0 block bg-[#070a11]"
        />

        <div className="fixed right-4 top-3.5 z-40">
          <PWAInstallButton />
        </div>

        <OfflineIndicator />
      </div>
    </main>
  );
}
