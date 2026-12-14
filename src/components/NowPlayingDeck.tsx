import { Gauge, Heart, Maximize2, SlidersHorizontal } from 'lucide-react';
import { useMemo } from 'react';
import { Track, VisualizerMode } from '../types/music';
import { getActiveLyricIndex, parseLyrics } from '../utils/lyricsParser';
import { AudioVisualizer } from './AudioVisualizer';
import { CoverArt } from './CoverArt';

interface NowPlayingDeckProps {
  track: Track | null;
  dominantColor: string;
  currentTime: number;
  isPlaying: boolean;
  isFavorite: boolean;
  hasCustomBackground: boolean;
  visualizerMode: VisualizerMode;
  playbackRate: number;
  analyserRef: React.RefObject<AnalyserNode | null>;
  onToggleFavorite: () => void;
  onChangeVisualizerMode: (mode: VisualizerMode) => void;
  onCyclePlaybackRate: () => void;
  onOpenEqualizer: () => void;
  onOpenFullscreen: () => void;
}

export function NowPlayingDeck({
  track,
  dominantColor,
  currentTime,
  isPlaying,
  isFavorite,
  hasCustomBackground,
  visualizerMode,
  playbackRate,
  analyserRef,
  onToggleFavorite,
  onChangeVisualizerMode,
  onCyclePlaybackRate,
  onOpenEqualizer,
  onOpenFullscreen,
}: NowPlayingDeckProps) {
  const lyricLines = useMemo(() => parseLyrics(track?.lyrics), [track?.lyrics]);
  const activeIdx = useMemo(
    () => getActiveLyricIndex(lyricLines, currentTime),
    [lyricLines, currentTime]
  );
  const currentLyric =
    activeIdx >= 0 && lyricLines[activeIdx] ? lyricLines[activeIdx].text : null;

  if (!track) {
    return (
      <aside
        className={`hidden xl:flex flex-col w-[350px] shrink-0 border-l border-[#22262E] p-6 justify-center items-center text-center relative z-10 ${
          hasCustomBackground ? 'bg-[#0D0F13]/70 backdrop-blur-md' : 'bg-[#0D0F13]'
        }`}
      >
        <p className="text-sm font-medium text-zinc-300">Ninguna pista activa</p>
        <p className="mt-1 text-xs text-zinc-500">
          Selecciona una pista de la biblioteca para empezar a escuchar.
        </p>
      </aside>
    );
  }

  return (
    <aside
      className="hidden xl:flex flex-col w-[350px] shrink-0 border-l border-[#22262E] p-6 overflow-y-auto relative z-10 transition-colors duration-700"
      style={{
        background: hasCustomBackground
          ? `linear-gradient(180deg, ${dominantColor}cc 0%, rgba(11,13,18,0.88) 100%)`
          : `linear-gradient(180deg, ${dominantColor} 0%, #0D0F13 85%)`,
      }}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xs font-medium text-white/65">En reproducción</h2>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenEqualizer}
            className="inline-flex items-center gap-1.5 text-xs text-white/70 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal size={13} />
            <span>Ecualizador</span>
          </button>
          <button
            type="button"
            onClick={onOpenFullscreen}
            title="Expandir reproductor"
            aria-label="Expandir reproductor"
            className="p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      {/* Dominant Visual Anchor: 1:1 Cover Art */}
      <button
        type="button"
        onClick={onOpenFullscreen}
        className="w-full aspect-square rounded-xl overflow-hidden border border-white/10 bg-[#14171D] shadow-xl cursor-pointer group relative"
      >
        <CoverArt
          src={track.coverUrl}
          alt={`Carátula de ${track.title}`}
          accentColor={track.accentColor}
          sizeClass="w-full h-full"
          iconSize={48}
          isPlaying={isPlaying}
        />
      </button>

      {/* Track Title & Unboxed Metadata */}
      <div className="mt-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold text-white leading-snug">
            {track.title}
          </h3>
          <p className="mt-1 text-sm text-white/70 truncate">
            {track.artist}
            <span className="mx-1.5 text-white/40" aria-hidden="true">
              ·
            </span>
            <span>{track.album}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={isFavorite ? 'Quitar de favoritas' : 'Añadir a favoritas'}
          className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
            isFavorite
              ? 'border-[#FF5A1F]/40 bg-[#FF5A1F]/15 text-[#FF5A1F]'
              : 'border-white/15 bg-black/20 text-white/70 hover:text-white'
          }`}
        >
          <Heart size={16} className={isFavorite ? 'fill-current' : ''} />
        </button>
      </div>

      {/* Clean Technical Metadata Line */}
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono tabular-nums text-white/55">
        <span>{track.genre}</span>
        <span aria-hidden="true">·</span>
        <span>{track.format}</span>
        {track.bpm && (
          <>
            <span aria-hidden="true">·</span>
            <span>{track.bpm} BPM</span>
          </>
        )}
      </div>

      {/* Live Spectrum / Waveform Visualizer */}
      <div className="mt-5 pt-4 border-t border-white/10">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-medium text-white/70">Monitor de señal</span>
          <div className="inline-flex p-0.5 bg-black/30 border border-white/10 rounded-md">
            <button
              type="button"
              onClick={() => onChangeVisualizerMode('bars')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                visualizerMode === 'bars'
                  ? 'bg-white/20 text-white'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              Espectro
            </button>
            <button
              type="button"
              onClick={() => onChangeVisualizerMode('wave')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                visualizerMode === 'wave'
                  ? 'bg-white/20 text-white'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              Onda
            </button>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-black/30 border border-white/10">
          <AudioVisualizer
            analyserRef={analyserRef}
            isPlaying={isPlaying}
            mode={visualizerMode}
            height={68}
            barCount={34}
          />
        </div>
      </div>

      {/* Live Lyric Line Preview */}
      <button
        type="button"
        onClick={onOpenFullscreen}
        className="mt-4 px-3 py-2.5 rounded-xl bg-black/25 hover:bg-black/35 border border-white/10 text-left transition-colors cursor-pointer"
      >
        <p className="text-[11px] text-white/50">Letra en curso</p>
        <p className="mt-0.5 text-xs font-medium text-white/90 truncate">
          {currentLyric || 'Toca para ver o añadir letra'}
        </p>
      </button>

      {/* Playback Speed Control */}
      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
        <span className="text-xs text-white/65">Velocidad</span>
        <button
          type="button"
          onClick={onCyclePlaybackRate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/25 hover:bg-black/40 border border-white/10 text-xs font-mono tabular-nums text-white transition-colors cursor-pointer"
        >
          <Gauge size={13} className="text-[#FF5A1F]" />
          <span>{playbackRate.toFixed(2)}×</span>
        </button>
      </div>
    </aside>
  );
}
