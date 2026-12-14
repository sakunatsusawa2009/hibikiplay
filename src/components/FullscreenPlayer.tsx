import {
  ChevronDown,
  Edit3,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RepeatMode, Track, VisualizerMode } from '../types/music';
import { formatTime } from '../utils/formatters';
import { getActiveLyricIndex, parseLyrics } from '../utils/lyricsParser';
import { AudioVisualizer } from './AudioVisualizer';
import { CoverArt } from './CoverArt';

interface FullscreenPlayerProps {
  isOpen: boolean;
  track: Track | null;
  dominantColor: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isFavorite: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  visualizerMode: VisualizerMode;
  analyserRef: React.RefObject<AnalyserNode | null>;
  onClose: () => void;
  onTogglePlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (t: number) => void;
  onToggleFavorite: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onOpenEqualizer: () => void;
  onOpenQueue: () => void;
  onSaveLyrics: (trackId: string, lyrics: string) => void;
}

export function FullscreenPlayer({
  isOpen,
  track,
  dominantColor,
  isPlaying,
  currentTime,
  duration,
  isFavorite,
  isShuffle,
  repeatMode,
  visualizerMode,
  analyserRef,
  onClose,
  onTogglePlayPause,
  onPrev,
  onNext,
  onSeek,
  onToggleFavorite,
  onToggleShuffle,
  onCycleRepeat,
  onOpenEqualizer,
  onOpenQueue,
  onSaveLyrics,
}: FullscreenPlayerProps) {
  const [showLyricsPanel, setShowLyricsPanel] = useState(false);
  const [isEditingLyrics, setIsEditingLyrics] = useState(false);
  const [draftLyrics, setDraftLyrics] = useState('');

  // Smooth slide-up entrance & 1:1 swipe-down gesture state
  const [entered, setEntered] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const lrcInputRef = useRef<HTMLInputElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);

  const gestureRef = useRef<{
    active: boolean;
    lockedVertical: boolean;
    startX: number;
    startY: number;
    startTime: number;
    lastY: number;
  }>({
    active: false,
    lockedVertical: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastY: 0,
  });

  const lyricLines = useMemo(() => parseLyrics(track?.lyrics), [track?.lyrics]);
  const activeLyricIdx = useMemo(
    () => getActiveLyricIndex(lyricLines, currentTime),
    [lyricLines, currentTime]
  );

  useEffect(() => {
    setIsEditingLyrics(false);
    setDraftLyrics(track?.lyrics || '');
  }, [track?.id, track?.lyrics]);

  useEffect(() => {
    if (showLyricsPanel && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIdx, showLyricsPanel]);

  // Animate slide-up whenever opened
  useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
      setDragY(0);
      setIsDragging(false);
      setEntered(false);
      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => setEntered(true));
      });
      return () => cancelAnimationFrame(raf);
    } else {
      setEntered(false);
    }
  }, [isOpen]);

  const triggerAnimatedClose = useCallback(() => {
    if (isClosing) return;
    setIsDragging(false);
    setIsClosing(true);
    window.setTimeout(() => {
      setDragY(0);
      setIsClosing(false);
      onClose();
    }, 200);
  }, [isClosing, onClose]);

  const canStartGesture = (target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    if (!el) return false;
    if (
      el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      el.closest('input') ||
      el.closest('textarea')
    ) {
      return false;
    }
    // If inside scrolled lyrics list and not at top, let list scroll normally
    if (
      lyricsScrollRef.current &&
      lyricsScrollRef.current.contains(el) &&
      lyricsScrollRef.current.scrollTop > 2
    ) {
      return false;
    }
    return true;
  };

  const startDrag = (clientX: number, clientY: number, target: EventTarget | null) => {
    if (!canStartGesture(target)) return;
    gestureRef.current = {
      active: true,
      lockedVertical: false,
      startX: clientX,
      startY: clientY,
      startTime: performance.now(),
      lastY: clientY,
    };
  };

  const moveDrag = (clientX: number, clientY: number) => {
    const g = gestureRef.current;
    if (!g.active) return;

    const dx = clientX - g.startX;
    const dy = clientY - g.startY;
    g.lastY = clientY;

    if (!g.lockedVertical) {
      if (dy > 8 && dy > Math.abs(dx) * 1.15) {
        g.lockedVertical = true;
        setIsDragging(true);
      } else if (Math.abs(dx) > 14 || dy < -10) {
        g.active = false;
        return;
      }
    }

    if (g.lockedVertical) {
      setDragY(Math.max(0, dy));
    }
  };

  const endDrag = () => {
    const g = gestureRef.current;
    if (!g.active) return;
    const wasLocked = g.lockedVertical;
    const finalDy = Math.max(0, g.lastY - g.startY);
    const elapsed = Math.max(1, performance.now() - g.startTime);
    const velocity = finalDy / elapsed; // px per ms

    g.active = false;
    g.lockedVertical = false;
    setIsDragging(false);

    if (!wasLocked) return;

    if (finalDy > 100 || (finalDy > 36 && velocity > 0.42)) {
      triggerAnimatedClose();
    } else {
      setDragY(0);
    }
  };

  if (!isOpen || !track) return null;

  const safeDuration = duration > 0 ? duration : track.duration || 0;
  const progressPct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const currentLyricText =
    activeLyricIdx >= 0 && lyricLines[activeLyricIdx]
      ? lyricLines[activeLyricIdx].text
      : 'Sin letra cargada · Toca para añadir';

  const handleLrcUpload = async (file: File) => {
    const text = await file.text();
    setDraftLyrics(text);
    onSaveLyrics(track.id, text);
    setIsEditingLyrics(false);
  };

  let transformStyle = 'translate3d(0, 100%, 0)';
  if (isClosing) {
    transformStyle = 'translate3d(0, 100%, 0)';
  } else if (isDragging || dragY > 0) {
    transformStyle = `translate3d(0, ${dragY}px, 0)`;
  } else if (entered) {
    transformStyle = 'translate3d(0, 0, 0)';
  }

  return (
    <div
      onTouchStart={(e) => {
        if (e.touches.length === 1) {
          startDrag(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }
      }}
      onTouchMove={(e) => {
        if (e.touches.length === 1) {
          moveDrag(e.touches[0].clientX, e.touches[0].clientY);
        }
      }}
      onTouchEnd={endDrag}
      onTouchCancel={endDrag}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button === 0) {
          startDrag(e.clientX, e.clientY, e.target);
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') {
          moveDrag(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse') endDrag();
      }}
      onPointerCancel={endDrag}
      className="fixed inset-0 z-50 flex flex-col justify-between px-5 sm:px-8 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-hidden touch-pan-x select-none"
      style={{
        background: `linear-gradient(180deg, ${dominantColor} 0%, #090A0D 94%)`,
        transform: transformStyle,
        transition: isDragging
          ? 'none'
          : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), background 700ms ease',
        willChange: 'transform',
      }}
    >
      <input
        ref={lrcInputRef}
        type="file"
        accept=".lrc,.txt,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleLrcUpload(f);
          e.target.value = '';
        }}
      />

      {track.coverUrl && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10">
          <img
            src={track.coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover blur-3xl scale-125 opacity-35 transition-opacity duration-500"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, ${dominantColor}cc 0%, rgba(9,10,13,0.92) 94%)`,
            }}
          />
        </div>
      )}

      {/* Tactile Swipe-Down Indicator + Top Row */}
      <div className="w-full max-w-xl mx-auto">
        <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-3" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={triggerAnimatedClose}
            aria-label="Minimizar reproductor"
            className="p-2 -ml-2 rounded-lg text-white/80 hover:text-white cursor-pointer"
          >
            <ChevronDown size={24} />
          </button>

          <div className="text-center min-w-0 px-4">
            <p className="text-[11px] font-medium text-white/60 truncate">{track.album}</p>
          </div>

          <button
            type="button"
            onClick={() => setShowLyricsPanel((v) => !v)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              showLyricsPanel ? 'bg-white/20 text-white' : 'text-white/75 hover:text-white'
            }`}
          >
            {showLyricsPanel ? 'Carátula' : 'Letra'}
          </button>
        </div>
      </div>

      {/* Center Stage: Album Cover OR Synchronized Lyrics */}
      <div className="my-4 w-full max-w-md mx-auto flex-1 flex items-center justify-center min-h-[240px]">
        {!showLyricsPanel ? (
          <div className="w-full max-w-[330px] sm:max-w-[380px] aspect-square rounded-2xl overflow-hidden shadow-2xl border border-white/10">
            <CoverArt
              src={track.coverUrl}
              alt={`Portada de ${track.title}`}
              accentColor={track.accentColor}
              sizeClass="w-full h-full"
              iconSize={56}
              isPlaying={isPlaying}
            />
          </div>
        ) : (
          <div className="w-full h-[330px] sm:h-[380px] flex flex-col rounded-2xl bg-black/25 border border-white/10 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
              <span className="text-xs font-medium text-white/70">Letra sincronizada</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => lrcInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] text-white cursor-pointer"
                >
                  <Upload size={11} />
                  <span>Cargar .lrc</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftLyrics(track.lyrics || '');
                    setIsEditingLyrics((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] text-white cursor-pointer"
                >
                  <Edit3 size={11} />
                  <span>{isEditingLyrics ? 'Cancelar' : 'Editar'}</span>
                </button>
              </div>
            </div>

            {isEditingLyrics ? (
              <div className="flex-1 flex flex-col gap-2.5">
                <textarea
                  value={draftLyrics}
                  onChange={(e) => setDraftLyrics(e.target.value)}
                  placeholder="Pega aquí la letra o formato LRC ([00:12.00] Verso...)"
                  className="flex-1 w-full p-3 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder:text-white/40 resize-none focus:outline-none focus:border-[#FF5A1F]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveLyrics(track.id, draftLyrics);
                    setIsEditingLyrics(false);
                  }}
                  className="self-end px-4 py-1.5 rounded-lg bg-[#FF5A1F] text-xs font-semibold text-white cursor-pointer"
                >
                  Guardar letra
                </button>
              </div>
            ) : lyricLines.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm text-white/75">Esta canción aún no tiene letra</p>
                <p className="mt-1 text-xs text-white/45">
                  Carga un archivo .lrc o pega la letra manualmente.
                </p>
              </div>
            ) : (
              <div ref={lyricsScrollRef} className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                {lyricLines.map((line, idx) => {
                  const isActive = idx === activeLyricIdx;
                  return (
                    <button
                      key={`${idx}-${line.text}`}
                      ref={isActive ? activeLineRef : undefined}
                      type="button"
                      onClick={() => {
                        if (line.time !== null) onSeek(line.time);
                      }}
                      className={`block w-full text-left transition-all cursor-pointer ${
                        isActive
                          ? 'text-white text-base sm:text-lg font-semibold'
                          : 'text-white/45 hover:text-white/75 text-sm'
                      }`}
                    >
                      {line.text}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Controls Block */}
      <div className="w-full max-w-xl mx-auto space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold text-white truncate">{track.title}</h2>
            <p className="mt-0.5 text-sm text-white/70 truncate">{track.artist}</p>
          </div>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? 'Quitar de favoritas' : 'Guardar en favoritas'}
            className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isFavorite ? 'text-[#FF5A1F]' : 'text-white/70 hover:text-white'
            }`}
          >
            <Heart size={20} className={isFavorite ? 'fill-current' : ''} />
          </button>
        </div>

        <div className="opacity-70">
          <AudioVisualizer
            analyserRef={analyserRef}
            isPlaying={isPlaying}
            mode={visualizerMode}
            height={28}
            barCount={44}
          />
        </div>

        {/* Progress Scrubber */}
        <div>
          <div className="relative h-5 flex items-center">
            <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full bg-white" style={{ width: `${progressPct}%` }} />
            </div>
            <input
              type="range"
              min={0}
              max={safeDuration || 100}
              step={0.1}
              value={Math.min(currentTime, safeDuration || 0)}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              className="studio-slider absolute inset-0 w-full h-full"
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-white/60 mt-1">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(safeDuration)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center justify-between py-1">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Aleatorio"
            className={`p-2 cursor-pointer ${
              isShuffle ? 'text-[#FF5A1F]' : 'text-white/65 hover:text-white'
            }`}
          >
            <Shuffle size={18} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Anterior"
            className="p-2 text-white cursor-pointer"
          >
            <SkipBack size={26} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            className="w-15 h-15 rounded-full bg-white text-[#0A0B0D] hover:scale-105 transition-transform flex items-center justify-center cursor-pointer"
          >
            {isPlaying ? (
              <Pause size={26} className="fill-current" />
            ) : (
              <Play size={26} className="fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Siguiente"
            className="p-2 text-white cursor-pointer"
          >
            <SkipForward size={26} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Repetir"
            className={`p-2 cursor-pointer ${
              repeatMode !== 'off' ? 'text-[#FF5A1F]' : 'text-white/65 hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
          </button>
        </div>

        {/* Bottom Utility Row */}
        <div className="pt-1 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenEqualizer();
            }}
            aria-label="Abrir ecualizador"
            className="p-2 rounded-lg text-white/65 hover:text-white cursor-pointer shrink-0"
          >
            <SlidersHorizontal size={18} />
          </button>

          <button
            type="button"
            onClick={() => setShowLyricsPanel((v) => !v)}
            className="flex-1 min-w-0 text-center text-xs text-white/80 hover:text-white truncate px-2 py-1 cursor-pointer"
          >
            {currentLyricText}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenQueue();
            }}
            aria-label="Abrir cola"
            className="p-2 rounded-lg text-white/65 hover:text-white cursor-pointer shrink-0"
          >
            <ListMusic size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
