import { describe, it, expect } from 'vitest';
import {
  applyMove,
  applyMoves,
  createSolvedState,
  generateScramble,
  invertMoves,
  isCubeSolved,
  isStandardSolvedOrientation,
  statesEqual,
} from '../cubeState';
import { validateCubeState } from '../cubeValidation';
import { CubeSize } from '../../types/cube';

describe('CubeState & Move Engine', () => {
  const sizes: CubeSize[] = [2, 3, 4, 5];

  it.each(sizes)('solved state is valid and solved for %dx%d', (size) => {
    const state = createSolvedState(size);
    expect(isCubeSolved(state, size)).toBe(true);
    expect(isStandardSolvedOrientation(state, size)).toBe(true);
    const val = validateCubeState(state, size);
    expect(val.valid).toBe(true);
    expect(val.errors).toEqual([]);
  });

  it.each(sizes)('4x outer move returns to solved state on %dx%d', (size) => {
    const moves = ['U', 'R', 'F', 'D', 'L', 'B'];
    const solved = createSolvedState(size);
    for (const m of moves) {
      let cur = solved;
      for (let i = 0; i < 4; i++) {
        cur = applyMove(cur, m, size);
      }
      expect(statesEqual(cur, solved)).toBe(true);
    }
  });

  it.each(sizes)('scramble + inverse returns to solved and scrambles remain valid on %dx%d', (size) => {
    const solved = createSolvedState(size);
    for (let trial = 0; trial < 5; trial++) {
      const scramble = generateScramble(size);
      const scrambled = applyMoves(solved, scramble, size);
      expect(isCubeSolved(scrambled, size)).toBe(false);

      const val = validateCubeState(scrambled, size);
      expect(val.valid).toBe(true);

      const restored = applyMoves(scrambled, invertMoves(scramble), size);
      expect(statesEqual(restored, solved)).toBe(true);
    }
  });

  it('wide and slice moves work mathematically on 3x3, 4x4, 5x5', () => {
    // 3x3 M4 = identity
    const s3 = createSolvedState(3);
    expect(statesEqual(applyMoves(s3, ['M', 'M', 'M', 'M'], 3), s3)).toBe(true);
    // Rw U Rw' U' x6 = identity? Wait: sexy move on Rw is period 6? Let's test Rw + Rw' = identity and Rw = R + M'
    const rAndMPrime = applyMoves(s3, ['R', "M'"], 3);
    const rw = applyMove(s3, 'Rw', 3);
    expect(statesEqual(rw, rAndMPrime)).toBe(true);

    // 4x4 2R + R = Rw
    const s4 = createSolvedState(4);
    expect(statesEqual(applyMoves(s4, ['R', '2R'], 4), applyMove(s4, 'Rw', 4))).toBe(true);

    // 5x5 3Rw = R + 2R + M'
    const s5 = createSolvedState(5);
    expect(
      statesEqual(applyMoves(s5, ['R', '2R', "M'"], 5), applyMove(s5, '3Rw', 5))
    ).toBe(true);
  });

  it('whole cube rotations preserve validity and match face cycles', () => {
    const s3 = createSolvedState(3);
    // x moves F -> U -> B -> D -> F
    const xMoved = applyMove(s3, 'x', 3);
    expect(xMoved.U[4]).toBe('G');
    expect(xMoved.B[4]).toBe('W');
    expect(xMoved.D[4]).toBe('B');
    expect(xMoved.F[4]).toBe('Y');
    expect(validateCubeState(xMoved, 3).valid).toBe(true);
  });
});

describe('CubeValidation Engine', () => {
  it('detects wrong color counts', () => {
    const s = createSolvedState(3);
    s.U[0] = 'R';
    const val = validateCubeState(s, 3);
    expect(val.valid).toBe(false);
    expect(val.errors[0]).toContain('Incorrect color counts');
  });

  it('detects corner twist parity error on 2x2 and 3x3', () => {
    for (const size of [2, 3] as CubeSize[]) {
      const s = createSolvedState(size);
      // Twist UFR corner in-place: U->R->F becomes R->F->U
      const uIdx = size * size - 1;
      const rIdx = 0;
      const fIdx = size - 1;
      const uCol = s.U[uIdx];
      const rCol = s.R[rIdx];
      const fCol = s.F[fIdx];
      s.U[uIdx] = rCol;
      s.R[rIdx] = fCol;
      s.F[fIdx] = uCol;

      const val = validateCubeState(s, size);
      expect(val.valid).toBe(false);
      expect(val.errors.some((e) => e.toLowerCase().includes('twist'))).toBe(true);
    }
  });

  it('detects edge flip parity error on 3x3 and 5x5', () => {
    for (const size of [3, 5] as CubeSize[]) {
      const s = createSolvedState(size);
      // Flip UF middle edge in-place
      const uMidCol = (size - 1) * size + Math.floor(size / 2);
      const fMidCol = Math.floor(size / 2);
      const tmp = s.U[uMidCol];
      s.U[uMidCol] = s.F[fMidCol];
      s.F[fMidCol] = tmp;

      const val = validateCubeState(s, size);
      expect(val.valid).toBe(false);
      expect(val.errors.some((e) => e.toLowerCase().includes('flip'))).toBe(true);
    }
  });

  it('detects permutation parity error (2 corners swapped) on 3x3', () => {
    const s = createSolvedState(3);
    // Swap UFR and UFL corners (valid twists, valid edges, wrong parity)
    // UFR: U[8], R[0], F[2]
    // UFL: U[6], F[0], L[2]
    const [ufrU, ufrR, ufrF] = [s.U[8], s.R[0], s.F[2]];
    const [uflU, uflF, uflL] = [s.U[6], s.F[0], s.L[2]];
    s.U[8] = uflU;
    s.R[0] = uflF;
    s.F[2] = uflL;
    s.U[6] = ufrU;
    s.F[0] = ufrR;
    s.L[2] = ufrF;

    const val = validateCubeState(s, 3);
    expect(val.valid).toBe(false);
    expect(val.errors.some((e) => e.toLowerCase().includes('permutation parity'))).toBe(true);
  });

  it('detects duplicate wing edges on 4x4', () => {
    const s = createSolvedState(4);
    // Swap UF-left and UF-right wings? No, if you swap UF-left (U[13]=W, F[1]=G) with UF-right (U[14]=W, F[2]=G),
    // wait: swapping U[13] with F[1] and U[14] with F[2] keeps W and G counts equal!
    // And each wing becomes (G,W) and (W,G) -> wait let's swap UF-left(W,G) with UB-left(W,B) in place? No, swap just one sticker pair so two wings duplicate!
    // Swap U[13] (W) with F[1] (G) only -> turns UF-left (W,G) into (G,W), duplicating UF-right's directed pair!
    const tmp = s.U[13];
    s.U[13] = s.F[1];
    s.F[1] = tmp;
    const val = validateCubeState(s, 4);
    expect(val.valid).toBe(false);
    expect(val.errors.some((e) => e.toLowerCase().includes('wing'))).toBe(true);
  });

  it('detects 5x5 t-center vs x-center swap', () => {
    const s = createSolvedState(5);
    // Swap U t-center (7, W) with F x-center (6, G)
    const tmp = s.U[7];
    s.U[7] = s.F[6];
    s.F[6] = tmp;
    const val = validateCubeState(s, 5);
    expect(val.valid).toBe(false);
    expect(val.errors.some((e) => e.includes('5×5 center piece mismatch'))).toBe(true);
  });
});
