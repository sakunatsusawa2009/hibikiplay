export type RepeatMode = 'off' | 'all' | 'one';

export type VisualizerMode = 'bars' | 'wave';

export type ActiveView =
  | 'library'
  | 'queue'
  | 'equalizer'
  | 'playlists'
  | 'vault'
  | 'backgrounds';

export type LibrarySubTab = 'songs' | 'artists' | 'albums' | 'folders';

export type SynthPresetKey =
  | 'midnight'
  | 'minimal'
  | 'ambient'
  | 'modular'
  | 'rain'
  | 'eclipse';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number; // in seconds
  bpm?: number;
  musicalKey?: string;
  format: string;
  coverUrl?: string;
  accentColor?: string;
  lyrics?: string;
  folderName?: string;
  isLocal?: boolean;
  inVault?: boolean;
  fileSignature?: string;
  synthPreset?: SynthPresetKey;
  audioUrl?: string;
  addedAt: number;
}

export type VaultMediaKind = 'audio' | 'photo' | 'video' | 'file';

export interface VaultItem {
  id: string;
  name: string;
  kind: VaultMediaKind;
  mimeType: string;
  size: number;
  url: string;
  coverUrl?: string;
  duration?: number;
  createdAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
}

export interface BackgroundAsset {
  id: string;
  name: string;
  kind: 'image' | 'video';
  url: string;
  isBuiltin?: boolean;
  createdAt: number;
}

export interface BackgroundSettings {
  activeBackgroundId: string | null;
  overlayOpacity: number; // 0.20 to 0.92
  blurPx: number; // 0 to 24
  videoPaused: boolean;
}

export interface EqPreset {
  id: string;
  name: string;
  gains: [number, number, number, number, number]; // 60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz
}

export const EQ_BANDS = [
  { freq: 60, label: '60 Hz', role: 'Subgraves' },
  { freq: 230, label: '230 Hz', role: 'Graves' },
  { freq: 910, label: '910 Hz', role: 'Medios' },
  { freq: 3600, label: '3.6 kHz', role: 'Presencia' },
  { freq: 14000, label: '14 kHz', role: 'Brillo' },
] as const;

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Plano', gains: [0, 0, 0, 0, 0] },
  { id: 'studio', name: 'Estudio', gains: [2.5, 1, -0.5, 2, 3] },
  { id: 'bass', name: 'Graves Profundos', gains: [6.5, 4.5, 0, -1, 1] },
  { id: 'acoustic', name: 'Acústico', gains: [1.5, 0.5, 2, 3, 2.5] },
  { id: 'electronic', name: 'Electrónica', gains: [5, 2, -1.5, 3, 4.5] },
  { id: 'night', name: 'Nocturno', gains: [3, 1.5, 0.5, -2, -3] },
];
