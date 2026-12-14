import { Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/40 hover:bg-black/60 border border-white/15 text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download size={13} className="text-[#FF5A1F]" />
        <span>Instalar app</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#2A2F3A] bg-[#12141A] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Icono de Hibiki"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                />
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Instalar Hibiki en tu teléfono
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Úsala como app con acceso directo y sin conexión.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs text-zinc-300 leading-relaxed bg-[#181B22] border border-[#252A34] rounded-xl p-3.5">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <Share size={14} className="text-[#FF5A1F]" />
                  <span>En iPhone / iPad (Safari):</span>
                </p>
                <p>1. Toca el botón Compartir en la barra inferior de Safari.</p>
                <p>2. Desliza hacia abajo y elige «Añadir a pantalla de inicio».</p>
                <p>3. Pulsa «Añadir» arriba a la derecha.</p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-zinc-300 leading-relaxed bg-[#181B22] border border-[#252A34] rounded-xl p-3.5">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <Smartphone size={14} className="text-[#FF5A1F]" />
                  <span>Descargar desde Google Chrome:</span>
                </p>
                {isInIframe ? (
                  <>
                    <p>
                      1. Toca el botón naranja de abajo para abrir la app directamente en Chrome
                      (fuera de la vista previa).
                    </p>
                    <p>
                      2. En Chrome, toca el menú ⋮ arriba a la derecha y elige{' '}
                      <strong>«Instalar aplicación»</strong> o{' '}
                      <strong>«Añadir a pantalla de inicio»</strong> (en enlaces privados de vista
                      previa aparecerá como <em>Crear acceso directo</em>).
                    </p>
                  </>
                ) : (
                  <>
                    <p>1. Toca el menú ⋮ de Chrome arriba a la derecha.</p>
                    <p>
                      2. Pulsa <strong>«Instalar aplicación»</strong> o{' '}
                      <strong>«Añadir a pantalla de inicio»</strong>.
                    </p>
                    <p>
                      3. Si abriste un enlace privado con sesión de Google, Chrome solo mostrará{' '}
                      <strong>«Crear acceso directo»</strong>; confírmalo para guardarla con tu
                      portada en el inicio.
                    </p>
                  </>
                )}
              </div>
            )}

            {isInIframe && typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#FF5A1F] hover:bg-[#E84D15] text-xs font-semibold text-white transition-colors"
              >
                <ExternalLink size={14} />
                <span>Abrir en Chrome para instalar</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 rounded-xl bg-[#1D212A] hover:bg-[#262B37] text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
