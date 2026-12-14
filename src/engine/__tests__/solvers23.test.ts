import { describe, it, expect } from 'vitest';
import { applyMoves, createSolvedState, generateScramble, isCubeSolved } from '../cubeState';
import { solve2x2 } from '../solvers/solver2x2';
import { solve3x3 } from '../solvers/solver3x3';

describe('2x2 Solver', () => {
  it('solves 10 random 2x2 scrambles in both Beginner and Advanced modes', () => {
    const solved = createSolvedState(2);
    for (let i = 0; i < 10; i++) {
      const scramble = generateScramble(2, 12);
      const scrambled = applyMoves(solved, scramble, 2);

      const adv = solve2x2(scrambled, 'advanced', 'fewest');
      const afterAdv = applyMoves(
        scrambled,
        adv.steps.map((s) => s.notation),
        2
      );
      expect(isCubeSolved(afterAdv, 2)).toBe(true);
      expect(adv.steps.length).toBeLessThanOrEqual(11);

      const beg = solve2x2(scrambled, 'beginner', 'fast');
      const afterBeg = applyMoves(
        scrambled,
        beg.steps.map((s) => s.notation),
        2
      );
      expect(isCubeSolved(afterBeg, 2)).toBe(true);
    }
  }, 15000);
});

describe('3x3 Solver', () => {
  it('solves 10 random 3x3 scrambles in Beginner LBL and Kociemba modes', () => {
    const solved = createSolvedState(3);
    for (let i = 0; i < 10; i++) {
      const scramble = generateScramble(3, 22);
      const scrambled = applyMoves(solved, scramble, 3);

      const adv = solve3x3(scrambled, 'advanced', 'fast');
      const afterAdv = applyMoves(
        scrambled,
        adv.steps.map((s) => s.notation),
        3
      );
      expect(isCubeSolved(afterAdv, 3)).toBe(true);

      const beg = solve3x3(scrambled, 'beginner', 'fast');
      const afterBeg = applyMoves(
        scrambled,
        beg.steps.map((s) => s.notation),
        3
      );
      expect(isCubeSolved(afterBeg, 3)).toBe(true);
      // Verify beginner actually produced LBL stages (not falling back to Kociemba)
      expect(beg.steps.some((s) => s.stage.includes('White Cross'))).toBe(true);
    }
  }, 15000);

  it('solves rotated 3x3 orientation (x y) cleanly', () => {
    const solved = createSolvedState(3);
    const rotated = applyMoves(solved, ['x', 'y', 'R', 'U', "R'", "F'"], 3);
    const adv = solve3x3(rotated, 'advanced', 'fast');
    expect(isCubeSolved(applyMoves(rotated, adv.steps.map((s) => s.notation), 3), 3)).toBe(true);

    const beg = solve3x3(rotated, 'beginner', 'fast');
    expect(isCubeSolved(applyMoves(rotated, beg.steps.map((s) => s.notation), 3), 3)).toBe(true);
  });
});
