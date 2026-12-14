import { describe, it, expect } from 'vitest';
import {
  applyMoves,
  createBlankEditableState,
  createSolvedState,
  FACES,
  generateScramble,
} from '../cubeState';
import { canPlaceSticker } from '../cubeInputRules';
import { CubeSize } from '../../types/cube';

describe('Real-Time Cube Input Piece Legality Rules', () => {
  it('blocks placing Orange on 2 or 3 sides of the same corner (screenshot case)', () => {
    const s = createBlankEditableState(3);
    // DFL corner: D[0], L[8], F[6]
    expect(canPlaceSticker(s, 3, 'F', 6, 'O').allowed).toBe(true);
    s.F[6] = 'O';

    // Same corner on L[8] and D[0] must be blocked!
    const tryL = canPlaceSticker(s, 3, 'L', 8, 'O');
    expect(tryL.allowed).toBe(false);
    expect(tryL.reasonEn).toContain('same');

    const tryD = canPlaceSticker(s, 3, 'D', 0, 'O');
    expect(tryD.allowed).toBe(false);
  });

  it('blocks opposite colors on the same corner or edge piece', () => {
    const s = createBlankEditableState(3);
    // UF edge: U[7], F[1]
    s.U[7] = 'W';
    expect(canPlaceSticker(s, 3, 'F', 1, 'Y').allowed).toBe(false);
    expect(canPlaceSticker(s, 3, 'F', 1, 'W').allowed).toBe(false);
    expect(canPlaceSticker(s, 3, 'F', 1, 'G').allowed).toBe(true);

    // UFR corner: U[8], R[0], F[2]
    s.U[8] = 'R';
    expect(canPlaceSticker(s, 3, 'R', 0, 'O').allowed).toBe(false);
  });

  it('blocks mirrored corner and duplicate corner/edge pieces', () => {
    const s = createBlankEditableState(3);
    // UFR corner: U[8]=W, F[2]=G -> R[0] MUST be R (O is mirrored!)
    s.U[8] = 'W';
    s.F[2] = 'G';
    expect(canPlaceSticker(s, 3, 'R', 0, 'O').allowed).toBe(false);
    expect(canPlaceSticker(s, 3, 'R', 0, 'R').allowed).toBe(true);
    s.R[0] = 'R';

    // Duplicate {W, G, R} corner at UFL (U[6]=W, L[2]=G -> F[0]=R would duplicate UFR)
    s.U[6] = 'W';
    s.L[2] = 'G';
    expect(canPlaceSticker(s, 3, 'F', 0, 'R').allowed).toBe(false);
  });

  it('enforces center orientation rules on 3x3 and 5x5', () => {
    const s = createBlankEditableState(3);
    s.U[4] = 'W';
    // D[4] must be Yellow, cannot be Red or Green
    expect(canPlaceSticker(s, 3, 'D', 4, 'R').allowed).toBe(false);
    expect(canPlaceSticker(s, 3, 'D', 4, 'Y').allowed).toBe(true);
    // F[4] cannot be Yellow (opposite of White) or White (duplicate)
    expect(canPlaceSticker(s, 3, 'F', 4, 'Y').allowed).toBe(false);
    expect(canPlaceSticker(s, 3, 'F', 4, 'W').allowed).toBe(false);
    // F[4]=G, R[4] cannot be O (would be mirrored!)
    s.F[4] = 'G';
    expect(canPlaceSticker(s, 3, 'R', 4, 'O').allowed).toBe(false);
    expect(canPlaceSticker(s, 3, 'R', 4, 'R').allowed).toBe(true);
  });

  it.each([2, 3, 4, 5] as CubeSize[])(
    'accepts 100% of stickers from valid random %ix scrambles placed sequentially',
    (size) => {
      const solved = createSolvedState(size);
      for (let t = 0; t < 4; t++) {
        const scrambled = applyMoves(solved, generateScramble(size), size);
        const draft = createBlankEditableState(size);
        for (const f of FACES) {
          for (let idx = 0; idx < size * size; idx++) {
            const targetColor = scrambled[f][idx];
            const res = canPlaceSticker(draft, size, f, idx, targetColor);
            expect(res.allowed).toBe(true);
            draft[f][idx] = targetColor;
          }
        }
      }
    }
  );
});
