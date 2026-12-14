import { describe, it, expect } from 'vitest';
import { classifyStickerRgb } from '../colorDetection';

describe('Color Detection Classifier', () => {
  it('accurately classifies Rubik sticker RGB samples', () => {
    expect(classifyStickerRgb(240, 240, 245)).toBe('W');
    expect(classifyStickerRgb(235, 205, 35)).toBe('Y');
    expect(classifyStickerRgb(195, 28, 32)).toBe('R');
    expect(classifyStickerRgb(245, 115, 25)).toBe('O');
    expect(classifyStickerRgb(24, 155, 65)).toBe('G');
    expect(classifyStickerRgb(30, 82, 210)).toBe('B');
  });
});
