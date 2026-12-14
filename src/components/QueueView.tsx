import { ArrowDown, ArrowUp, Play, Trash2, X } from 'lucide-react';
import { Track } from '../types/music';
import { formatTime } from '../utils/formatters';
import { CoverArt } from './CoverArt';

interface QueueViewProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  queueTracks: Track[];
  onPlayTrack: (track: Track) => void;
  onMoveQueueItem: (index: number, direction: 'up' | 'down') => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
}

export function QueueView({
  currentTrack,
  isPlaying,
  queueTracks,
  onPlayTrack,
  onMoveQueueItem,
  onRemoveFromQueue,
  onClearQueue,
}: QueueViewProps) {
  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1D2028] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Cola de reproducción
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Ordena o elimina las próximas pistas programadas.
          </p>
        </div>

        {queueTracks.length > 0 && (
          <button
            type="button"
            onClick={onClearQueue}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#14171D] hover:bg-[#1C2029] border border-[#242832] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trash2 size={13} />
            <span>Limpiar cola</span>
          </button>
        )}
      </div>

      {/* Now Playing */}
      {currentTrack && (
        <div>
          <h2 className="text-xs font-medium text-zinc-500 mb-2.5">Sonando ahora</h2>
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#151820] border border-[#252933]">
            <div className="flex items-center gap-3 min-w-0">
              <CoverArt
                src={currentTrack.coverUrl}
                alt={`Portada de ${currentTrack.title}`}
                accentColor={currentTrack.accentColor}
                sizeClass="w-12 h-12 rounded-lg"
                iconSize={18}
                isPlaying={isPlaying}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#FF5A1F] truncate">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  {currentTrack.artist} · {currentTrack.album}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums text-zinc-400 shrink-0">
              {formatTime(currentTrack.duration)}
            </span>
          </div>
        </div>
      )}

      {/* Next Up */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-xs font-medium text-zinc-500">
            Siguientes ({queueTracks.length})
          </h2>
        </div>

        {queueTracks.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-xl border border-dashed border-[#232732] bg-[#101217]">
            <p className="text-sm font-medium text-zinc-300">La cola está vacía</p>
            <p className="mt-1 text-xs text-zinc-500">
              Usa el icono de añadir a la cola en cualquier pista de tu biblioteca.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#171A21] border border-[#20242C] rounded-xl bg-[#0F1116]">
            {queueTracks.map((track, idx) => (
              <div
                key={`${track.id}-${idx}`}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#151820] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onPlayTrack(track)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                >
                  <span className="w-6 text-xs font-mono tabular-nums text-zinc-500 group-hover:hidden text-center">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <Play
                    size={14}
                    className="w-6 hidden group-hover:block text-[#FF5A1F] fill-current shrink-0"
                  />
                  <CoverArt
                    src={track.coverUrl}
                    alt={`Portada de ${track.title}`}
                    accentColor={track.accentColor}
                    sizeClass="w-10 h-10 rounded-md"
                    iconSize={15}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">
                      {track.title}
                    </p>
                    <p className="text-xs text-zinc-400 truncate">
                      {track.artist} · {formatTime(track.duration)}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveQueueItem(idx, 'up')}
                    aria-label="Subir en la cola"
                    className="p-1.5 rounded text-zinc-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === queueTracks.length - 1}
                    onClick={() => onMoveQueueItem(idx, 'down')}
                    aria-label="Bajar en la cola"
                    className="p-1.5 rounded text-zinc-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(idx)}
                    aria-label="Quitar de la cola"
                    className="p-1.5 rounded text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
