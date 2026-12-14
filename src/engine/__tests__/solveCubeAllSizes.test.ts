import { describe, it, expect } from 'vitest';
import { applyMoves, createSolvedState, generateScramble, isCubeSolved } from '../cubeState';
import { solveCube } from '../solvers/solveCube';
import { CubeSize } from '../../types/cube';

describe('Unified solveCube Engine (2x2, 3x3, 4x4, 5x5)', () => {
  const sizes: CubeSize[] = [2, 3, 4, 5];

  it.each(sizes)('verifies %dx cube solves cleanly for random scrambles in Beginner & Advanced modes', (size) => {
    const solved = createSolvedState(size);
    const trials = size <= 3 ? 5 : 3;

    for (let t = 0; t < trials; t++) {
      const scramble = generateScramble(size);
      const scrambled = applyMoves(solved, scramble, size);

      const adv = solveCube(scrambled, size, 'advanced', 'fewest');
      expect(adv.verified).toBe(true);
      expect(
        isCubeSolved(
          applyMoves(scrambled, adv.moves.map((m) => m.notation), size),
          size
        )
      ).toBe(true);

      const beg = solveCube(scrambled, size, 'beginner', 'fast');
      expect(beg.verified).toBe(true);
      expect(
        isCubeSolved(
          applyMoves(scrambled, beg.moves.map((m) => m.notation), size),
          size
        )
      ).toBe(true);
    }
  }, 45000);

  it('rejects invalid cube configurations without generating fake solutions', () => {
    const invalid3 = createSolvedState(3);
    invalid3.U[0] = 'R';
    expect(() => solveCube(invalid3, 3, 'auto', 'fast')).toThrow();
  });

  it('handles already solved cubes with 0 moves', () => {
    for (const size of sizes) {
      const res = solveCube(createSolvedState(size), size, 'auto', 'fast');
      expect(res.verified).toBe(true);
      expect(res.moveCount).toBe(0);
    }
  });
});
