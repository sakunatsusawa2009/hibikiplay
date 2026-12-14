export interface LyricLine {
  time: number | null; // seconds if LRC synced, null if plain text
  text: string;
}

const LRC_LINE_REGEX = /^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\](.*)$/;

export function parseLyrics(raw?: string): LyricLine[] {
  if (!raw || !raw.trim()) return [];
  const lines = raw.split(/\r?\n/);
  const parsed: LyricLine[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Support multiple timestamps per line like [00:12.00][00:45.00]Chorus
    let remaining = trimmed;
    const timestamps: number[] = [];
    while (true) {
      const match = remaining.match(LRC_LINE_REGEX);
      if (!match) break;
      const mins = parseInt(match[1], 10);
      const secs = parseInt(match[2], 10);
      const msStr = match[3] || '0';
      const ms =
        msStr.length === 3
          ? parseInt(msStr, 10) / 1000
          : parseInt(msStr.padEnd(2, '0'), 10) / 100;
      timestamps.push(mins * 60 + secs + ms);
      remaining = match[4].trim();
    }

    if (timestamps.length > 0) {
      for (const time of timestamps) {
        if (remaining) parsed.push({ time, text: remaining });
      }
    } else if (!/^\[(ar|ti|al|by|offset):/i.test(trimmed)) {
      parsed.push({ time: null, text: trimmed });
    }
  }

  // Sort timed lines chronologically
  const hasTimed = parsed.some((l) => l.time !== null);
  if (hasTimed) {
    return parsed
      .filter((l) => l.time !== null)
      .sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  }
  return parsed;
}

export function getActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (lines.length === 0) return -1;
  if (lines[0].time === null) return 0;

  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].time;
    if (t !== null && currentTime >= t - 0.15) {
      active = i;
    } else {
      break;
    }
  }
  return active === -1 ? 0 : active;
}
