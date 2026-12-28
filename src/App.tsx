/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect, useRef, useState} from 'react';
import {Map as MapIcon} from 'lucide-react';
import {RealMapView} from './maps/RealMapView';

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [showMap, setShowMap] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const handleOpenMap = () => {
    try {
      const iframeDoc = iframeRef.current?.contentDocument;
      if (iframeDoc?.pointerLockElement) iframeDoc.exitPointerLock();
    } catch {
      // ignore cross-document pointer lock restrictions
    }
    setShowMap(true);
  };

  const handleBackToSim = () => {
    setShowMap(false);
    window.requestAnimationFrame(() => {
      iframeRef.current?.contentWindow?.focus();
    });
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#101820] flex flex-col">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800">
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="relative flex-1 min-h-0 w-full">
        {/* Keep the 3D simulator mounted so position, bike and camera persist */}
        <iframe
          ref={iframeRef}
          src="/assets/aistudio/Ruta_libre_a32be200.html"
          title="Drive With Lag"
          allow="gamepad; autoplay; fullscreen"
          onLoad={() => iframeRef.current?.contentWindow?.focus()}
          className={`w-full h-full border-0 block bg-[#070a11] ${
            showMap ? 'invisible pointer-events-none' : 'visible'
          }`}
        />

        {!showMap && (
          <button
            type="button"
            onClick={handleOpenMap}
            className="fixed right-48 top-3.5 z-40 inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#0b0f17]/88 hover:bg-[#c81c1a] text-white px-3 py-1.5 text-xs font-bold tracking-wider uppercase shadow-lg backdrop-blur-sm transition-colors cursor-pointer">
            <MapIcon className="w-3.5 h-3.5" />
            Mapa real
          </button>
        )}

        {showMap && (
          <div className="absolute inset-0 z-30">
            <RealMapView onBackToSim={handleBackToSim} />
          </div>
        )}
      </div>
    </main>
  );
}
