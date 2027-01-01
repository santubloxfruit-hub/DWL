import {useState} from 'react';
import {useOnlineStatus, usePWAInstall} from './usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Solo donde de verdad se puede instalar: navegadores que lo ofrecen, o Safari en iOS (con guía).
  // El EXE (Electron) nunca lo ofrece, así que ahí no aparece.
  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 rounded-[2px] bg-[#282f34]/85 hover:bg-[#e9edef] text-[#f3f6f7] hover:text-[#14181b] px-3 py-2 text-[13px] leading-tight cursor-pointer">
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        Instalar app
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowGuide(false)}>
          <div
            className="relative w-full max-w-md rounded-[3px] bg-[#1a1f23] p-5 text-[#f3f6f7]"
            onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Cerrar"
              className="absolute right-4 top-4 rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
            <h3 className="text-lg font-bold">
              Instalar en iPhone / iPad
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              1. Pulsa el botón <strong>Compartir</strong> en Safari.
              <br />
              2. Baja y pulsa <strong>Añadir a pantalla de inicio</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-[2px] bg-[#ff9a2e] hover:bg-white py-2.5 text-sm font-bold text-[#14181b] cursor-pointer">
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-600/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Sin conexión — usando caché local
    </div>
  );
}
