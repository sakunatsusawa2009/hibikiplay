import {
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RepeatMode, Track } from '../types/music';
import { formatTime } from '../utils/formatters';
import { CoverArt } from './CoverArt';

interface TransportBarProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  hasCustomBackground: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  isFavorite: boolean;
  queueCount: number;
  onTogglePlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: () => void;
  onOpenQueue: () => void;
  onOpenMobileSheet: () => void;
}

export function TransportBar({
  currentTrack,
  isPlaying,
  isLoadingAudio,
  hasCustomBackground,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffle,
  repeatMode,
  isFavorite,
  queueCount,
  onTogglePlayPause,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onOpenQueue,
  onOpenMobileSheet,
}: TransportBarProps) {
  const safeDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const progressPct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const volPct = Math.round((isMuted ? 0 : volume) * 100);

  return (
    <footer
      className={`shrink-0 border-t border-[#22262E] px-3 sm:px-6 min-h-[74px] sm:min-h-[84px] pb-[env(safe-area-inset-bottom)] flex items-center justify-between gap-3 sm:gap-6 select-none z-20 ${
        hasCustomBackground ? 'bg-[#0C0D10]/82 backdrop-blur-md' : 'bg-[#0C0D10]'
      }`}
    >
      {/* Left: Track Info */}
      <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-initial sm:w-[260px] lg:w-[290px]">
        {currentTrack ? (
          <>
            <button
              type="button"
              onClick={onOpenMobileSheet}
              title="Abrir reproductor a pantalla completa"
              className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
            >
              <CoverArt
                src={currentTrack.coverUrl}
                alt={`Portada de ${currentTrack.title}`}
                accentColor={currentTrack.accentColor}
                sizeClass="w-11 h-11 sm:w-12 sm:h-12 rounded-lg"
                iconSize={18}
                isPlaying={isPlaying}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate group-hover:text-[#FF5A1F] transition-colors">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-zinc-400 truncate">{currentTrack.artist}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={isFavorite ? 'Quitar de favoritas' : 'Guardar en favoritas'}
              className={`hidden sm:inline-flex p-2 rounded-md transition-colors cursor-pointer shrink-0 ${
                isFavorite ? 'text-[#FF5A1F]' : 'text-zinc-500 hover:text-white'
              }`}
            >
              <Heart size={15} className={isFavorite ? 'fill-current' : ''} />
            </button>
          </>
        ) : (
          <p className="text-xs text-zinc-500">Sin pista seleccionada</p>
        )}
      </div>

      {/* Center: Playback Controls + Scrubber */}
      <div className="flex flex-col items-center sm:flex-1 max-w-xl gap-1.5">
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Reproducción aleatoria"
            aria-pressed={isShuffle}
            className={`hidden sm:inline-flex p-2 rounded-md transition-colors cursor-pointer ${
              isShuffle ? 'text-[#FF5A1F]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Shuffle size={15} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!currentTrack}
            aria-label="Pista anterior"
            className="p-2 rounded-md text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer transition-colors"
          >
            <SkipBack size={18} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            disabled={!currentTrack || isLoadingAudio}
            aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            className="w-10 h-10 rounded-full bg-white hover:bg-[#FF5A1F] text-[#0A0B0D] hover:text-white flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer shrink-0"
          >
            {isPlaying ? (
              <Pause size={18} className="fill-current" />
            ) : (
              <Play size={18} className="fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!currentTrack}
            aria-label="Siguiente pista"
            className="p-2 rounded-md text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer transition-colors"
          >
            <SkipForward size={18} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Modo repetición: ${repeatMode}`}
            className={`hidden sm:inline-flex p-2 rounded-md transition-colors cursor-pointer ${
              repeatMode !== 'off' ? 'text-[#FF5A1F]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
          </button>
        </div>

        {/* Desktop Progress Bar */}
        <div className="hidden sm:flex items-center gap-2.5 w-full">
          <span className="w-10 text-right text-[11px] font-mono tabular-nums text-zinc-400">
            {formatTime(currentTime)}
          </span>

          <div className="relative flex-1 h-4 flex items-center group">
            <div className="w-full h-1 rounded-full bg-[#242833] overflow-hidden">
              <div
                className="h-full bg-[#FF5A1F] transition-[width] duration-75"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={safeDuration || 100}
              step={0.1}
              value={Math.min(currentTime, safeDuration || 0)}
              disabled={!currentTrack || safeDuration <= 0}
              aria-label="Progreso de reproducción"
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              className="studio-slider absolute inset-0 w-full h-full"
            />
          </div>

          <span className="w-10 text-right text-[11px] font-mono tabular-nums text-zinc-500">
            {formatTime(safeDuration)}
          </span>
        </div>
      </div>

      {/* Right: Queue & Volume */}
      <div className="flex items-center justify-end gap-2 sm:gap-3 md:w-[220px] lg:w-[260px]">
        <button
          type="button"
          onClick={onOpenQueue}
          aria-label="Abrir cola de reproducción"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-zinc-400 hover:text-white hover:bg-[#171A22] transition-colors cursor-pointer"
        >
          <ListMusic size={16} />
          {queueCount > 0 && (
            <span className="font-mono tabular-nums text-[11px] text-[#FF5A1F]">
              {queueCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
          className="hidden md:inline-flex p-1.5 rounded-md text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>

        <div className="hidden md:flex relative w-24 h-4 items-center">
          <div className="w-full h-1 rounded-full bg-[#242833] overflow-hidden">
            <div className="h-full bg-zinc-200" style={{ width: `${volPct}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            aria-label="Volumen"
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="studio-slider absolute inset-0 w-full h-full"
          />
        </div>

        <span className="hidden md:inline-block w-8 text-right text-[11px] font-mono tabular-nums text-zinc-500">
          {volPct}%
        </span>
      </div>
    </footer>
  );
}
