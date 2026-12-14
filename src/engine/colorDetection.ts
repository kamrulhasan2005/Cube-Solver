import { CubeSize, StickerColor } from '../types/cube';

/**
 * Converts sRGB [0..255] to CIE L*a*b* for perceptually accurate Rubik's sticker classification
 * across varying lighting conditions (warm indoor, cool daylight, shadows).
 */
function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  let sr = r / 255;
  let sg = g / 255;
  let sb = b / 255;

  sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
  sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
  sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;

  const x = (sr * 0.4124 + sg * 0.3576 + sb * 0.1805) / 0.95047;
  const y = (sr * 0.2126 + sg * 0.7152 + sb * 0.0722) / 1.0;
  const z = (sr * 0.0193 + sg * 0.1192 + sb * 0.9505) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;

  let h = 0;
  if (d !== 0) {
    if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) * 60;
    else if (max === gg) h = ((bb - rr) / d + 2) * 60;
    else h = ((rr - gg) / d + 4) * 60;
  }
  return [h, s, v];
}

const REFERENCE_RGB: Record<StickerColor, [number, number, number]> = {
  W: [242, 245, 248],
  Y: [245, 210, 30],
  R: [205, 32, 32],
  O: [242, 112, 24],
  G: [26, 158, 68],
  B: [28, 86, 212],
};

const REFERENCE_LAB: Record<StickerColor, [number, number, number]> = {
  W: rgbToLab(...REFERENCE_RGB.W),
  Y: rgbToLab(...REFERENCE_RGB.Y),
  R: rgbToLab(...REFERENCE_RGB.R),
  O: rgbToLab(...REFERENCE_RGB.O),
  G: rgbToLab(...REFERENCE_RGB.G),
  B: rgbToLab(...REFERENCE_RGB.B),
};

export function classifyStickerRgb(r: number, g: number, b: number): StickerColor {
  const [h, s, v] = rgbToHsv(r, g, b);

  // Low saturation & bright => White
  if (s < 0.25 && v > 0.45) {
    return 'W';
  }

  // Strong HSV hue priors for Red vs Orange vs Yellow vs Green vs Blue
  if (s >= 0.35 && v >= 0.22) {
    if (h >= 75 && h <= 165) return 'G';
    if (h >= 190 && h <= 255) return 'B';
    if (h >= 44 && h < 75) return 'Y';
    if (h >= 14 && h < 44) return 'O';
    if (h < 14 || h >= 335) return 'R';
  }

  // Fallback to minimum CIE76 Delta-E distance
  const lab = rgbToLab(r, g, b);
  let bestColor: StickerColor = 'W';
  let bestDist = Infinity;

  for (const col of ['W', 'Y', 'R', 'O', 'G', 'B'] as StickerColor[]) {
    const ref = REFERENCE_LAB[col];
    const dL = lab[0] - ref[0];
    const da = lab[1] - ref[1];
    const db = lab[2] - ref[2];
    const dist = dL * dL + da * da + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestColor = col;
    }
  }

  return bestColor;
}

export interface SampledFaceResult {
  colors: StickerColor[];
  avgRgbs: [number, number, number][];
}

/**
 * Samples an N×N grid from the centered square ROI of an HTMLCanvasElement.
 * Each cell averages the inner 45% box to avoid black plastic borders between stickers.
 */
export function sampleCubeFaceFromCanvas(
  canvas: HTMLCanvasElement,
  size: CubeSize,
  roiFraction = 0.72
): SampledFaceResult {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      colors: Array<StickerColor>(size * size).fill('W'),
      avgRgbs: Array<[number, number, number]>(size * size).fill([255, 255, 255]),
    };
  }

  const w = canvas.width;
  const h = canvas.height;
  const side = Math.min(w, h) * roiFraction;
  const startX = (w - side) / 2;
  const startY = (h - side) / 2;
  const cellSize = side / size;

  const colors: StickerColor[] = [];
  const avgRgbs: [number, number, number][] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      // Sample inner 44% of each cell to avoid sticker borders & glare edges
      const pad = cellSize * 0.28;
      const sx = Math.max(0, Math.floor(startX + col * cellSize + pad));
      const sy = Math.max(0, Math.floor(startY + row * cellSize + pad));
      const sw = Math.max(1, Math.floor(cellSize - pad * 2));
      const sh = Math.max(1, Math.floor(cellSize - pad * 2));

      const img = ctx.getImageData(sx, sy, sw, sh);
      const data = img.data;
      let sumR = 0,
        sumG = 0,
        sumB = 0;
      const pxCount = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        sumR += data[i];
        sumG += data[i + 1];
        sumB += data[i + 2];
      }

      const avgR = Math.round(sumR / pxCount);
      const avgG = Math.round(sumG / pxCount);
      const avgB = Math.round(sumB / pxCount);

      avgRgbs.push([avgR, avgG, avgB]);
      colors.push(classifyStickerRgb(avgR, avgG, avgB));
    }
  }

  return { colors, avgRgbs };
}
