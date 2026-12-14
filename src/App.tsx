import { UploadCloud } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackgroundsView } from './components/BackgroundsView';
import { EqualizerView } from './components/EqualizerView';
import { FullscreenPlayer } from './components/FullscreenPlayer';
import { NowPlayingDeck } from './components/NowPlayingDeck';
import { PlaylistsView } from './components/PlaylistsView';
import { QueueView } from './components/QueueView';
import { CollectionFilter, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TrackList } from './components/TrackList';
import { TransportBar } from './components/TransportBar';
import { VaultView } from './components/VaultView';
import { BUILTIN_TRACKS } from './data/catalog';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  ActiveView,
  BackgroundAsset,
  BackgroundSettings,
  EQ_PRESETS,
  Playlist,
  RepeatMode,
  Track,
  VaultItem,
  VaultMediaKind,
  VisualizerMode,
} from './types/music';
import { extractAudioMetadata } from './utils/audioMetadataParser';
import {
  collectAudioFilesFromDirectory,
  computeFileSignature,
  hashPin,
  isSupportedAudioFile,
  supportsDirectoryPicker,
} from './utils/autoImport';
import { extractDominantBgColor } from './utils/colorExtractor';
import {
  getAudioDurationFromUrl,
  getFileFormatLabel,
  parseAudioFileName,
} from './utils/formatters';
import {
  deleteBackgroundAsset,
  deleteLocalTrack,
  deleteVaultItem,
  loadBackgroundAssets,
  loadLinkedDirectory,
  loadLocalTracks,
  loadVaultItems,
  saveBackgroundAsset,
  saveLinkedDirectory,
  saveLocalTrack,
  saveVaultItem,
  updateLocalTrackLyrics,
  updateLocalTrackVault,
} from './utils/localAudioStore';

const STORAGE_KEY = 'sonora_player_state_v2';
const SPEED_STEPS = [0.75, 1, 1.25, 1.5];

const BUILTIN_BACKGROUNDS: BackgroundAsset[] = [
  {
    id: 'builtin-bg-anime-studio',
    name: 'Estudio Anime',
    kind: 'image',
    url: '/src/assets/images/hibiki_anime_portada_1797270729014.jpg',
    isBuiltin: true,
    createdAt: 0,
  },
  {
    id: 'builtin-bg-horizon',
    name: 'Horizonte Analógico',
    kind: 'image',
    url: '/src/assets/images/cover_analog_horizon_1797268212734.jpg',
    isBuiltin: true,
    createdAt: 1,
  },
  {
    id: 'builtin-bg-rain',
    name: 'Lluvia Nocturna',
    kind: 'image',
    url: '/src/assets/images/cover_rain_tokyo_1797268213301.jpg',
    isBuiltin: true,
    createdAt: 2,
  },
  {
    id: 'builtin-bg-modular',
    name: 'Estudio Modular',
    kind: 'image',
    url: '/src/assets/images/cover_modular_studio_1797268212187.jpg',
    isBuiltin: true,
    createdAt: 3,
  },
];

const HIBIKI_START_BG_KEY = 'hibiki_start_bg_v4';

interface PersistedState {
  favorites: string[];
  playlists: Playlist[];
  eqGains: [number, number, number, number, number];
  activePresetId: string;
  volume: number;
  visualizerMode: VisualizerMode;
  vaultPinHash: string | null;
  vaultedStudioIds: string[];
  deletedStudioIds: string[];
  studioLyricsOverrides: Record<string, string>;
  autoWatchEnabled: boolean;
  backgroundSettings: BackgroundSettings;
}

const DEFAULT_PERSISTED: PersistedState = {
  favorites: ['track-midnight-vinyl', 'track-analog-horizon'],
  playlists: [
    {
      id: 'pl-estudio-nocturno',
      name: 'Sesión Nocturna',
      trackIds: ['track-midnight-vinyl', 'track-rain-tokyo', 'track-analog-horizon'],
      createdAt: 1730000000000,
    },
  ],
  eqGains: [0, 0, 0, 0, 0],
  activePresetId: 'flat',
  volume: 0.85,
  visualizerMode: 'bars',
  vaultPinHash: null,
  vaultedStudioIds: [],
  deletedStudioIds: [],
  studioLyricsOverrides: {},
  autoWatchEnabled: true,
  backgroundSettings: {
    activeBackgroundId: 'builtin-bg-anime-studio',
    overlayOpacity: 0.48,
    blurPx: 0,
    videoPaused: false,
  },
};

function loadPersistedState(): PersistedState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem('sonora_player_state_v1');
    if (!raw) {
      localStorage.setItem(HIBIKI_START_BG_KEY, '1');
      return DEFAULT_PERSISTED;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const hasAppliedStartBg = localStorage.getItem(HIBIKI_START_BG_KEY) === '1';
    let savedBgId = parsed.backgroundSettings?.activeBackgroundId ?? null;
    const shouldApplyStartBg = !hasAppliedStartBg && (!savedBgId || savedBgId === 'builtin-bg-hibiki');
    if (!hasAppliedStartBg) {
      localStorage.setItem(HIBIKI_START_BG_KEY, '1');
      if (shouldApplyStartBg) {
        savedBgId = 'builtin-bg-anime-studio';
      }
    }

    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : DEFAULT_PERSISTED.favorites,
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : DEFAULT_PERSISTED.playlists,
      eqGains:
        Array.isArray(parsed.eqGains) && parsed.eqGains.length === 5
          ? (parsed.eqGains as [number, number, number, number, number])
          : DEFAULT_PERSISTED.eqGains,
      activePresetId:
        typeof parsed.activePresetId === 'string'
          ? parsed.activePresetId
          : DEFAULT_PERSISTED.activePresetId,
      volume: typeof parsed.volume === 'number' ? parsed.volume : DEFAULT_PERSISTED.volume,
      visualizerMode:
        parsed.visualizerMode === 'wave' ? 'wave' : DEFAULT_PERSISTED.visualizerMode,
      vaultPinHash: typeof parsed.vaultPinHash === 'string' ? parsed.vaultPinHash : null,
      vaultedStudioIds: Array.isArray(parsed.vaultedStudioIds) ? parsed.vaultedStudioIds : [],
      deletedStudioIds: Array.isArray(parsed.deletedStudioIds) ? parsed.deletedStudioIds : [],
      studioLyricsOverrides:
        parsed.studioLyricsOverrides && typeof parsed.studioLyricsOverrides === 'object'
          ? parsed.studioLyricsOverrides
          : {},
      autoWatchEnabled:
        typeof parsed.autoWatchEnabled === 'boolean'
          ? parsed.autoWatchEnabled
          : DEFAULT_PERSISTED.autoWatchEnabled,
      backgroundSettings: {
        activeBackgroundId: savedBgId,
        overlayOpacity: shouldApplyStartBg
          ? DEFAULT_PERSISTED.backgroundSettings.overlayOpacity
          : typeof parsed.backgroundSettings?.overlayOpacity === 'number'
            ? parsed.backgroundSettings.overlayOpacity
            : DEFAULT_PERSISTED.backgroundSettings.overlayOpacity,
        blurPx: shouldApplyStartBg
          ? DEFAULT_PERSISTED.backgroundSettings.blurPx
          : typeof parsed.backgroundSettings?.blurPx === 'number'
            ? parsed.backgroundSettings.blurPx
            : DEFAULT_PERSISTED.backgroundSettings.blurPx,
        videoPaused: Boolean(parsed.backgroundSettings?.videoPaused),
      },
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

function classifyVaultMedia(file: File): VaultMediaKind {
  if (isSupportedAudioFile(file)) return 'audio';
  if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp|svg|heic)$/i.test(file.name)) {
    return 'photo';
  }
  if (file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(file.name)) {
    return 'video';
  }
  return 'file';
}

export default function App() {
  const initial = useMemo(() => loadPersistedState(), []);
  const isOnline = useOnlineStatus();

  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set(initial.favorites));
  const [playlists, setPlaylists] = useState<Playlist[]>(initial.playlists);
  const [eqGains, setEqGains] = useState<[number, number, number, number, number]>(initial.eqGains);
  const [activePresetId, setActivePresetId] = useState<string>(initial.activePresetId);
  const [volume, setVolume] = useState<number>(initial.volume);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>(initial.visualizerMode);

  // Hidden Vault state
  const [vaultPinHash, setVaultPinHash] = useState<string | null>(initial.vaultPinHash);
  const [isVaultUnlocked, setIsVaultUnlocked] = useState(false);
  const [vaultedStudioIds, setVaultedStudioIds] = useState<Set<string>>(
    () => new Set(initial.vaultedStudioIds)
  );
  const [deletedStudioIds, setDeletedStudioIds] = useState<Set<string>>(
    () => new Set(initial.deletedStudioIds)
  );
  const [studioLyricsOverrides, setStudioLyricsOverrides] = useState<Record<string, string>>(
    initial.studioLyricsOverrides
  );

  // Backgrounds state
  const [userBackgrounds, setUserBackgrounds] = useState<BackgroundAsset[]>([]);
  const [bgSettings, setBgSettings] = useState<BackgroundSettings>(initial.backgroundSettings);

  // Auto-sync folder state
  const [linkedFolderHandle, setLinkedFolderHandle] = useState<FileSystemDirectoryHandle | null>(
    null
  );
  const [autoWatchEnabled, setAutoWatchEnabled] = useState<boolean>(initial.autoWatchEnabled);
  const [isSyncingFolder, setIsSyncingFolder] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('library');
  const [activeCollection, setActiveCollection] = useState<CollectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'studio' | 'local'>('all');

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(BUILTIN_TRACKS[0].id);
  const [contextTrackIds, setContextTrackIds] = useState<string[]>(() =>
    BUILTIN_TRACKS.map((t) => t.id)
  );
  const [manualQueueIds, setManualQueueIds] = useState<string[]>([]);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');

  const [dominantColor, setDominantColor] = useState('#181A22');
  const [isFullscreenPlayerOpen, setIsFullscreenPlayerOpen] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const vaultAnyInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3000);
  }, []);

  // Load persisted IndexedDB data
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadLocalTracks(),
      loadVaultItems(),
      loadBackgroundAssets(),
      loadLinkedDirectory(),
    ]).then(([tracks, vItems, bgs, dirHandle]) => {
      if (cancelled) return;
      if (tracks.length > 0) {
        setLocalTracks(tracks);
        setContextTrackIds((prev) => [
          ...prev,
          ...tracks.filter((t) => !t.inVault).map((t) => t.id).filter((id) => !prev.includes(id)),
        ]);
      }
      if (vItems.length > 0) {
        setVaultItems(vItems);
      }
      if (bgs.length > 0) {
        setUserBackgrounds(bgs);
      }
      if (dirHandle) {
        setLinkedFolderHandle(dirHandle);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist user state
  useEffect(() => {
    const state: PersistedState = {
      favorites: Array.from(favoriteIds),
      playlists,
      eqGains,
      activePresetId,
      volume,
      visualizerMode,
      vaultPinHash,
      vaultedStudioIds: Array.from(vaultedStudioIds),
      deletedStudioIds: Array.from(deletedStudioIds),
      studioLyricsOverrides,
      autoWatchEnabled,
      backgroundSettings: bgSettings,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore
    }
  }, [
    activePresetId,
    autoWatchEnabled,
    bgSettings,
    deletedStudioIds,
    eqGains,
    favoriteIds,
    playlists,
    studioLyricsOverrides,
    vaultPinHash,
    vaultedStudioIds,
    visualizerMode,
    volume,
  ]);

  const allTracksUnfiltered = useMemo(() => {
    const studioWithOverrides = BUILTIN_TRACKS.filter((t) => !deletedStudioIds.has(t.id)).map((t) => ({
      ...t,
      inVault: vaultedStudioIds.has(t.id),
      lyrics: studioLyricsOverrides[t.id] ?? t.lyrics,
    }));
    return [...localTracks, ...studioWithOverrides];
  }, [deletedStudioIds, localTracks, studioLyricsOverrides, vaultedStudioIds]);

  const publicTracks = useMemo(
    () => allTracksUnfiltered.filter((t) => !t.inVault),
    [allTracksUnfiltered]
  );

  const vaultTracks = useMemo(
    () => allTracksUnfiltered.filter((t) => t.inVault),
    [allTracksUnfiltered]
  );

  const trackMap = useMemo(
    () => new Map(allTracksUnfiltered.map((t) => [t.id, t])),
    [allTracksUnfiltered]
  );

  const currentTrack = useMemo(
    () => (currentTrackId ? trackMap.get(currentTrackId) ?? null : null),
    [currentTrackId, trackMap]
  );

  // Extract dominant color from current track cover for adaptive player theme
  useEffect(() => {
    let cancelled = false;
    extractDominantBgColor(currentTrack?.coverUrl).then((color) => {
      if (!cancelled) setDominantColor(color);
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.coverUrl]);

  // Active background resolution
  const activeBackground = useMemo(() => {
    if (!bgSettings.activeBackgroundId) return null;
    return (
      userBackgrounds.find((b) => b.id === bgSettings.activeBackgroundId) ||
      BUILTIN_BACKGROUNDS.find((b) => b.id === bgSettings.activeBackgroundId) ||
      null
    );
  }, [bgSettings.activeBackgroundId, userBackgrounds]);

  const hasCustomBackground = Boolean(activeBackground);

  useEffect(() => {
    const video = bgVideoRef.current;
    if (!video || activeBackground?.kind !== 'video') return;
    if (bgSettings.videoPaused) {
      video.pause();
    } else {
      video.play().catch(() => {});
    }
  }, [activeBackground, bgSettings.videoPaused]);

  const playTrackNowRef = useRef<(shouldAutoPlay?: boolean) => void>(() => {});

  const handleSelectAndPlay = useCallback((track: Track, list?: Track[]) => {
    if (list && list.length > 0) {
      setContextTrackIds(list.map((t) => t.id));
    }
    playTrackNowRef.current(true);
    setCurrentTrackId(track.id);
  }, []);

  const handleNext = useCallback(() => {
    if (manualQueueIds.length > 0) {
      const [nextId, ...rest] = manualQueueIds;
      setManualQueueIds(rest);
      const nextTrack = trackMap.get(nextId);
      if (nextTrack && (!nextTrack.inVault || isVaultUnlocked)) {
        playTrackNowRef.current(true);
        setCurrentTrackId(nextTrack.id);
        return;
      }
    }

    const pool = contextTrackIds.filter((id) => {
      const t = trackMap.get(id);
      return t && (!t.inVault || isVaultUnlocked);
    });
    if (pool.length === 0) return;

    if (isShuffle && pool.length > 1) {
      const candidates = pool.filter((id) => id !== currentTrackId);
      const randomId = candidates[Math.floor(Math.random() * candidates.length)];
      playTrackNowRef.current(true);
      setCurrentTrackId(randomId);
      return;
    }

    const idx = currentTrackId ? pool.indexOf(currentTrackId) : -1;
    const nextIdx = idx + 1;
    if (nextIdx < pool.length) {
      playTrackNowRef.current(true);
      setCurrentTrackId(pool[nextIdx]);
    } else if (repeatMode === 'all') {
      playTrackNowRef.current(true);
      setCurrentTrackId(pool[0]);
    }
  }, [
    currentTrackId,
    contextTrackIds,
    isShuffle,
    isVaultUnlocked,
    manualQueueIds,
    repeatMode,
    trackMap,
  ]);

  const handlePrev = useCallback(() => {
    const pool = contextTrackIds.filter((id) => {
      const t = trackMap.get(id);
      return t && (!t.inVault || isVaultUnlocked);
    });
    if (pool.length === 0) return;
    const idx = currentTrackId ? pool.indexOf(currentTrackId) : 0;
    const prevIdx = idx - 1 >= 0 ? idx - 1 : pool.length - 1;
    playTrackNowRef.current(true);
    setCurrentTrackId(pool[prevIdx]);
  }, [contextTrackIds, currentTrackId, isVaultUnlocked, trackMap]);

  const {
    isPlaying,
    isLoadingAudio,
    currentTime,
    duration,
    audioError,
    analyserNode,
    playTrackNow,
    togglePlayPause,
    seekTo,
  } = useAudioEngine({
    currentTrack,
    volume,
    isMuted,
    playbackRate,
    eqGains,
    repeatOne: repeatMode === 'one',
    onTrackEnded: handleNext,
    onNext: handleNext,
    onPrev: handlePrev,
  });

  playTrackNowRef.current = playTrackNow;

  const handleSmartPrev = useCallback(() => {
    if (currentTime > 3) {
      seekTo(0);
    } else {
      handlePrev();
    }
  }, [currentTime, handlePrev, seekTo]);

  // Secret keyboard shortcut Ctrl+Shift+B / Cmd+Shift+B + playback shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsFullscreenPlayerOpen(false);
        setActiveView((prev) => (prev === 'vault' ? 'library' : 'vault'));
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekTo(currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekTo(currentTime - 5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setIsMuted(false);
        setVolume((v) => Math.min(1, Number((v + 0.05).toFixed(2))));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, Number((v - 0.05).toFixed(2))));
      } else if (e.key === 'm' || e.key === 'M') {
        setIsMuted((m) => !m);
      } else if (e.key === 'n' || e.key === 'N') {
        handleNext();
      } else if (e.key === 'p' || e.key === 'P') {
        handleSmartPrev();
      } else if (e.key === 'Escape' && isFullscreenPlayerOpen) {
        setIsFullscreenPlayerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTime, handleNext, handleSmartPrev, isFullscreenPlayerOpen, seekTo, togglePlayPause]);

  // Import audio files WITH embedded ID3/FLAC/M4A cover art + USLT lyrics extraction
  const importAudioFiles = useCallback(
    async (
      filesInput: FileList | File[],
      options: {
        inVault?: boolean;
        autoPlayFirst?: boolean;
        silentIfEmpty?: boolean;
        folderLabel?: string;
      } = {}
    ) => {
      const {
        inVault = false,
        autoPlayFirst = true,
        silentIfEmpty = false,
        folderLabel,
      } = options;
      const files = Array.from(filesInput).filter(isSupportedAudioFile);

      if (files.length === 0) {
        if (!silentIfEmpty) {
          showToast('No se encontraron archivos de audio compatibles.');
        }
        return 0;
      }

      const existingSignatures = new Set(
        localTracks.map((t) => t.fileSignature).filter(Boolean)
      );

      const newFiles = files.filter((f) => !existingSignatures.has(computeFileSignature(f)));
      if (newFiles.length === 0) {
        if (!silentIfEmpty) {
          showToast('Las pistas ya estaban importadas en tu biblioteca.');
        }
        return 0;
      }

      const imported: Track[] = [];
      for (const file of newFiles) {
        const url = URL.createObjectURL(file);
        const dur = await getAudioDurationFromUrl(url);
        const { title: fileTitle, artist: fileArtist } = parseAudioFileName(file.name);
        const meta = await extractAudioMetadata(file, fileTitle, fileArtist);
        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
        const derivedFolder =
          folderLabel ||
          (relPath && relPath.includes('/') ? relPath.split('/')[0] : undefined) ||
          'Archivos importados';

        const track: Track = {
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: meta.title || fileTitle,
          artist: meta.artist || fileArtist,
          album: meta.album || (inVault ? 'Espacio privado' : derivedFolder),
          genre: meta.genre || (inVault ? 'Privado' : 'Archivo local'),
          duration: dur,
          format: getFileFormatLabel(file.name),
          coverUrl: meta.coverDataUrl,
          lyrics: meta.lyrics,
          folderName: derivedFolder,
          accentColor: '#FF5A1F',
          isLocal: true,
          inVault,
          fileSignature: computeFileSignature(file),
          audioUrl: url,
          addedAt: Date.now(),
        };
        imported.push(track);
        await saveLocalTrack(track, file);
      }

      setLocalTracks((prev) => [...imported, ...prev]);

      if (!inVault && autoPlayFirst && imported.length > 0) {
        setActiveView('library');
        setActiveCollection('all');
        setSourceFilter('all');
        handleSelectAndPlay(imported[0], [...imported, ...publicTracks]);
      }

      showToast(
        imported.length === 1
          ? `Añadido: ${imported[0].title}`
          : `${imported.length} canciones añadidas`
      );
      return imported.length;
    },
    [handleSelectAndPlay, localTracks, publicTracks, showToast]
  );

  // Import ANY mixed media directly into the Vault
  const importMixedToVault = useCallback(
    async (filesInput: FileList | File[]) => {
      const files = Array.from(filesInput);
      if (files.length === 0) return;

      const audioFiles = files.filter((f) => classifyVaultMedia(f) === 'audio');
      const otherFiles = files.filter((f) => classifyVaultMedia(f) !== 'audio');

      if (audioFiles.length > 0) {
        await importAudioFiles(audioFiles, {
          inVault: true,
          autoPlayFirst: false,
          silentIfEmpty: true,
        });
      }

      if (otherFiles.length > 0) {
        const addedItems: VaultItem[] = [];
        for (const file of otherFiles) {
          const kind = classifyVaultMedia(file);
          const item: VaultItem = {
            id: `vitem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            kind,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            url: URL.createObjectURL(file),
            createdAt: Date.now(),
          };
          await saveVaultItem(item, file);
          addedItems.push(item);
        }
        setVaultItems((prev) => [...addedItems, ...prev]);
        showToast(
          addedItems.length === 1
            ? `Guardado en bóveda: ${addedItems[0].name}`
            : `${addedItems.length} archivos guardados en bóveda`
        );
      }
    },
    [importAudioFiles, showToast]
  );

  const syncDirectoryHandle = useCallback(
    async (dirHandle: FileSystemDirectoryHandle, silent = false) => {
      try {
        setIsSyncingFolder(true);
        const handleWithPerm = dirHandle as unknown as {
          queryPermission?: (opts: { mode: 'read' }) => Promise<'granted' | 'denied' | 'prompt'>;
          requestPermission?: (opts: { mode: 'read' }) => Promise<'granted' | 'denied' | 'prompt'>;
        };
        if (handleWithPerm.queryPermission) {
          let perm = await handleWithPerm.queryPermission({ mode: 'read' });
          if (perm !== 'granted' && !silent && handleWithPerm.requestPermission) {
            perm = await handleWithPerm.requestPermission({ mode: 'read' });
          }
          if (perm !== 'granted') {
            setIsSyncingFolder(false);
            return;
          }
        }

        const files = await collectAudioFilesFromDirectory(dirHandle);
        await importAudioFiles(files, {
          autoPlayFirst: false,
          silentIfEmpty: silent,
          folderLabel: dirHandle.name,
        });
      } catch {
        if (!silent) {
          showToast('No se pudo leer la carpeta seleccionada.');
        }
      } finally {
        setIsSyncingFolder(false);
      }
    },
    [importAudioFiles, showToast]
  );

  const handleLinkAutoFolder = useCallback(async () => {
    if (supportsDirectoryPicker()) {
      try {
        const picker = (
          window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }
        ).showDirectoryPicker;
        const dirHandle = await picker();
        setLinkedFolderHandle(dirHandle);
        await saveLinkedDirectory(dirHandle);
        await syncDirectoryHandle(dirHandle, false);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    folderInputRef.current?.click();
  }, [syncDirectoryHandle]);

  useEffect(() => {
    if (!linkedFolderHandle || !autoWatchEnabled) return;
    const timer = window.setInterval(() => {
      syncDirectoryHandle(linkedFolderHandle, true);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [autoWatchEnabled, linkedFolderHandle, syncDirectoryHandle]);

  // Drag & Drop handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingFiles(true);
    }
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    if (e.dataTransfer.files?.length) {
      if (activeView === 'vault' && isVaultUnlocked) {
        importMixedToVault(e.dataTransfer.files);
      } else {
        importAudioFiles(e.dataTransfer.files, {
          inVault: false,
          autoPlayFirst: true,
        });
      }
    }
  };

  // Vault handlers
  const handleSetPin = async (pin: string) => {
    const hash = await hashPin(pin);
    setVaultPinHash(hash);
    setIsVaultUnlocked(true);
    showToast('PIN privado configurado');
  };

  const handleUnlockVault = async (pin: string): Promise<boolean> => {
    if (!vaultPinHash) return false;
    const hash = await hashPin(pin);
    if (hash === vaultPinHash) {
      setIsVaultUnlocked(true);
      return true;
    }
    return false;
  };

  const handleLockVault = () => {
    setIsVaultUnlocked(false);
    setActiveView('library');
    if (currentTrack?.inVault) {
      if (isPlaying) togglePlayPause();
      setCurrentTrackId(publicTracks[0]?.id ?? null);
    }
  };

  const handleResetPin = () => {
    setVaultPinHash(null);
    setIsVaultUnlocked(false);
    showToast('PIN restablecido.');
  };

  const handleMoveToVault = async (trackId: string) => {
    const track = trackMap.get(trackId);
    if (!track) return;
    if (track.isLocal) {
      await updateLocalTrackVault(trackId, true);
      setLocalTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, inVault: true } : t))
      );
    } else {
      setVaultedStudioIds((prev) => new Set(prev).add(trackId));
    }
    setManualQueueIds((prev) => prev.filter((id) => id !== trackId));
    if (currentTrackId === trackId && !isVaultUnlocked) {
      if (isPlaying) togglePlayPause();
      setCurrentTrackId(publicTracks.find((t) => t.id !== trackId)?.id ?? null);
    }
    showToast(`Ocultado: ${track.title}`);
  };

  const handleRestoreFromVault = async (trackId: string) => {
    const track = trackMap.get(trackId);
    if (!track) return;
    if (track.isLocal) {
      await updateLocalTrackVault(trackId, false);
      setLocalTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, inVault: false } : t))
      );
    } else {
      setVaultedStudioIds((prev) => {
        const next = new Set(prev);
        next.delete(trackId);
        return next;
      });
    }
    showToast(`Devuelto a Biblioteca: ${track.title}`);
  };

  const handleDeleteVaultItem = async (id: string) => {
    await deleteVaultItem(id);
    setVaultItems((prev) => prev.filter((item) => item.id !== id));
    showToast('Elemento eliminado');
  };

  // Save custom or LRC lyrics
  const handleSaveLyrics = async (trackId: string, lyrics: string) => {
    const track = trackMap.get(trackId);
    if (!track) return;
    if (track.isLocal) {
      await updateLocalTrackLyrics(trackId, lyrics);
      setLocalTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, lyrics } : t))
      );
    } else {
      setStudioLyricsOverrides((prev) => ({ ...prev, [trackId]: lyrics }));
    }
    showToast('Letra guardada');
  };

  // Backgrounds handlers
  const handleUploadBackgrounds = async (files: FileList) => {
    const valid = Array.from(files).filter(
      (f) =>
        f.type.startsWith('image/') ||
        f.type.startsWith('video/') ||
        /\.(mp4|webm|mov|jpg|jpeg|png|webp|gif)$/i.test(f.name)
    );
    if (valid.length === 0) {
      showToast('Selecciona una imagen o video compatible (MP4, WebM, JPG, PNG).');
      return;
    }
    const created: BackgroundAsset[] = [];
    for (const file of valid) {
      const isVideo =
        file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
      const asset: BackgroundAsset = {
        id: `bg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: isVideo ? 'video' : 'image',
        url: URL.createObjectURL(file),
        createdAt: Date.now(),
      };
      await saveBackgroundAsset(asset, file);
      created.push(asset);
    }
    setUserBackgrounds((prev) => [...created, ...prev]);
    if (created[0]) {
      setBgSettings((prev) => ({
        ...prev,
        activeBackgroundId: created[0].id,
        videoPaused: false,
      }));
      showToast(`Fondo aplicado: ${created[0].name}`);
    }
  };

  const handleDeleteBackground = async (id: string) => {
    await deleteBackgroundAsset(id);
    setUserBackgrounds((prev) => prev.filter((b) => b.id !== id));
    if (bgSettings.activeBackgroundId === id) {
      setBgSettings((prev) => ({ ...prev, activeBackgroundId: null }));
    }
    showToast('Fondo eliminado');
  };

  const handleSearchChange = (q: string) => {
    if (q.trim().toLowerCase() === '/boveda') {
      setSearchQuery('');
      setActiveView('vault');
      return;
    }
    setSearchQuery(q);
  };

  const { viewTitle, viewSubtitle, visibleTracks } = useMemo(() => {
    let base = publicTracks;
    let headerTitle = 'Biblioteca';
    let headerSubtitle = 'Canciones con carátula, letras y sincronización automática.';

    if (activeCollection === 'favorites') {
      base = publicTracks.filter((t) => favoriteIds.has(t.id));
      headerTitle = 'Favoritas';
      headerSubtitle = 'Canciones guardadas con corazón.';
    } else if (activeCollection === 'local') {
      base = publicTracks.filter((t) => t.isLocal);
      headerTitle = 'Archivos locales';
      headerSubtitle = 'Música importada desde tu dispositivo.';
    } else if (activeCollection.startsWith('playlist:')) {
      const plId = activeCollection.replace('playlist:', '');
      const pl = playlists.find((p) => p.id === plId);
      if (pl) {
        headerTitle = pl.name;
        base = pl.trackIds
          .map((id) => trackMap.get(id))
          .filter((t): t is Track => Boolean(t && !t.inVault));
        headerSubtitle = `Lista de reproducción · ${base.length} ${
          base.length === 1 ? 'canción' : 'canciones'
        }`;
      }
    }

    if (sourceFilter === 'studio') {
      base = base.filter((t) => !t.isLocal);
    } else if (sourceFilter === 'local') {
      base = base.filter((t) => t.isLocal);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q)
      );
    }

    return { viewTitle: headerTitle, viewSubtitle: headerSubtitle, visibleTracks: base };
  }, [activeCollection, favoriteIds, playlists, publicTracks, searchQuery, sourceFilter, trackMap]);

  const queueTracks = useMemo(
    () =>
      manualQueueIds
        .map((id) => trackMap.get(id))
        .filter((t): t is Track => Boolean(t && (!t.inVault || isVaultUnlocked))),
    [isVaultUnlocked, manualQueueIds, trackMap]
  );

  const handleToggleFavorite = (trackId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  };

  const handleAddToQueue = (track: Track) => {
    setManualQueueIds((prev) => [...prev, track.id]);
    showToast(`Añadido a la cola: ${track.title}`);
  };

  const handleMoveQueueItem = (index: number, direction: 'up' | 'down') => {
    setManualQueueIds((prev) => {
      const next = [...prev];
      const target = direction === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleRemoveFromQueue = (index: number) => {
    setManualQueueIds((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreatePlaylist = (name: string) => {
    const newPl: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      trackIds: [],
      createdAt: Date.now(),
    };
    setPlaylists((prev) => [...prev, newPl]);
    showToast(`Lista creada: ${name}`);
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    if (activeCollection === `playlist:${playlistId}`) {
      setActiveCollection('all');
    }
  };

  const handleAddToPlaylist = (playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.trackIds.includes(trackId)) return pl;
        return { ...pl, trackIds: [...pl.trackIds, trackId] };
      })
    );
    const pl = playlists.find((p) => p.id === playlistId);
    if (pl) showToast(`Guardado en "${pl.name}"`);
  };

  const handleDeleteLocalTrack = async (trackId: string) => {
    const target = trackMap.get(trackId);
    if (!target) return;

    if (target.isLocal) {
      await deleteLocalTrack(trackId);
      setLocalTracks((prev) => prev.filter((t) => t.id !== trackId));
    } else {
      setDeletedStudioIds((prev) => new Set(prev).add(trackId));
    }

    setFavoriteIds((prev) => {
      if (!prev.has(trackId)) return prev;
      const next = new Set(prev);
      next.delete(trackId);
      return next;
    });
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.trackIds.includes(trackId)
          ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
          : pl
      )
    );
    setManualQueueIds((prev) => prev.filter((id) => id !== trackId));
    if (currentTrackId === trackId) {
      if (isPlaying) togglePlayPause();
      setCurrentTrackId(publicTracks.find((t) => t.id !== trackId)?.id ?? null);
    }
    showToast(`Canción eliminada: ${target.title}`);
  };

  const handleChangeEqBand = (index: number, gain: number) => {
    setEqGains((prev) => {
      const next = [...prev] as [number, number, number, number, number];
      next[index] = gain;
      return next;
    });
    setActivePresetId('custom');
  };

  const handleApplyEqPreset = (presetId: string) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setEqGains([...found.gains] as [number, number, number, number, number]);
    setActivePresetId(found.id);
  };

  const handleResetEq = () => {
    setEqGains([0, 0, 0, 0, 0]);
    setActivePresetId('flat');
  };

  const handleCyclePlaybackRate = () => {
    const idx = SPEED_STEPS.findIndex((s) => Math.abs(s - playbackRate) < 0.01);
    const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    setPlaybackRate(next);
  };

  const handleCycleRepeat = () => {
    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'));
  };

  const triggerUpload = () => fileInputRef.current?.click();
  const triggerVaultAnyUpload = () => vaultAnyInputRef.current?.click();

  const hasFolderOrLocalMusic = Boolean(linkedFolderHandle) || localTracks.length > 0;

  const hasDynamicTrackBg = !activeBackground && isPlaying && Boolean(currentTrack?.coverUrl);
  const hasVisualBackdrop = hasCustomBackground || hasDynamicTrackBg;

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="h-dvh w-full flex flex-col bg-[#0A0B0D] text-[#F4F4F5] overflow-hidden relative"
    >
      {/* Global Custom Image / Video Background Layer OR Active Track Live Backdrop */}
      {activeBackground ? (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-black">
          {activeBackground.kind === 'video' ? (
            <video
              ref={bgVideoRef}
              key={activeBackground.url}
              src={activeBackground.url}
              autoPlay={!bgSettings.videoPaused}
              loop
              muted
              playsInline
              style={{
                filter: bgSettings.blurPx > 0 ? `blur(${bgSettings.blurPx}px)` : undefined,
                transform: bgSettings.blurPx > 0 ? 'scale(1.06)' : undefined,
              }}
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={activeBackground.url}
              alt=""
              referrerPolicy="no-referrer"
              style={{
                filter: bgSettings.blurPx > 0 ? `blur(${bgSettings.blurPx}px)` : undefined,
                transform: bgSettings.blurPx > 0 ? 'scale(1.06)' : undefined,
              }}
              className="w-full h-full object-cover"
            />
          )}
          <div
            className="absolute inset-0 transition-opacity duration-200"
            style={{ backgroundColor: `rgba(8, 9, 12, ${bgSettings.overlayOpacity})` }}
          />
        </div>
      ) : (
        hasDynamicTrackBg &&
        currentTrack?.coverUrl && (
          <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#0A0B0D]">
            <img
              key={currentTrack.coverUrl}
              src={currentTrack.coverUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover blur-3xl scale-115 opacity-45 transition-opacity duration-500"
            />
            <div
              className="absolute inset-0 transition-colors duration-700"
              style={{
                background: `linear-gradient(180deg, ${dominantColor}99 0%, rgba(9,10,13,0.78) 100%)`,
              }}
            />
          </div>
        )
      )}

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            importAudioFiles(e.target.files, { inVault: false, autoPlayFirst: true });
            e.target.value = '';
          }
        }}
      />

      <input
        ref={vaultAnyInputRef}
        type="file"
        accept="*/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            importMixedToVault(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        onChange={(e) => {
          if (e.target.files?.length) {
            importAudioFiles(e.target.files, { inVault: false, autoPlayFirst: false });
            e.target.value = '';
          }
        }}
      />

      <TopBar
        activeView={activeView}
        hasCustomBackground={hasVisualBackdrop}
        onChangeView={setActiveView}
        onTriggerUpload={triggerUpload}
        onSecretVaultTrigger={() => setActiveView('vault')}
      />

      <div className="flex-1 min-h-0 flex relative z-10">
        <Sidebar
          activeCollection={activeCollection}
          isBackgroundsActive={activeView === 'backgrounds'}
          hasCustomBackground={hasVisualBackdrop}
          hasFolderOrLocalMusic={hasFolderOrLocalMusic}
          totalCount={publicTracks.length}
          favoritesCount={publicTracks.filter((t) => favoriteIds.has(t.id)).length}
          localCount={publicTracks.filter((t) => t.isLocal).length}
          playlists={playlists}
          onSelectCollection={(col) => {
            setActiveCollection(col);
            setActiveView('library');
          }}
          onOpenBackgrounds={() => setActiveView('backgrounds')}
          onCreatePlaylist={handleCreatePlaylist}
          onTriggerUpload={triggerUpload}
          onLinkAutoFolder={handleLinkAutoFolder}
        />

        <main
          className={`flex-1 min-w-0 overflow-hidden ${
            hasVisualBackdrop ? 'bg-transparent' : 'bg-[#0A0B0D]'
          }`}
        >
          {activeView === 'library' && (
            <TrackList
              title={viewTitle}
              subtitle={viewSubtitle}
              tracks={visibleTracks}
              currentTrackId={currentTrackId}
              isPlaying={isPlaying}
              hasFolderOrLocalMusic={hasFolderOrLocalMusic}
              favoriteIds={favoriteIds}
              playlists={playlists}
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              sourceFilter={sourceFilter}
              onSourceFilterChange={setSourceFilter}
              onPlayTrack={(track, list) => {
                if (track.id === currentTrackId) {
                  if (!isPlaying) togglePlayPause();
                } else {
                  handleSelectAndPlay(track, list);
                }
                setIsFullscreenPlayerOpen(true);
              }}
              onToggleFavorite={handleToggleFavorite}
              onAddToQueue={handleAddToQueue}
              onAddToPlaylist={handleAddToPlaylist}
              onMoveToVault={handleMoveToVault}
              onDeleteLocalTrack={handleDeleteLocalTrack}
              onTriggerUpload={triggerUpload}
              onLinkAutoFolder={handleLinkAutoFolder}
            />
          )}

          {activeView === 'queue' && (
            <QueueView
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              queueTracks={queueTracks}
              onPlayTrack={(track) => handleSelectAndPlay(track)}
              onMoveQueueItem={handleMoveQueueItem}
              onRemoveFromQueue={handleRemoveFromQueue}
              onClearQueue={() => setManualQueueIds([])}
            />
          )}

          {activeView === 'equalizer' && (
            <EqualizerView
              eqGains={eqGains}
              activePresetId={activePresetId}
              playbackRate={playbackRate}
              visualizerMode={visualizerMode}
              isPlaying={isPlaying}
              analyserRef={analyserNode}
              onChangeBand={handleChangeEqBand}
              onApplyPreset={handleApplyEqPreset}
              onResetEq={handleResetEq}
              onChangePlaybackRate={setPlaybackRate}
              onChangeVisualizerMode={setVisualizerMode}
            />
          )}

          {activeView === 'playlists' && (
            <PlaylistsView
              playlists={playlists}
              allTracks={publicTracks}
              favoriteIds={favoriteIds}
              onCreatePlaylist={handleCreatePlaylist}
              onDeletePlaylist={handleDeletePlaylist}
              onOpenPlaylist={(id) => {
                setActiveCollection(`playlist:${id}`);
                setActiveView('library');
              }}
              onOpenFavorites={() => {
                setActiveCollection('favorites');
                setActiveView('library');
              }}
              onPlayListTracks={(tracks) => {
                if (tracks.length > 0) {
                  handleSelectAndPlay(tracks[0], tracks);
                }
              }}
            />
          )}

          {activeView === 'vault' && (
            <VaultView
              hasPin={Boolean(vaultPinHash)}
              isUnlocked={isVaultUnlocked}
              vaultTracks={vaultTracks}
              vaultItems={vaultItems}
              currentTrackId={currentTrackId}
              isPlaying={isPlaying}
              onSetPin={handleSetPin}
              onUnlock={handleUnlockVault}
              onLock={handleLockVault}
              onResetPin={handleResetPin}
              onPlayTrack={(track, list) => {
                if (track.id === currentTrackId) {
                  togglePlayPause();
                } else {
                  handleSelectAndPlay(track, list);
                }
              }}
              onRestoreFromVault={handleRestoreFromVault}
              onDeleteLocalTrack={handleDeleteLocalTrack}
              onUploadAnyToVault={triggerVaultAnyUpload}
              onDeleteVaultItem={handleDeleteVaultItem}
            />
          )}

          {activeView === 'backgrounds' && (
            <BackgroundsView
              userBackgrounds={userBackgrounds}
              builtinBackgrounds={BUILTIN_BACKGROUNDS}
              settings={bgSettings}
              onUploadBackgrounds={handleUploadBackgrounds}
              onSelectBackground={(id) =>
                setBgSettings((prev) => ({
                  ...prev,
                  activeBackgroundId: id,
                  videoPaused: false,
                }))
              }
              onDeleteBackground={handleDeleteBackground}
              onUpdateSettings={(partial) =>
                setBgSettings((prev) => ({ ...prev, ...partial }))
              }
            />
          )}
        </main>

        <NowPlayingDeck
          track={currentTrack}
          dominantColor={dominantColor}
          currentTime={currentTime}
          isPlaying={isPlaying}
          isFavorite={currentTrack ? favoriteIds.has(currentTrack.id) : false}
          hasCustomBackground={hasVisualBackdrop}
          visualizerMode={visualizerMode}
          playbackRate={playbackRate}
          analyserRef={analyserNode}
          onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack.id)}
          onChangeVisualizerMode={setVisualizerMode}
          onCyclePlaybackRate={handleCyclePlaybackRate}
          onOpenEqualizer={() => setActiveView('equalizer')}
          onOpenFullscreen={() => setIsFullscreenPlayerOpen(true)}
        />
      </div>

      <TransportBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        isLoadingAudio={isLoadingAudio}
        hasCustomBackground={hasVisualBackdrop}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        isShuffle={isShuffle}
        repeatMode={repeatMode}
        isFavorite={currentTrack ? favoriteIds.has(currentTrack.id) : false}
        queueCount={queueTracks.length}
        onTogglePlayPause={togglePlayPause}
        onPrev={handleSmartPrev}
        onNext={handleNext}
        onSeek={seekTo}
        onVolumeChange={(vol) => {
          setIsMuted(false);
          setVolume(vol);
        }}
        onToggleMute={() => setIsMuted((m) => !m)}
        onToggleShuffle={() => setIsShuffle((s) => !s)}
        onCycleRepeat={handleCycleRepeat}
        onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack.id)}
        onOpenQueue={() => setActiveView('queue')}
        onOpenMobileSheet={() => setIsFullscreenPlayerOpen(true)}
      />

      <FullscreenPlayer
        isOpen={isFullscreenPlayerOpen}
        track={currentTrack}
        dominantColor={dominantColor}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        isFavorite={currentTrack ? favoriteIds.has(currentTrack.id) : false}
        isShuffle={isShuffle}
        repeatMode={repeatMode}
        visualizerMode={visualizerMode}
        analyserRef={analyserNode}
        onClose={() => setIsFullscreenPlayerOpen(false)}
        onTogglePlayPause={togglePlayPause}
        onPrev={handleSmartPrev}
        onNext={handleNext}
        onSeek={seekTo}
        onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack.id)}
        onToggleShuffle={() => setIsShuffle((s) => !s)}
        onCycleRepeat={handleCycleRepeat}
        onOpenEqualizer={() => setActiveView('equalizer')}
        onOpenQueue={() => setActiveView('queue')}
        onSaveLyrics={handleSaveLyrics}
      />

      {/* Drag & Drop Fullscreen Overlay */}
      {isDraggingFiles && (
        <div className="fixed inset-0 z-50 bg-[#0A0B0D]/85 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="max-w-md w-full p-8 rounded-2xl border-2 border-dashed border-[#FF5A1F] bg-[#121419] text-center">
            <UploadCloud size={36} className="mx-auto text-[#FF5A1F]" />
            <p className="mt-3 font-display text-lg font-semibold text-white">
              {activeView === 'vault' && isVaultUnlocked
                ? 'Suelta aquí para guardar en privado'
                : 'Suelta tus archivos de audio aquí'}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {activeView === 'vault' && isVaultUnlocked
                ? 'Acepta fotos, videos, canciones y documentos.'
                : 'Se extraerán sus carátulas y metadatos automáticamente.'}
            </p>
          </div>
        </div>
      )}

      {/* Offline indicator */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-4 sm:left-6 z-40 px-3.5 py-2 rounded-lg bg-[#181B22] border border-[#2D323E] text-xs font-medium text-zinc-200 shadow-lg"
        >
          Modo sin conexión
        </div>
      )}

      {/* Error or Action Toast */}
      {(audioError || toastMessage) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 right-4 sm:right-6 z-40 px-4 py-2.5 rounded-lg bg-[#181B22] border border-[#2D323E] text-xs font-medium text-zinc-100 shadow-lg"
        >
          {audioError || toastMessage}
        </div>
      )}
    </div>
  );
}
