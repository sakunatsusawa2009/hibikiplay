import { Upload } from 'lucide-react';
import { useRef } from 'react';
import { ActiveView } from '../types/music';

interface TopBarProps {
  activeView: ActiveView;
  hasCustomBackground: boolean;
  onChangeView: (view: ActiveView) => void;
  onTriggerUpload: () => void;
  onSecretVaultTrigger: () => void;
}

const NAV_ITEMS: { id: ActiveView; label: string }[] = [
  { id: 'library', label: 'Biblioteca' },
  { id: 'playlists', label: 'Listas' },
  { id: 'equalizer', label: 'Ecualizador' },
  { id: 'backgrounds', label: 'Fondos' },
];

export function TopBar({
  activeView,
  hasCustomBackground,
  onChangeView,
  onTriggerUpload,
  onSecretVaultTrigger,
}: TopBarProps) {
  const holdTimerRef = useRef<number | null>(null);

  const startHold = () => {
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      onSecretVaultTrigger();
    }, 650);
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  return (
    <header
      className={`min-h-14 pt-[env(safe-area-inset-top)] shrink-0 border-b border-[#22262E] px-4 lg:px-6 flex items-center justify-between gap-4 sm:gap-8 relative z-20 ${
        hasCustomBackground ? 'bg-[#0C0D10]/78 backdrop-blur-md' : 'bg-[#0C0D10]'
      }`}
    >
      <a
        href="#biblioteca"
        onClick={(e) => {
          e.preventDefault();
          onChangeView('library');
        }}
        onDoubleClick={(e) => {
          e.preventDefault();
          onSecretVaultTrigger();
        }}
        onPointerDown={startHold}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF5A1F]"
      >
        Hibiki
      </a>

      <nav aria-label="Navegación principal" className="flex items-center gap-4 sm:gap-7 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A1F] ${
                isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#FF5A1F]"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#FF5A1F] hover:bg-[#E84D15] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A1F]"
        >
          <Upload size={14} aria-hidden="true" />
          <span className="hidden sm:inline">Subir audio</span>
          <span className="sm:hidden">Subir</span>
        </button>
      </div>
    </header>
  );
}
