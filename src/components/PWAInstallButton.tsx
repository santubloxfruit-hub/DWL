import {Download, X} from 'lucide-react';
import {useState} from 'react';
import {useOnlineStatus, usePWAInstall} from './usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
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
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#0b0f17]/88 hover:bg-[#c81c1a] text-white px-3 py-1.5 text-xs font-bold tracking-wider uppercase shadow-lg backdrop-blur-sm transition-colors cursor-pointer">
        <Download className="w-3.5 h-3.5" />
        Instalar Windows
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowGuide(false)}>
          <div
            className="relative w-full max-w-md rounded-xl border border-white/15 bg-[#0b1019] p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Cerrar"
              className="absolute right-4 top-4 rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-extrabold tracking-wide uppercase">
              Instalar Ruta libre en {isIOS ? 'iPhone / iPad' : 'Windows'}
            </h3>
            {isIOS ? (
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                1. Pulsa el botón <strong>Compartir</strong> en Safari.
                <br />
                2. Baja y pulsa <strong>Añadir a pantalla de inicio</strong>.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-white/80">
                <p>
                  <strong>Microsoft Edge o Chrome (recomendado):</strong>
                </p>
                <p>
                  1. Abre el enlace de la app en Edge o Chrome.
                  <br />
                  2. Pulsa el icono de <strong>Instalar app</strong> en la
                  barra de direcciones (o menú <strong>⋯ → Aplicaciones → Instalar Ruta libre</strong>).
                  <br />
                  3. Se abrirá en su propia ventana de Windows con acceso
                  directo en el escritorio y modo sin conexión.
                </p>
                <p className="pt-2 text-xs text-white/60">
                  Si prefieres un archivo <strong>.exe</strong> instalable, el
                  proyecto incluye la carpeta <code>electron/</code> y la guía{' '}
                  <code>WINDOWS_EXE.md</code> para compilarlo con Electron en tu
                  PC Windows.
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#c81c1a] hover:bg-[#e02422] py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors cursor-pointer">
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
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-600/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Sin conexión — usando caché local
    </div>
  );
}
