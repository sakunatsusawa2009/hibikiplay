export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseAudioFileName(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  const dashSplit = withoutExt.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim() || 'Archivo local',
      title: dashSplit.slice(1).join(' - ').trim() || withoutExt,
    };
  }
  return {
    title: withoutExt || 'Pista sin título',
    artist: 'Archivo local',
  };
}

export function getAudioDurationFromUrl(url: string): Promise<number> {
  return new Promise((resolve) => {
    const tempAudio = new Audio();
    tempAudio.preload = 'metadata';
    const cleanup = () => {
      tempAudio.onloadedmetadata = null;
      tempAudio.onerror = null;
    };
    tempAudio.onloadedmetadata = () => {
      const dur = Number.isFinite(tempAudio.duration) ? tempAudio.duration : 0;
      cleanup();
      resolve(dur);
    };
    tempAudio.onerror = () => {
      cleanup();
      resolve(0);
    };
    tempAudio.src = url;
  });
}

export function getFileFormatLabel(fileName: string): string {
  const ext = fileName.split('.').pop()?.toUpperCase();
  return ext ? `${ext} · Local` : 'Audio · Local';
}
