import { Heart, ListMusic, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Playlist, Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface PlaylistsViewProps {
  playlists: Playlist[];
  allTracks: Track[];
  favoriteIds: Set<string>;
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onOpenFavorites: () => void;
  onPlayListTracks: (tracks: Track[]) => void;
}

export function PlaylistsView({
  playlists,
  allTracks,
  favoriteIds,
  onCreatePlaylist,
  onDeletePlaylist,
  onOpenPlaylist,
  onOpenFavorites,
  onPlayListTracks,
}: PlaylistsViewProps) {
  const [name, setName] = useState('');

  const trackMap = new Map(allTracks.map((t) => [t.id, t]));
  const favoriteTracks = allTracks.filter((t) => favoriteIds.has(t.id));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setName('');
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1D2028] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Listas de reproducción
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Organiza tus sesiones y colecciones guardadas en este navegador.
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nueva lista..."
            maxLength={40}
            className="w-44 sm:w-56 px-3 py-2 text-xs bg-[#121419] border border-[#242832] rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF5A1F]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FF5A1F] hover:bg-[#E84D15] text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} />
            <span>Crear</span>
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Favorites Built-in Card */}
        <div
          onClick={onOpenFavorites}
          className="group p-4 rounded-xl bg-[#121419] hover:bg-[#171A21] border border-[#22262E] transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-14 h-14 rounded-lg bg-[#FF5A1F]/15 border border-[#FF5A1F]/30 flex items-center justify-center text-[#FF5A1F] shrink-0">
              <Heart size={22} className="fill-current" />
            </div>
            {favoriteTracks.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayListTracks(favoriteTracks);
                }}
                aria-label="Reproducir favoritas"
                className="p-2.5 rounded-full bg-[#FF5A1F] text-white opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
              >
                <Play size={14} className="fill-current" />
              </button>
            )}
          </div>
          <div className="mt-4">
            <h3 className="font-display text-base font-semibold text-white">Favoritas</h3>
            <p className="mt-0.5 text-xs font-mono tabular-nums text-zinc-400">
              {favoriteTracks.length} {favoriteTracks.length === 1 ? 'pista' : 'pistas'}
            </p>
          </div>
        </div>

        {/* User Playlists */}
        {playlists.map((pl) => {
          const plTracks = pl.trackIds
            .map((id) => trackMap.get(id))
            .filter((t): t is Track => Boolean(t));
          const leadCover = plTracks.find((t) => t.coverUrl)?.coverUrl;

          return (
            <div
              key={pl.id}
              onClick={() => onOpenPlaylist(pl.id)}
              className="group p-4 rounded-xl bg-[#121419] hover:bg-[#171A21] border border-[#22262E] transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-3">
                {leadCover ? (
                  <CoverArt
                    src={leadCover}
                    alt={`Portada de ${pl.name}`}
                    sizeClass="w-14 h-14 rounded-lg"
                    iconSize={20}
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-[#1A1D24] border border-[#262A33] flex items-center justify-center text-zinc-400 shrink-0">
                    <ListMusic size={22} />
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  {plTracks.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayListTracks(plTracks);
                      }}
                      aria-label={`Reproducir ${pl.name}`}
                      className="p-2.5 rounded-full bg-[#FF5A1F] text-white opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Play size={14} className="fill-current" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePlaylist(pl.id);
                    }}
                    aria-label={`Eliminar lista ${pl.name}`}
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-[#20242E] transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="font-display text-base font-semibold text-white truncate">
                  {pl.name}
                </h3>
                <p className="mt-0.5 text-xs font-mono tabular-nums text-zinc-400">
                  {plTracks.length} {plTracks.length === 1 ? 'pista' : 'pistas'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
