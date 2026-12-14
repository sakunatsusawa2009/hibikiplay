export interface ParsedAudioMetadata {
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  lyrics?: string;
  coverDataUrl?: string;
}

function readSyncSafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeTextBytes(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 0) {
      return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0+$/, '').trim();
    }
    if (encoding === 1) {
      return new TextDecoder('utf-16').decode(bytes).replace(/\0+$/, '').trim();
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(bytes).replace(/\0+$/, '').trim();
    }
    return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/, '').trim();
  } catch {
    return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/, '').trim();
  }
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  const safeMime = mime && mime.startsWith('image/') ? mime : 'image/jpeg';
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return `data:${safeMime};base64,${btoa(binary)}`;
}

function detectImageMime(bytes: Uint8Array, fallback = 'image/jpeg'): string {
  if (bytes.length >= 4) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return 'image/png';
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      return 'image/jpeg';
    }
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
      return 'image/webp';
    }
  }
  return fallback;
}

function parseId3v2(buffer: ArrayBuffer): ParsedAudioMetadata {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const result: ParsedAudioMetadata = {};

  if (
    bytes.length < 10 ||
    bytes[0] !== 0x49 || // 'I'
    bytes[1] !== 0x44 || // 'D'
    bytes[2] !== 0x33 // '3'
  ) {
    return result;
  }

  const versionMajor = bytes[3];
  const flags = bytes[5];
  const tagSize = readSyncSafeInt(view, 6);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);
  let pos = 10;

  // Skip extended header if present (bit 6)
  if ((flags & 0x40) !== 0 && pos + 4 <= tagEnd) {
    const extSize =
      versionMajor === 4 ? readSyncSafeInt(view, pos) : view.getUint32(pos, false);
    pos += versionMajor === 4 ? extSize : extSize + 4;
  }

  while (pos + 10 <= tagEnd) {
    if (versionMajor === 2) {
      if (pos + 6 > tagEnd) break;
      const frameId = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2]);
      if (frameId === '\0\0\0') break;
      const frameSize =
        (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5];
      pos += 6;
      if (frameSize <= 0 || pos + frameSize > tagEnd) break;
      const payload = bytes.subarray(pos, pos + frameSize);
      if (frameId === 'TT2') result.title = decodeTextBytes(payload.subarray(1), payload[0]);
      else if (frameId === 'TP1') result.artist = decodeTextBytes(payload.subarray(1), payload[0]);
      else if (frameId === 'TAL') result.album = decodeTextBytes(payload.subarray(1), payload[0]);
      else if (frameId === 'PIC' && payload.length > 6 && !result.coverDataUrl) {
        const enc = payload[0];
        const fmt = String.fromCharCode(payload[1], payload[2], payload[3]).toLowerCase();
        let idx = 5; // skip encoding (1), image format (3), picture type (1)
        if (enc === 1 || enc === 2) {
          while (idx + 1 < payload.length && !(payload[idx] === 0 && payload[idx + 1] === 0)) {
            idx += 2;
          }
          idx += 2;
        } else {
          while (idx < payload.length && payload[idx] !== 0) idx++;
          idx += 1;
        }
        if (idx < payload.length) {
          const imgBytes = payload.subarray(idx);
          const mime = fmt === 'png' ? 'image/png' : detectImageMime(imgBytes);
          result.coverDataUrl = bytesToDataUrl(imgBytes, mime);
        }
      }
      pos += frameSize;
    } else {
      const frameId = String.fromCharCode(
        bytes[pos],
        bytes[pos + 1],
        bytes[pos + 2],
        bytes[pos + 3]
      );
      if (frameId === '\0\0\0\0' || bytes[pos] === 0) break;
      const frameSize =
        versionMajor === 4
          ? readSyncSafeInt(view, pos + 4)
          : view.getUint32(pos + 4, false);
      pos += 10;
      if (frameSize <= 0 || pos + frameSize > tagEnd) break;

      const payload = bytes.subarray(pos, pos + frameSize);
      if (frameId === 'TIT2' && payload.length > 1) {
        result.title = decodeTextBytes(payload.subarray(1), payload[0]);
      } else if (frameId === 'TPE1' && payload.length > 1) {
        result.artist = decodeTextBytes(payload.subarray(1), payload[0]);
      } else if (frameId === 'TALB' && payload.length > 1) {
        result.album = decodeTextBytes(payload.subarray(1), payload[0]);
      } else if (frameId === 'TCON' && payload.length > 1) {
        result.genre = decodeTextBytes(payload.subarray(1), payload[0]);
      } else if (frameId === 'USLT' && payload.length > 5 && !result.lyrics) {
        const enc = payload[0];
        let idx = 4; // encoding (1) + language (3)
        if (enc === 1 || enc === 2) {
          while (idx + 1 < payload.length && !(payload[idx] === 0 && payload[idx + 1] === 0)) {
            idx += 2;
          }
          idx += 2;
        } else {
          while (idx < payload.length && payload[idx] !== 0) idx++;
          idx += 1;
        }
        if (idx < payload.length) {
          result.lyrics = decodeTextBytes(payload.subarray(idx), enc);
        }
      } else if (frameId === 'APIC' && payload.length > 4 && !result.coverDataUrl) {
        const enc = payload[0];
        let idx = 1;
        while (idx < payload.length && payload[idx] !== 0) idx++;
        const mime = new TextDecoder('iso-8859-1')
          .decode(payload.subarray(1, idx))
          .trim();
        idx += 1; // null terminator
        idx += 1; // picture type byte
        if (enc === 1 || enc === 2) {
          while (idx + 1 < payload.length && !(payload[idx] === 0 && payload[idx + 1] === 0)) {
            idx += 2;
          }
          idx += 2;
        } else {
          while (idx < payload.length && payload[idx] !== 0) idx++;
          idx += 1;
        }
        if (idx < payload.length) {
          const imgBytes = payload.subarray(idx);
          const resolvedMime =
            mime.startsWith('image/') ? mime : detectImageMime(imgBytes);
          result.coverDataUrl = bytesToDataUrl(imgBytes, resolvedMime);
        }
      }
      pos += frameSize;
    }
  }

  return result;
}

function parseFlac(buffer: ArrayBuffer): ParsedAudioMetadata {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const result: ParsedAudioMetadata = {};

  if (
    bytes.length < 8 ||
    bytes[0] !== 0x66 || // 'f'
    bytes[1] !== 0x4c || // 'L'
    bytes[2] !== 0x61 || // 'a'
    bytes[3] !== 0x43 // 'C'
  ) {
    return result;
  }

  let pos = 4;
  let isLast = false;
  while (!isLast && pos + 4 <= bytes.length) {
    const header = bytes[pos];
    isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const blockSize =
      (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];
    pos += 4;
    if (pos + blockSize > bytes.length) break;

    if (blockType === 4) {
      // VORBIS_COMMENT
      let cPos = pos;
      if (cPos + 4 <= pos + blockSize) {
        const vendorLen = view.getUint32(cPos, true);
        cPos += 4 + vendorLen;
        if (cPos + 4 <= pos + blockSize) {
          const count = view.getUint32(cPos, true);
          cPos += 4;
          for (let i = 0; i < count && cPos + 4 <= pos + blockSize; i++) {
            const len = view.getUint32(cPos, true);
            cPos += 4;
            if (cPos + len > pos + blockSize) break;
            const entry = new TextDecoder('utf-8').decode(bytes.subarray(cPos, cPos + len));
            cPos += len;
            const eq = entry.indexOf('=');
            if (eq > 0) {
              const key = entry.slice(0, eq).toUpperCase();
              const val = entry.slice(eq + 1).trim();
              if (key === 'TITLE') result.title = val;
              else if (key === 'ARTIST') result.artist = val;
              else if (key === 'ALBUM') result.album = val;
              else if (key === 'GENRE') result.genre = val;
            }
          }
        }
      }
    } else if (blockType === 6 && !result.coverDataUrl) {
      // PICTURE
      let pPos = pos;
      if (pPos + 8 <= pos + blockSize) {
        pPos += 4; // picture type
        const mimeLen = view.getUint32(pPos, true) > 1000 ? view.getUint32(pPos, false) : view.getUint32(pPos, false);
        pPos += 4;
        if (pPos + mimeLen + 4 <= pos + blockSize) {
          const mime = new TextDecoder('ascii').decode(bytes.subarray(pPos, pPos + mimeLen));
          pPos += mimeLen;
          const descLen = view.getUint32(pPos, false);
          pPos += 4 + descLen;
          if (pPos + 20 <= pos + blockSize) {
            pPos += 16; // width, height, depth, colors
            const dataLen = view.getUint32(pPos, false);
            pPos += 4;
            if (pPos + dataLen <= pos + blockSize) {
              const imgBytes = bytes.subarray(pPos, pPos + dataLen);
              result.coverDataUrl = bytesToDataUrl(
                imgBytes,
                mime.startsWith('image/') ? mime : detectImageMime(imgBytes)
              );
            }
          }
        }
      }
    }
    pos += blockSize;
  }

  return result;
}

function parseMp4Atoms(buffer: ArrayBuffer): ParsedAudioMetadata {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const result: ParsedAudioMetadata = {};

  if (
    bytes.length < 12 ||
    String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) !== 'ftyp'
  ) {
    return result;
  }

  const readType = (offset: number) =>
    String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );

  const walk = (start: number, end: number) => {
    let pos = start;
    while (pos + 8 <= end) {
      let size = view.getUint32(pos, false);
      const type = readType(pos + 4);
      if (size === 0) size = end - pos;
      if (size < 8 || pos + size > end) break;

      if (type === 'moov' || type === 'udta' || type === 'ilst') {
        walk(pos + 8, pos + size);
      } else if (type === 'meta') {
        walk(pos + 12, pos + size);
      } else if (type === '\xa9nam' || type === '\xa9ART' || type === '\xa9alb' || type === '\xa9gen' || type === 'covr') {
        // Look inside for 'data' atom
        let inner = pos + 8;
        while (inner + 16 <= pos + size) {
          const dataSize = view.getUint32(inner, false);
          const dataType = readType(inner + 4);
          if (dataSize < 16 || inner + dataSize > pos + size) break;
          if (dataType === 'data') {
            const payload = bytes.subarray(inner + 16, inner + dataSize);
            if (type === 'covr' && !result.coverDataUrl) {
              const typeIndicator = view.getUint32(inner + 8, false);
              const mime =
                typeIndicator === 14
                  ? 'image/png'
                  : typeIndicator === 13
                    ? 'image/jpeg'
                    : detectImageMime(payload);
              result.coverDataUrl = bytesToDataUrl(payload, mime);
            } else if (type !== 'covr') {
              const text = new TextDecoder('utf-8').decode(payload).trim();
              if (type === '\xa9nam') result.title = text;
              else if (type === '\xa9ART') result.artist = text;
              else if (type === '\xa9alb') result.album = text;
              else if (type === '\xa9gen') result.genre = text;
            }
          }
          inner += dataSize;
        }
      }
      pos += size;
    }
  };

  walk(0, bytes.length);
  return result;
}

export function generateFallbackCoverDataUrl(title: string, artist: string): string {
  // Deterministic studio-grade vinyl sleeve cover so every track has crisp artwork
  let hash = 0;
  const seed = `${title}:${artist}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  const palettes = [
    ['#1A1512', '#FF5A1F', '#FDBA74'],
    ['#111820', '#38BDF8', '#93C5FD'],
    ['#17151C', '#F59E0B', '#FDE68A'],
    ['#141A17', '#10B981', '#A7F3D0'],
    ['#1D1418', '#FB7185', '#FECDD3'],
    ['#15171E', '#E2E8F0', '#94A3B8'],
  ];
  const [bg, accent, soft] = palettes[hash % palettes.length];
  const ringOffset = 18 + (hash % 24);
  const angle = hash % 360;

  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(
    0,
    0,
    Math.cos((angle * Math.PI) / 180) * 400,
    Math.sin((angle * Math.PI) / 180) * 400
  );
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#090A0D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 400, 400);

  // Subtle geometric sleeve circle
  ctx.beginPath();
  ctx.arc(200, 200, 128, 0, Math.PI * 2);
  ctx.strokeStyle = `${accent}55`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(200, 200, 86 + ringOffset, 0, Math.PI * 2);
  ctx.fillStyle = `${accent}24`;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(200, 200, 42, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(200, 200, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#090A0D';
  ctx.fill();

  // Monogram initials
  const initials = (title.trim()[0] || 'S').toUpperCase();
  ctx.fillStyle = soft;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(initials, 28, 46);

  return canvas.toDataURL('image/jpeg', 0.88);
}

export async function extractAudioMetadata(
  file: File,
  fallbackTitle: string,
  fallbackArtist: string
): Promise<ParsedAudioMetadata> {
  try {
    // Read up to first 2.5 MB (covers almost all embedded ID3/FLAC/MP4 cover art)
    const slice = file.slice(0, Math.min(file.size, 2_500_000));
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    let parsed: ParsedAudioMetadata = {};
    if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      parsed = parseId3v2(buffer);
    } else if (
      bytes.length >= 4 &&
      bytes[0] === 0x66 &&
      bytes[1] === 0x4c &&
      bytes[2] === 0x61 &&
      bytes[3] === 0x43
    ) {
      parsed = parseFlac(buffer);
    } else if (
      bytes.length >= 12 &&
      String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp'
    ) {
      // M4A files sometimes place moov at the end; if header slice didn't yield cover & file <= 20MB, scan full file
      parsed = parseMp4Atoms(buffer);
      if (!parsed.coverDataUrl && file.size > 2_500_000 && file.size <= 25_000_000) {
        const fullBuf = await file.arrayBuffer();
        parsed = parseMp4Atoms(fullBuf);
      }
    }

    if (!parsed.coverDataUrl) {
      parsed.coverDataUrl = generateFallbackCoverDataUrl(
        parsed.title || fallbackTitle,
        parsed.artist || fallbackArtist
      );
    }

    return parsed;
  } catch {
    return {
      coverDataUrl: generateFallbackCoverDataUrl(fallbackTitle, fallbackArtist),
    };
  }
}
