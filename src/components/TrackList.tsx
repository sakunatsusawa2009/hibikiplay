import {
  ArrowLeft,
  Disc,
  Folder,
  FolderSync,
  Heart,
  ListPlus,
  MoreVertical,
  Pause,
  Play,
  Search,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { LibrarySubTab, Playlist, Track } from '../types/music';
import { formatTime } from '../utils/formatters';
import { CoverArt } from './CoverArt';
import { PWAInstallButton } from './PWAInstallButton';

interface TrackListProps {
  title: string;
  subtitle: string;
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  hasFolderOrLocalMusic: boolean;
  favoriteIds: Set<string>;
  playlists: Playlist[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sourceFilter: 'all' | 'studio' | 'local';
  onSourceFilterChange: (f: 'all' | 'studio' | 'local') => void;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onToggleFavorite: (trackId: string) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onMoveToVault: (trackId: string) => void;
  onDeleteLocalTrack: (trackId: string) => void;
  onTriggerUpload: () => void;
  onLinkAutoFolder: () => void;
}

export function TrackList({
  title,
  subtitle,
  tracks,
  currentTrackId,
  isPlaying,
  hasFolderOrLocalMusic,
  favoriteIds,
  playlists,
  searchQuery,
  onSearchChange,
  sourceFilter,
  onSourceFilterChange,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onAddToPlaylist,
  onMoveToVault,
  onDeleteLocalTrack,
  onTriggerUpload,
  onLinkAutoFolder,
}: TrackListProps) {
  const [openMenuTrackId, setOpenMenuTrackId] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<LibrarySubTab>('songs');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuTrackId) return;
    const close = () => setOpenMenuTrackId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenuTrackId]);

  const groupedCollections = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const t of tracks) {
      const key =
        subTab === 'artists'
          ? t.artist || 'Artista desconocido'
          : subTab === 'albums'
            ? t.album || 'Álbum desconocido'
            : t.folderName || (t.isLocal ? 'Archivos importados' : 'Sesiones de Estudio');
      const arr = map.get(key);
      if (arr) arr.push(t);
      else map.set(key, [t]);
    }
    return Array.from(map.entries()).map(([name, items]) => ({
      name,
      tracks: items,
      coverUrl: items.find((i) => i.coverUrl)?.coverUrl,
    }));
  }, [subTab, tracks]);

  const displayedTracks = useMemo(() => {
    if (subTab === 'songs' || !selectedGroup) return tracks;
    return groupedCollections.find((g) => g.name === selectedGroup)?.tracks ?? [];
  }, [groupedCollections, selectedGroup, subTab, tracks]);

  const handleChangeSubTab = (tab: LibrarySubTab) => {
    setSubTab(tab);
    setSelectedGroup(null);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header & Search Controls */}
      <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-white/10 flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white truncate">
              {selectedGroup ? selectedGroup : title}
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-zinc-300/80">
              {selectedGroup
                ? `${displayedTracks.length} ${displayedTracks.length === 1 ? 'canción' : 'canciones'}`
                : subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />

            {!hasFolderOrLocalMusic && (
              <button
                type="button"
                onClick={onLinkAutoFolder}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/35 hover:bg-black/55 border border-white/15 text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderSync size={14} className="text-[#FF5A1F]" />
                <span>Auto-importar carpeta</span>
              </button>
            )}

            {displayedTracks.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayTrack(displayedTracks[0], displayedTracks)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#FF5A1F] hover:bg-[#E84D15] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play size={13} className="fill-current" />
                <span>Reproducir</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Navigation Tabs: Canciones · Artistas · Álbumes · Carpetas */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-5 overflow-x-auto">
            {(
              [
                { id: 'songs', label: 'Canciones' },
                { id: 'artists', label: 'Artistas' },
                { id: 'albums', label: 'Álbumes' },
                { id: 'folders', label: 'Carpetas' },
              ] as { id: LibrarySubTab; label: string }[]
            ).map((tab) => {
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleChangeSubTab(tab.id)}
                  className={`relative pb-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[#FF5A1F]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar canción, artista..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-black/35 border border-white/15 rounded-lg text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#FF5A1F] transition-colors"
              />
            </div>

            <div
              role="group"
              aria-label="Filtrar origen"
              className="inline-flex items-center p-0.5 bg-black/35 border border-white/15 rounded-lg shrink-0"
            >
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'studio', label: 'Estudio' },
                  { id: 'local', label: 'Locales' },
                ] as const
              ).map((tab) => {
                const active = sourceFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSourceFilterChange(tab.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'bg-white/20 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-2 sm:px-6 py-3">
        {selectedGroup && (
          <button
            type="button"
            onClick={() => setSelectedGroup(null)}
            className="mb-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/30 hover:bg-black/45 border border-white/10 text-xs text-zinc-200 cursor-pointer"
          >
            <ArrowLeft size={13} />
            <span>
              Volver a{' '}
              {subTab === 'artists'
                ? 'Artistas'
                : subTab === 'albums'
                  ? 'Álbumes'
                  : 'Carpetas'}
            </span>
          </button>
        )}

        {subTab !== 'songs' && !selectedGroup ? (
          groupedCollections.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6 py-12">
              <p className="text-sm font-medium text-zinc-200">No hay elementos</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {groupedCollections.map((group) => (
                <button
                  key={group.name}
                  type="button"
                  onClick={() => setSelectedGroup(group.name)}
                  className="flex items-center gap-3.5 p-3 rounded-xl bg-black/30 hover:bg-black/45 border border-white/10 transition-colors text-left cursor-pointer"
                >
                  {group.coverUrl ? (
                    <CoverArt
                      src={group.coverUrl}
                      alt={group.name}
                      sizeClass="w-14 h-14 rounded-lg"
                      iconSize={20}
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-[#161920] border border-white/10 flex items-center justify-center text-zinc-300 shrink-0">
                      {subTab === 'artists' ? (
                        <User size={20} />
                      ) : subTab === 'albums' ? (
                        <Disc size={20} />
                      ) : (
                        <Folder size={20} />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{group.name}</p>
                    <p className="mt-0.5 text-xs font-mono tabular-nums text-zinc-300/75">
                      {group.tracks.length}{' '}
                      {group.tracks.length === 1 ? 'canción' : 'canciones'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : displayedTracks.length === 0 ? (
          <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-6 py-12">
            <p className="font-display text-lg font-medium text-zinc-100">
              No hay canciones que coincidan
            </p>
            <p className="mt-1.5 max-w-sm text-sm text-zinc-300/75">
              Ajusta tu búsqueda, vincula una carpeta para importar automáticamente o sube archivos de audio.
            </p>
            <div className="mt-5 flex flex-wrap justify-center items-center gap-3">
              {(searchQuery || sourceFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSourceFilterChange('all');
                  }}
                  className="px-4 py-2 text-xs font-medium text-zinc-100 bg-black/40 hover:bg-black/60 border border-white/15 rounded-lg transition-colors cursor-pointer"
                >
                  Limpiar filtros
                </button>
              )}
              <button
                type="button"
                onClick={onTriggerUpload}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#FF5A1F] hover:bg-[#E84D15] rounded-lg transition-colors cursor-pointer"
              >
                <Upload size={14} />
                <span>Subir audio</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            {displayedTracks.map((track) => {
              const isCurrent = track.id === currentTrackId;
              const isFav = favoriteIds.has(track.id);
              const isMenuOpen = openMenuTrackId === track.id;
              const hasLyrics = Boolean(track.lyrics && track.lyrics.trim());

              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrack(track, displayedTracks)}
                  className={`group flex items-center justify-between gap-3 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                    isCurrent ? 'bg-white/14' : 'hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <CoverArt
                        src={track.coverUrl}
                        alt={`Portada de ${track.title}`}
                        accentColor={track.accentColor}
                        sizeClass="w-12 h-12 rounded-lg"
                        iconSize={18}
                        isPlaying={isCurrent && isPlaying}
                      />
                      {isCurrent && (
                        <div className="absolute inset-0 bg-black/45 rounded-lg flex items-center justify-center">
                          {isPlaying ? (
                            <Pause size={16} className="text-[#FF5A1F] fill-current" />
                          ) : (
                            <Play size={16} className="text-[#FF5A1F] fill-current ml-0.5" />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm sm:text-[15px] font-medium truncate ${
                          isCurrent ? 'text-[#FF5A1F]' : 'text-white'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-xs text-zinc-300/80 truncate">
                        {hasLyrics && (
                          <>
                            <span className="font-semibold text-white/90">Letra</span>
                            <span className="mx-1.5 text-white/40" aria-hidden="true">
                              ·
                            </span>
                          </>
                        )}
                        <span>{track.artist}</span>
                        <span className="hidden sm:inline text-white/40 mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="hidden sm:inline">{track.album}</span>
                      </p>
                    </div>
                  </div>

                  {/* Right Duration + Quick Actions */}
                  <div
                    className="flex items-center gap-1.5 shrink-0 relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="hidden sm:inline-block text-xs font-mono tabular-nums text-zinc-300/75 mr-1">
                      {formatTime(track.duration)}
                    </span>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(track.id)}
                      title={isFav ? 'Quitar de favoritas' : 'Guardar en favoritas'}
                      aria-label={isFav ? 'Quitar de favoritas' : 'Guardar en favoritas'}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        isFav
                          ? 'text-[#FF5A1F]'
                          : 'text-zinc-400 hover:text-white opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100'
                      }`}
                    >
                      <Heart size={15} className={isFav ? 'fill-current' : ''} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onAddToQueue(track)}
                      title="Añadir a la cola"
                      aria-label="Añadir a la cola"
                      className="hidden sm:inline-flex p-2 rounded-lg text-zinc-400 hover:text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-colors cursor-pointer"
                    >
                      <ListPlus size={15} />
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenuTrackId(isMenuOpen ? null : track.id)}
                        title="Opciones"
                        aria-label="Opciones"
                        className="p-2 rounded-lg text-zinc-300/75 hover:text-white transition-colors cursor-pointer"
                      >
                        <MoreVertical size={16} />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-[#2A2F3A] bg-[#14171D] shadow-2xl py-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onAddToQueue(track);
                              setOpenMenuTrackId(null);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-zinc-200 hover:bg-[#1E222B] cursor-pointer"
                          >
                            Añadir a la cola
                          </button>

                          <div className="my-1 border-t border-[#22262E]" />
                          <p className="px-3 py-1 text-[11px] font-medium text-zinc-500">
                            Añadir a lista
                          </p>
                          {playlists.length === 0 ? (
                            <p className="px-3 py-1.5 text-xs text-zinc-400">
                              Sin listas creadas.
                            </p>
                          ) : (
                            playlists.map((pl) => {
                              const alreadyIn = pl.trackIds.includes(track.id);
                              return (
                                <button
                                  key={pl.id}
                                  type="button"
                                  onClick={() => {
                                    onAddToPlaylist(pl.id, track.id);
                                    setOpenMenuTrackId(null);
                                  }}
                                  className="w-full px-3 py-1.5 text-left text-xs text-zinc-200 hover:bg-[#1E222B] flex items-center justify-between cursor-pointer"
                                >
                                  <span className="truncate">{pl.name}</span>
                                  {alreadyIn && (
                                    <span className="text-[11px] text-[#FF5A1F] ml-2">
                                      En lista
                                    </span>
                                  )}
                                </button>
                              );
                            })
                          )}

                          <div className="my-1 border-t border-[#22262E]" />
                          <button
                            type="button"
                            onClick={() => {
                              onMoveToVault(track.id);
                              setOpenMenuTrackId(null);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-zinc-300 hover:bg-[#1E222B] hover:text-white cursor-pointer"
                          >
                            Ocultar en espacio privado
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onDeleteLocalTrack(track.id);
                              setOpenMenuTrackId(null);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-red-400 hover:bg-[#1E222B] flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 size={13} />
                            <span>Eliminar canción</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
