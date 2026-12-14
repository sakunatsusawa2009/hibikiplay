const AUDIO_EXTENSIONS = /\.(mp3|wav|flac|ogg|m4a|aac|opus|webm)$/i;

export function isSupportedAudioFile(file: File): boolean {
  return file.type.startsWith('audio/') || AUDIO_EXTENSIONS.test(file.name);
}

export function computeFileSignature(file: File): string {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

export async function collectAudioFilesFromDirectory(
  dirHandle: FileSystemDirectoryHandle,
  maxDepth = 3,
  depth = 0
): Promise<File[]> {
  if (depth > maxDepth) return [];
  const collected: File[] = [];
  const iterable = dirHandle as unknown as {
    values: () => AsyncIterable<FileSystemHandle>;
  };
  for await (const entry of iterable.values()) {
    if (entry.kind === 'file') {
      const fileHandle = entry as FileSystemFileHandle;
      try {
        const file = await fileHandle.getFile();
        if (isSupportedAudioFile(file)) {
          collected.push(file);
        }
      } catch {
        // Skip unreadable file
      }
    } else if (entry.kind === 'directory') {
      const subFiles = await collectAudioFilesFromDirectory(
        entry as FileSystemDirectoryHandle,
        maxDepth,
        depth + 1
      );
      collected.push(...subFiles);
    }
  }
  return collected;
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`sonora_vault_v1:${pin}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
