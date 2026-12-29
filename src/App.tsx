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
          onLoad={() => iframeRef.current?.contentWindow?.focus()}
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
