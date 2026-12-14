import {
  FolderOpen,
  FolderSync,
  Heart,
  Image as ImageIcon,
  ListMusic,
  Music2,
  Plus,
  UploadCloud,
} from 'lucide-react';
import { useState } from 'react';
import { Playlist } from '../types/music';

export type CollectionFilter = 'all' | 'favorites' | 'local' | `playlist:${string}`;

interface SidebarProps {
  activeCollection: CollectionFilter;
  isBackgroundsActive: boolean;
  hasCustomBackground: boolean;
  hasFolderOrLocalMusic: boolean;
  totalCount: number;
  favoritesCount: number;
  localCount: number;
  playlists: Playlist[];
  onSelectCollection: (filter: CollectionFilter) => void;
  onOpenBackgrounds: () => void;
  onCreatePlaylist: (name: string) => void;
  onTriggerUpload: () => void;
  onLinkAutoFolder: () => void;
}

export function Sidebar({
  activeCollection,
  isBackgroundsActive,
  hasCustomBackground,
  hasFolderOrLocalMusic,
  totalCount,
  favoritesCount,
  localCount,
  playlists,
  onSelectCollection,
  onOpenBackgrounds,
  onCreatePlaylist,
  onTriggerUpload,
  onLinkAutoFolder,
}: SidebarProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewName('');
    setIsCreating(false);
  };

  return (
    <aside
      className={`hidden lg:flex flex-col w-64 shrink-0 border-r border-[#22262E] select-none relative z-10 ${
        hasCustomBackground ? 'bg-[#0E1014]/76 backdrop-blur-md' : 'bg-[#0E1014]'
      }`}
    >
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {/* Colección */}
        <div>
          <h2 className="px-3 mb-2 text-xs font-medium text-zinc-500">Colección</h2>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectCollection('all')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                activeCollection === 'all' && !isBackgroundsActive
                  ? 'bg-[#1A1D24] text-white font-medium'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15181E]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Music2
                  size={15}
                  className={
                    activeCollection === 'all' && !isBackgroundsActive
                      ? 'text-[#FF5A1F]'
                      : 'text-zinc-500'
                  }
                />
                <span>Todas las pistas</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-zinc-500">{totalCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectCollection('favorites')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                activeCollection === 'favorites' && !isBackgroundsActive
                  ? 'bg-[#1A1D24] text-white font-medium'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15181E]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Heart
                  size={15}
                  className={
                    activeCollection === 'favorites' && !isBackgroundsActive
                      ? 'text-[#FF5A1F]'
                      : 'text-zinc-500'
                  }
                />
                <span>Favoritas</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-zinc-500">{favoritesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectCollection('local')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                activeCollection === 'local' && !isBackgroundsActive
                  ? 'bg-[#1A1D24] text-white font-medium'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15181E]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <FolderOpen
                  size={15}
                  className={
                    activeCollection === 'local' && !isBackgroundsActive
                      ? 'text-[#FF5A1F]'
                      : 'text-zinc-500'
                  }
                />
                <span>Archivos locales</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-zinc-500">{localCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenBackgrounds}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                isBackgroundsActive
                  ? 'bg-[#1A1D24] text-white font-medium'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15181E]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <ImageIcon
                  size={15}
                  className={isBackgroundsActive ? 'text-[#FF5A1F]' : 'text-zinc-500'}
                />
                <span>Fondos y video</span>
              </span>
            </button>
          </div>
        </div>

        {/* Listas de reproducción */}
        <div>
          <div className="px-3 mb-2 flex items-center justify-between">
            <h2 className="text-xs font-medium text-zinc-500">Listas</h2>
            <button
              type="button"
              onClick={() => setIsCreating((v) => !v)}
              title="Crear nueva lista"
              aria-label="Crear nueva lista"
              className="p-1 rounded text-zinc-400 hover:text-white hover:bg-[#1A1D24] transition-colors cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>

          {isCreating && (
            <form onSubmit={handleSubmit} className="px-2 mb-2">
              <input
                type="text"
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre de la lista..."
                maxLength={40}
                className="w-full px-2.5 py-1.5 text-xs bg-[#14171D] border border-[#2C313C] rounded-md text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF5A1F]"
              />
            </form>
          )}

          <div className="space-y-0.5">
            {playlists.map((pl) => {
              const key: CollectionFilter = `playlist:${pl.id}`;
              const isSelected = activeCollection === key && !isBackgroundsActive;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onSelectCollection(key)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1A1D24] text-white font-medium'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15181E]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ListMusic
                      size={15}
                      className={`shrink-0 ${isSelected ? 'text-[#FF5A1F]' : 'text-zinc-500'}`}
                    />
                    <span className="truncate">{pl.name}</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums text-zinc-500 ml-2 shrink-0">
                    {pl.trackIds.length}
                  </span>
                </button>
              );
            })}
            {playlists.length === 0 && !isCreating && (
              <p className="px-3 py-2 text-xs text-zinc-500">Sin listas creadas todavía.</p>
            )}
          </div>
        </div>
      </div>

      {/* Show import/folder setup box ONLY when no folder is linked and no local music has been added */}
      {!hasFolderOrLocalMusic && (
        <div className="p-3 border-t border-[#22262E] space-y-2">
          <div className="p-3 rounded-xl bg-[#121419]/90 border border-[#242832] space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
              <FolderSync size={14} className="text-[#FF5A1F] shrink-0" />
              <span>Carpeta automática</span>
            </div>
            <button
              type="button"
              onClick={onLinkAutoFolder}
              className="w-full py-1.5 px-2.5 rounded-lg bg-[#1A1D24] hover:bg-[#232731] border border-[#2A2F3A] text-[11px] font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              Vincular carpeta de música
            </button>
          </div>

          <button
            type="button"
            onClick={onTriggerUpload}
            className="w-full p-2.5 rounded-xl border border-dashed border-[#2C313C] hover:border-[#FF5A1F]/70 bg-[#121419]/80 hover:bg-[#161920] transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-300 group-hover:text-white">
              <UploadCloud size={15} className="text-[#FF5A1F] shrink-0" />
              <span>Arrastra o sube audio</span>
            </div>
          </button>
        </div>
      )}
    </aside>
  );
}
