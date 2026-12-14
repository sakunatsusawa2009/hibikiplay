const colorCache = new Map<string, string>();
const DEFAULT_BG = '#181A22';

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

export async function extractDominantBgColor(imageUrl?: string): Promise<string> {
  if (!imageUrl) return DEFAULT_BG;
  const cached = colorCache.get(imageUrl);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(DEFAULT_BG);
          return;
        }
        ctx.drawImage(img, 0, 0, 16, 16);
        const data = ctx.getImageData(0, 0, 16, 16).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 128) continue;
          const [, sat, lum] = rgbToHsl(r, g, b);
          // Favor colorful pixels over pure black/white
          const weight = 1 + (sat / 100) * 3 - Math.abs(lum - 50) / 100;
          const safeWeight = Math.max(0.2, weight);
          rSum += r * safeWeight;
          gSum += g * safeWeight;
          bSum += b * safeWeight;
          weightSum += safeWeight;
        }

        if (weightSum === 0) {
          resolve(DEFAULT_BG);
          return;
        }

        const avgR = Math.round(rSum / weightSum);
        const avgG = Math.round(gSum / weightSum);
        const avgB = Math.round(bSum / weightSum);
        const [h, s] = rgbToHsl(avgR, avgG, avgB);

        // Clamp lightness to deep studio range (16%..23%) so white text always has >= 4.5:1 contrast
        const clampedSat = Math.round(Math.min(58, Math.max(22, s)));
        const color = `hsl(${Math.round(h)}, ${clampedSat}%, 19%)`;
        colorCache.set(imageUrl, color);
        resolve(color);
      } catch {
        resolve(DEFAULT_BG);
      }
    };
    img.onerror = () => resolve(DEFAULT_BG);
    img.src = imageUrl;
  });
}
