import { BackgroundAsset, Track, VaultItem } from '../types/music';
import { generateFallbackCoverDataUrl } from './audioMetadataParser';

const DB_NAME = 'sonora_local_audio_db';
const DB_VERSION = 3;
const AUDIO_STORE = 'audio_files';
const BACKGROUND_STORE = 'backgrounds';
const FOLDER_STORE = 'folder_handles';
const VAULT_STORE = 'vault_items';

interface StoredLocalFile {
  id: string;
  track: Omit<Track, 'audioUrl'>;
  blob: Blob;
}

interface StoredBackground {
  id: string;
  name: string;
  kind: 'image' | 'video';
  createdAt: number;
  blob: Blob;
}

interface StoredFolderHandle {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
}

interface StoredVaultRecord {
  id: string;
  name: string;
  kind: VaultItem['kind'];
  mimeType: string;
  size: number;
  coverUrl?: string;
  duration?: number;
  createdAt: number;
  blob: Blob;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BACKGROUND_STORE)) {
        db.createObjectStore(BACKGROUND_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(FOLDER_STORE)) {
        db.createObjectStore(FOLDER_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(VAULT_STORE)) {
        db.createObjectStore(VAULT_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalTrack(track: Track, file: Blob): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    const store = tx.objectStore(AUDIO_STORE);
    const { audioUrl: _ignored, ...trackMeta } = track;
    const record: StoredLocalFile = {
      id: track.id,
      track: trackMeta,
      blob: file,
    };
    store.put(record);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB quota/privacy failures
  }
}

export async function updateLocalTrackVault(id: string, inVault: boolean): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    const store = tx.objectStore(AUDIO_STORE);
    const req = store.get(id);
    await new Promise<void>((resolve) => {
      req.onsuccess = () => {
        const record = req.result as StoredLocalFile | undefined;
        if (record) {
          record.track.inVault = inVault;
          store.put(record);
        }
        resolve();
      };
      req.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export async function updateLocalTrackLyrics(id: string, lyrics: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    const store = tx.objectStore(AUDIO_STORE);
    const req = store.get(id);
    await new Promise<void>((resolve) => {
      req.onsuccess = () => {
        const record = req.result as StoredLocalFile | undefined;
        if (record) {
          record.track.lyrics = lyrics;
          store.put(record);
        }
        resolve();
      };
      req.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export async function loadLocalTracks(): Promise<Track[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(AUDIO_STORE, 'readonly');
    const store = tx.objectStore(AUDIO_STORE);
    const request = store.getAll();
    const records = await new Promise<StoredLocalFile[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as StoredLocalFile[]);
      request.onerror = () => reject(request.error);
    });
    return records.map((r) => ({
      ...r.track,
      coverUrl:
        r.track.coverUrl || generateFallbackCoverDataUrl(r.track.title, r.track.artist),
      audioUrl: URL.createObjectURL(r.blob),
      isLocal: true,
    }));
  } catch {
    return [];
  }
}

export async function deleteLocalTrack(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).delete(id);
  } catch {
    // Ignore
  }
}

// --- Mixed Private Vault Items (Photos, Videos, Audio, Documents) ---

export async function saveVaultItem(item: VaultItem, blob: Blob): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(VAULT_STORE, 'readwrite');
    const record: StoredVaultRecord = {
      id: item.id,
      name: item.name,
      kind: item.kind,
      mimeType: item.mimeType,
      size: item.size,
      coverUrl: item.coverUrl,
      duration: item.duration,
      createdAt: item.createdAt,
      blob,
    };
    tx.objectStore(VAULT_STORE).put(record);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function loadVaultItems(): Promise<VaultItem[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(VAULT_STORE, 'readonly');
    const request = tx.objectStore(VAULT_STORE).getAll();
    const records = await new Promise<StoredVaultRecord[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as StoredVaultRecord[]);
      request.onerror = () => reject(request.error);
    });
    return records
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind,
        mimeType: r.mimeType,
        size: r.size,
        coverUrl: r.coverUrl,
        duration: r.duration,
        createdAt: r.createdAt,
        url: URL.createObjectURL(r.blob),
      }));
  } catch {
    return [];
  }
}

export async function deleteVaultItem(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(VAULT_STORE, 'readwrite');
    tx.objectStore(VAULT_STORE).delete(id);
  } catch {
    // Ignore
  }
}

// --- Custom Image & Video Backgrounds ---

export async function saveBackgroundAsset(asset: BackgroundAsset, blob: Blob): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(BACKGROUND_STORE, 'readwrite');
    const record: StoredBackground = {
      id: asset.id,
      name: asset.name,
      kind: asset.kind,
      createdAt: asset.createdAt,
      blob,
    };
    tx.objectStore(BACKGROUND_STORE).put(record);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function loadBackgroundAssets(): Promise<BackgroundAsset[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(BACKGROUND_STORE, 'readonly');
    const request = tx.objectStore(BACKGROUND_STORE).getAll();
    const records = await new Promise<StoredBackground[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as StoredBackground[]);
      request.onerror = () => reject(request.error);
    });
    return records
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind,
        url: URL.createObjectURL(r.blob),
        createdAt: r.createdAt,
      }));
  } catch {
    return [];
  }
}

export async function deleteBackgroundAsset(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(BACKGROUND_STORE, 'readwrite');
    tx.objectStore(BACKGROUND_STORE).delete(id);
  } catch {
    // Ignore
  }
}

// --- Linked Music Directory Handle (Auto-Import) ---

export async function saveLinkedDirectory(handle: FileSystemDirectoryHandle): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(FOLDER_STORE, 'readwrite');
    const record: StoredFolderHandle = {
      id: 'primary-music-folder',
      name: handle.name,
      handle,
    };
    tx.objectStore(FOLDER_STORE).put(record);
  } catch {
    // Ignore
  }
}

export async function loadLinkedDirectory(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openDB();
    const tx = db.transaction(FOLDER_STORE, 'readonly');
    const request = tx.objectStore(FOLDER_STORE).get('primary-music-folder');
    const record = await new Promise<StoredFolderHandle | undefined>((resolve) => {
      request.onsuccess = () => resolve(request.result as StoredFolderHandle | undefined);
      request.onerror = () => resolve(undefined);
    });
    return record?.handle ?? null;
  } catch {
    return null;
  }
}
