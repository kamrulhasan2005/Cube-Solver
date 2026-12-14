import { CubeState, FaceName, SolutionPriority, SolverMode, StickerColor } from '../../types/cube';
import { applyMove, applyMoves, FACES, isCubeSolved } from '../cubeState';
import { solve3x3 } from './solver3x3';
import { RawMoveStep, simplifyRawSteps } from './solverTypes';

// 5x5 Face Layout (0..24):
// 0  1  2  3  4
// 5  6  7  8  9
// 10 11 12 13 14
// 15 16 17 18 19
// 20 21 22 23 24
const X_CENTER_IDXS = [6, 8, 16, 18] as const;
const T_CENTER_IDXS = [7, 11, 13, 17] as const;

type Vec24 = StickerColor[];

function buildCenterPerm(indices: readonly number[], move: string, cache: Map<string, Uint8Array>): Uint8Array {
  const cached = cache.get(move);
  if (cached) return cached;

  const tagged: Record<FaceName, number[]> = {
    U: new Array(25).fill(-1),
    R: new Array(25).fill(-1),
    F: new Array(25).fill(-1),
    D: new Array(25).fill(-1),
    L: new Array(25).fill(-1),
    B: new Array(25).fill(-1),
  };
  let id = 0;
  for (const f of FACES) {
    for (const idx of indices) tagged[f][idx] = id++;
  }

  const s = {
    U: tagged.U.map(String),
    R: tagged.R.map(String),
    F: tagged.F.map(String),
    D: tagged.D.map(String),
    L: tagged.L.map(String),
    B: tagged.B.map(String),
  } as unknown as CubeState;

  const after = applyMove(s, move, 5);
  const perm = new Uint8Array(24);
  let out = 0;
  for (const f of FACES) {
    for (const idx of indices) {
      perm[out++] = parseInt(after[f][idx] as unknown as string, 10);
    }
  }
  cache.set(move, perm);
  return perm;
}

const xPermCache = new Map<string, Uint8Array>();
const tPermCache = new Map<string, Uint8Array>();

function applyVec24(
  vec: Vec24,
  moves: string[],
  indices: readonly number[],
  cache: Map<string, Uint8Array>
): Vec24 {
  let cur = vec;
  for (const m of moves) {
    const p = buildCenterPerm(indices, m, cache);
    const next = new Array<StickerColor>(24);
    for (let i = 0; i < 24; i++) next[i] = cur[p[i]];
    cur = next;
  }
  return cur;
}

function extractVec24(state: CubeState, indices: readonly number[]): Vec24 {
  const v: StickerColor[] = [];
  for (const f of FACES) {
    for (const idx of indices) v.push(state[f][idx]);
  }
  return v;
}

const FACE_OFF: Record<FaceName, number> = { U: 0, R: 4, F: 8, D: 12, L: 16, B: 20 };

function countVecFace(vec: Vec24, face: FaceName, color: StickerColor): number {
  const off = FACE_OFF[face];
  let c = 0;
  for (let i = 0; i < 4; i++) if (vec[off + i] === color) c++;
  return c;
}

/**
 * Solves all 48 movable center stickers on a 5x5 cube:
 * 1) X-centers (corners of 3x3 center)
 * 2) T-centers (edges of 3x3 center) using X-center-preserving commutators!
 */
export function solve5x5Centers(start: CubeState): { state: CubeState; steps: RawMoveStep[] } {
  let cur = start;
  const steps: RawMoveStep[] = [];

  // Target center color = fixed middle sticker [12] of each face
  const TARGET: Record<FaceName, StickerColor> = {
    U: start.U[12],
    R: start.R[12],
    F: start.F[12],
    D: start.D[12],
    L: start.L[12],
    B: start.B[12],
  };

  let xVec = extractVec24(cur, X_CENTER_IDXS);
  let tVec = extractVec24(cur, T_CENTER_IDXS);

  const push = (moves: string[], stage: string, stageBn: string) => {
    if (moves.length === 0) return;
    cur = applyMoves(cur, moves, 5);
    xVec = applyVec24(xVec, moves, X_CENTER_IDXS, xPermCache);
    tVec = applyVec24(tVec, moves, T_CENTER_IDXS, tPermCache);
    for (const notation of moves) {
      steps.push({ notation, stage, stageBn });
    }
  };

  const faceTurns = (f: FaceName): string[][] => [[], [f], [`${f}'`], [`${f}2`]];

  // Generic 24-sticker center solver parameterized by (vec, applyFn, commutators)
  const solveCenterGroup = (
    isX: boolean,
    stage: string,
    stageBn: string,
    buildAxisComms: (axisFace: 'U' | 'D') => string[][],
    buildAdjSideComms: (tFace: FaceName, sFace: FaceName) => string[][],
    dMoves: string[],
    preserveOtherOk: (moves: string[]) => boolean
  ) => {
    const getVec = () => (isX ? xVec : tVec);
    const applyFn = (v: Vec24, moves: string[]) =>
      isX
        ? applyVec24(v, moves, X_CENTER_IDXS, xPermCache)
        : applyVec24(v, moves, T_CENTER_IDXS, tPermCache);

    // 1. Solve D (first 3 via fast BFS if dMoves provided, then exact D-commutators)
    while (dMoves.length > 0 && countVecFace(getVec(), 'D', TARGET.D) < 3) {
      const v0 = getVec();
      const startCnt = countVecFace(v0, 'D', TARGET.D);
      const visited = new Set<string>([v0.join('')]);
      const queue: { v: Vec24; path: string[] }[] = [{ v: v0, path: [] }];
      let head = 0;
      let found: string[] | null = null;
      while (head < queue.length && visited.size < 2500) {
        const node = queue[head++];
        for (const m of dMoves) {
          const nv = applyFn(node.v, [m]);
          const k = nv.join('');
          if (visited.has(k)) continue;
          visited.add(k);
          const path = [...node.path, m];
          if (countVecFace(nv, 'D', TARGET.D) > startCnt && preserveOtherOk(path)) {
            found = path;
            break;
          }
          queue.push({ v: nv, path });
        }
        if (found) break;
      }
      if (!found) break;
      push(found, stage, stageBn);
    }

    const dComms = buildAxisComms('D');
    const uComms = buildAxisComms('U');
    const sideFaces: FaceName[] = ['F', 'R', 'B', 'L'];

    while (countVecFace(getVec(), 'D', TARGET.D) < 4) {
      const v0 = getVec();
      const curD = countVecFace(v0, 'D', TARGET.D);
      let best: string[] | null = null;
      for (const dSet of faceTurns('D')) {
        for (const sf of sideFaces) {
          if (countVecFace(v0, sf, TARGET.D) === 0) continue;
          for (const sSet of faceTurns(sf)) {
            for (const comm of dComms) {
              const seq = [...dSet, ...sSet, ...comm];
              const nv = applyFn(v0, seq);
              if (countVecFace(nv, 'D', TARGET.D) > curD && preserveOtherOk(seq)) {
                best = seq;
                break;
              }
            }
            if (best) break;
          }
          if (best) break;
        }
        if (best) break;
      }
      if (!best && countVecFace(v0, 'U', TARGET.D) > 0) {
        for (const uSet of faceTurns('U')) {
          for (const comm of uComms) {
            const seq = [...uSet, ...comm];
            const nv = applyFn(v0, seq);
            if (
              countVecFace(nv, 'D', TARGET.D) === curD &&
              countVecFace(nv, 'U', TARGET.D) < countVecFace(v0, 'U', TARGET.D) &&
              preserveOtherOk(seq)
            ) {
              best = seq;
              break;
            }
          }
          if (best) break;
        }
      }
      if (!best) break;
      push(best, stage, stageBn);
    }

    // 2. Solve U keeping D locked
    while (countVecFace(getVec(), 'U', TARGET.U) < 4) {
      const v0 = getVec();
      const curU = countVecFace(v0, 'U', TARGET.U);
      let best: string[] | null = null;
      for (const uSet of faceTurns('U')) {
        for (const sf of sideFaces) {
          if (countVecFace(v0, sf, TARGET.U) === 0) continue;
          for (const sSet of faceTurns(sf)) {
            for (const comm of uComms) {
              const seq = [...uSet, ...sSet, ...comm];
              const nv = applyFn(v0, seq);
              if (
                countVecFace(nv, 'D', TARGET.D) === 4 &&
                countVecFace(nv, 'U', TARGET.U) > curU &&
                preserveOtherOk(seq)
              ) {
                best = seq;
                break;
              }
            }
            if (best) break;
          }
          if (best) break;
        }
        if (best) break;
      }
      if (!best) break;
      push(best, stage, stageBn);
    }

    // 3. Solve F -> R -> B -> L
    const transferSide = (
      tFace: FaceName,
      sFace: FaceName,
      col: StickerColor,
      locked: FaceName[],
      preserveFace?: FaceName
    ): boolean => {
      const v0 = getVec();
      const curT = countVecFace(v0, tFace, col);
      const beforePres = preserveFace ? countVecFace(v0, preserveFace, col) : 0;
      const comms = buildAdjSideComms(tFace, sFace);
      for (const tSet of faceTurns(tFace)) {
        for (const sSet of faceTurns(sFace)) {
          for (const comm of comms) {
            const seq = [...tSet, ...sSet, ...comm];
            const nv = applyFn(v0, seq);
            const lockedOk = locked.every((lf) => countVecFace(nv, lf, TARGET[lf]) === 4);
            const presOk = !preserveFace || countVecFace(nv, preserveFace, col) >= beforePres;
            if (lockedOk && presOk && countVecFace(nv, tFace, col) > curT && preserveOtherOk(seq)) {
              push(seq, stage, stageBn);
              return true;
            }
          }
        }
      }
      return false;
    };

    while (countVecFace(getVec(), 'F', TARGET.F) < 4) {
      const v0 = getVec();
      if (countVecFace(v0, 'R', TARGET.F) > 0 && transferSide('F', 'R', TARGET.F, ['D', 'U'])) continue;
      if (countVecFace(v0, 'L', TARGET.F) > 0 && transferSide('F', 'L', TARGET.F, ['D', 'U'])) continue;
      if (countVecFace(v0, 'B', TARGET.F) > 0 && transferSide('R', 'B', TARGET.F, ['D', 'U'], 'F')) continue;
      break;
    }

    while (countVecFace(getVec(), 'R', TARGET.R) < 4) {
      const v0 = getVec();
      if (countVecFace(v0, 'B', TARGET.R) > 0 && transferSide('R', 'B', TARGET.R, ['D', 'U', 'F'])) continue;
      if (countVecFace(v0, 'L', TARGET.R) > 0 && transferSide('B', 'L', TARGET.R, ['D', 'U', 'F'], 'R')) continue;
      break;
    }

    while (countVecFace(getVec(), 'B', TARGET.B) < 4) {
      const v0 = getVec();
      if (countVecFace(v0, 'L', TARGET.B) > 0 && transferSide('B', 'L', TARGET.B, ['D', 'U', 'F', 'R'])) continue;
      break;
    }
  };

  // --- Pass 1: X-centers ---
  const buildXAxisComms = (axisFace: 'U' | 'D'): string[][] => {
    const res: string[][] = [];
    const pairs: [string, string][] = [
      ['2R', "2L'"], ["2R'", '2L'], ['2R', '2L'], ["2R'", "2L'"],
      ['2F', "2B'"], ["2F'", '2B'], ['2F', '2B'], ["2F'", "2B'"],
    ];
    const turns = axisFace === 'U' ? ['U', "U'", 'U2'] : ['D', "D'", 'D2'];
    for (const [a, b] of pairs) {
      const ai = a.endsWith("'") ? a.slice(0, -1) : `${a}'`;
      const bi = b.endsWith("'") ? b.slice(0, -1) : `${b}'`;
      for (const t of turns) {
        const ti = t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : `${t}'`;
        res.push([a, t, b, ti, ai, t, bi, ti]);
      }
    }
    return res;
  };

  const buildXAdjSideComms = (tFace: FaceName, sFace: FaceName): string[][] => {
    const res: string[][] = [];
    const slices = ['2U', "2U'", '2D', "2D'"];
    const tTurns = [tFace, `${tFace}'`, `${tFace}2`];
    const sTurns = [sFace, `${sFace}'`, `${sFace}2`];
    for (const sl of slices) {
      const sli = sl.endsWith("'") ? sl.slice(0, -1) : `${sl}'`;
      for (const st of sTurns) {
        const sti = st.endsWith('2') ? st : st.endsWith("'") ? st.slice(0, -1) : `${st}'`;
        for (const tt of tTurns) {
          const tti = tt.endsWith('2') ? tt : tt.endsWith("'") ? tt.slice(0, -1) : `${tt}'`;
          res.push([sl, st, sli, tt, sl, sti, sli, tti]);
        }
      }
    }
    return res;
  };

  solveCenterGroup(
    true,
    'Stage 1A: Solve 5×5 X-Centers',
    'ধাপ ১ক: ৫×৫ এক্স-সেন্টার মেলানো',
    buildXAxisComms,
    buildXAdjSideComms,
    ['U', "U'", 'U2', 'D', "D'", 'D2', 'F', "F'", 'F2', 'R', "R'", 'R2', 'B', "B'", 'B2', 'L', "L'", 'L2', '2R', "2R'", '2R2', '2L', "2L'", '2L2', '2F', "2F'", '2F2', '2B', "2B'", '2B2'],
    () => true
  );

  // --- Pass 2: T-centers (preserving ALL 24 X-centers!) ---
  const buildTAxisComms = (axisFace: 'U' | 'D'): string[][] => {
    const res: string[][] = [];
    // Commutators between (2R/2L/2F/2B) and (M/S) with U/D turns:
    // Because M/S never touch X-centers, [2R, U' M' U] preserves ALL X-centers 100%!
    const pairs: [string, string][] = [
      ['2R', 'M'], ['2R', "M'"], ["2R'", 'M'], ["2R'", "M'"],
      ['2L', 'M'], ['2L', "M'"], ["2L'", 'M'], ["2L'", "M'"],
      ['2F', 'S'], ['2F', "S'"], ["2F'", 'S'], ["2F'", "S'"],
      ['2B', 'S'], ['2B', "S'"], ["2B'", 'S'], ["2B'", "S'"],
    ];
    const turns = axisFace === 'U' ? ['U', "U'", 'U2'] : ['D', "D'", 'D2'];
    for (const [a, b] of pairs) {
      const ai = a.endsWith("'") ? a.slice(0, -1) : `${a}'`;
      const bi = b.endsWith("'") ? b.slice(0, -1) : `${b}'`;
      for (const t of turns) {
        const ti = t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : `${t}'`;
        res.push([a, t, b, ti, ai, t, bi, ti]);
        res.push([b, t, a, ti, bi, t, ai, ti]);
      }
    }
    return res;
  };

  const buildTAdjSideComms = (tFace: FaceName, sFace: FaceName): string[][] => {
    const res: string[][] = [];
    const tTurns = [tFace, `${tFace}'`, `${tFace}2`];
    const sTurns = [sFace, `${sFace}'`, `${sFace}2`];
    for (const sl of ['E', "E'"]) {
      const sli = sl === 'E' ? "E'" : 'E';
      for (const st of sTurns) {
        const sti = st.endsWith('2') ? st : st.endsWith("'") ? st.slice(0, -1) : `${st}'`;
        for (const tt of tTurns) {
          const tti = tt.endsWith('2') ? tt : tt.endsWith("'") ? tt.slice(0, -1) : `${tt}'`;
          res.push([sl, st, sli, tt, sl, sti, sli, tti]);
        }
      }
    }
    const outerSlices = ['2U', "2U'", '2D', "2D'"];
    const mids = ['E', "E'"];
    for (const osl of outerSlices) {
      const osli = osl.endsWith("'") ? osl.slice(0, -1) : `${osl}'`;
      for (const f of [tFace, sFace]) {
        for (const ft of [`${f}`, `${f}'`]) {
          const fti = ft.endsWith("'") ? ft.slice(0, -1) : `${ft}'`;
          for (const mid of mids) {
            const midi = mid === 'E' ? "E'" : 'E';
            res.push([osl, ft, mid, fti, osli, ft, midi, fti]);
            res.push([ft, mid, fti, osl, ft, midi, fti, osli]);
          }
        }
      }
    }
    return res;
  };

  const isXSolved = (moves: string[]) => {
    const nx = applyVec24(xVec, moves, X_CENTER_IDXS, xPermCache);
    return FACES.every((f) => countVecFace(nx, f, TARGET[f]) === 4);
  };

  // Wait: also debug center failures if needed
  solveCenterGroup(
    false,
    'Stage 1B: Solve 5×5 T-Centers',
    'ধাপ ১খ: ৫×৫ টি-সেন্টার মেলানো',
    buildTAxisComms,
    buildTAdjSideComms,
    [],
    isXSolved
  );

  return { state: cur, steps };
}

// ---------- Stage 2: 5x5 Edge (Tredge) Pairing ----------

interface EdgeSlot5 {
  name: string;
  f1: FaceName;
  w1a: number;
  m1: number;
  w1b: number;
  f2: FaceName;
  w2a: number;
  m2: number;
  w2b: number;
}

// Verified 5x5 indices (0..24):
// Top edge (row 0): cols 1, 2, 3
// Bottom edge (row 4): cols 21, 22, 23
// Left edge (col 0): rows 5, 10, 15
// Right edge (col 4): rows 9, 14, 19
const EDGE_SLOTS_5: EdgeSlot5[] = [
  // Equator (w1a/w2a = top wing, m = middle, w1b/w2b = bottom wing)
  { name: 'FR', f1: 'F', w1a: 9, m1: 14, w1b: 19, f2: 'R', w2a: 5, m2: 10, w2b: 15 },
  { name: 'FL', f1: 'F', w1a: 5, m1: 10, w1b: 15, f2: 'L', w2a: 9, m2: 14, w2b: 19 },
  { name: 'BL', f1: 'B', w1a: 9, m1: 14, w1b: 19, f2: 'L', w2a: 5, m2: 10, w2b: 15 },
  { name: 'BR', f1: 'B', w1a: 5, m1: 10, w1b: 19, f2: 'R', w2a: 9, m2: 14, w2b: 19 },
  // Wait: fix BR f1: B left-edge is col 0 -> rows 5, 10, 15! Let's write carefully!
];
// Re-declare cleanly with zero typos:
const EDGE_SLOTS_5_EXACT: EdgeSlot5[] = [
  // Equator (y = +2, 0, -2)
  { name: 'FR', f1: 'F', w1a: 9, m1: 14, w1b: 19, f2: 'R', w2a: 5, m2: 10, w2b: 15 },
  { name: 'FL', f1: 'F', w1a: 5, m1: 10, w1b: 15, f2: 'L', w2a: 9, m2: 14, w2b: 19 },
  { name: 'BL', f1: 'B', w1a: 9, m1: 14, w1b: 19, f2: 'L', w2a: 5, m2: 10, w2b: 15 },
  { name: 'BR', f1: 'B', w1a: 5, m1: 10, w1b: 15, f2: 'R', w2a: 9, m2: 14, w2b: 19 },
  // Top (U)
  { name: 'UF', f1: 'U', w1a: 21, m1: 22, w1b: 23, f2: 'F', w2a: 1, m2: 2, w2b: 3 },
  { name: 'UR', f1: 'U', w1a: 19, m1: 14, w1b: 9, f2: 'R', w2a: 1, m2: 2, w2b: 3 },
  { name: 'UB', f1: 'U', w1a: 3, m1: 2, w1b: 1, f2: 'B', w2a: 1, m2: 2, w2b: 3 },
  { name: 'UL', f1: 'U', w1a: 5, m1: 10, w1b: 15, f2: 'L', w2a: 1, m2: 2, w2b: 3 },
  // Bottom (D)
  { name: 'DF', f1: 'D', w1a: 1, m1: 2, w1b: 3, f2: 'F', w2a: 21, m2: 22, w2b: 23 },
  { name: 'DR', f1: 'D', w1a: 9, m1: 14, w1b: 19, f2: 'R', w2a: 21, m2: 22, w2b: 23 },
  { name: 'DB', f1: 'D', w1a: 23, m1: 22, w1b: 21, f2: 'B', w2a: 21, m2: 22, w2b: 23 },
  { name: 'DL', f1: 'D', w1a: 15, m1: 10, w1b: 5, f2: 'L', w2a: 21, m2: 22, w2b: 23 },
];
void EDGE_SLOTS_5;

function countMatchedWings5(state: CubeState): number {
  let count = 0;
  for (const sl of EDGE_SLOTS_5_EXACT) {
    const m1 = state[sl.f1][sl.m1];
    const m2 = state[sl.f2][sl.m2];
    if (state[sl.f1][sl.w1a] === m1 && state[sl.f2][sl.w2a] === m2) count++;
    if (state[sl.f1][sl.w1b] === m1 && state[sl.f2][sl.w2b] === m2) count++;
  }
  return count;
}

function isSlotPaired5(state: CubeState, sl: EdgeSlot5): boolean {
  const m1 = state[sl.f1][sl.m1];
  const m2 = state[sl.f2][sl.m2];
  return (
    state[sl.f1][sl.w1a] === m1 &&
    state[sl.f2][sl.w2a] === m2 &&
    state[sl.f1][sl.w1b] === m1 &&
    state[sl.f2][sl.w2b] === m2
  );
}

function wingColors5(state: CubeState, sl: EdgeSlot5, which: 'a' | 'b' | 'mid'): [StickerColor, StickerColor] {
  if (which === 'a') return [state[sl.f1][sl.w1a], state[sl.f2][sl.w2a]];
  if (which === 'b') return [state[sl.f1][sl.w1b], state[sl.f2][sl.w2b]];
  return [state[sl.f1][sl.m1], state[sl.f2][sl.m2]];
}

function samePair(a: [StickerColor, StickerColor], b: [StickerColor, StickerColor]): boolean {
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

export function solve5x5Edges(start: CubeState): { state: CubeState; steps: RawMoveStep[] } {
  let cur = start;
  const steps: RawMoveStep[] = [];

  const push = (moves: string[], stage = 'Stage 2: Pair 5×5 Tredges', stageBn = 'ধাপ ২: ৫×৫ এজ পেয়ারিং') => {
    for (const notation of moves) {
      cur = applyMove(cur, notation, 5);
      steps.push({ notation, stage, stageBn });
    }
  };

  const OUTER_MOVES = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
  const SAFE_FL_MOVES = ['U', "U'", 'U2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'B', "B'", 'B2'];

  const frSlot = EDGE_SLOTS_5_EXACT[0];
  const flSlot = EDGE_SLOTS_5_EXACT[1];
  const ufSlot = EDGE_SLOTS_5_EXACT[4];

  const FLIP_FR = ['R', 'U', "R'", 'F', "R'", "F'", 'R'];
  const FLIP_FL = ["L'", "U'", 'L', "F'", 'L', 'F', "L'"];
  const EDGE_PARITY_UF = ['Rw2', 'B2', 'U2', 'Lw', 'U2', "Rw'", 'U2', 'Rw', 'U2', 'F2', 'Rw', 'F2', "Lw'", 'B2', 'Rw2'];

  const outerBfs = (
    initial: CubeState,
    allowedMoves: string[],
    predicate: (s: CubeState) => boolean,
    maxStates = 1500
  ): string[] | null => {
    if (predicate(initial)) return [];
    const visited = new Set<string>();
    const keyOf = (s: CubeState) => s.U.join('') + s.F.join('') + s.R.join('') + s.L.join('') + s.D.join('') + s.B.join('');
    visited.add(keyOf(initial));
    const queue: { state: CubeState; path: string[]; lastFace: string }[] = [
      { state: initial, path: [], lastFace: '' },
    ];
    let head = 0;
    while (head < queue.length && visited.size < maxStates) {
      const node = queue[head++];
      for (const m of allowedMoves) {
        if (m[0] === node.lastFace) continue;
        const ns = applyMove(node.state, m, 5);
        const k = keyOf(ns);
        if (visited.has(k)) continue;
        visited.add(k);
        const path = [...node.path, m];
        if (predicate(ns)) return path;
        queue.push({ state: ns, path, lastFace: m[0] });
      }
    }
    return null;
  };

  for (let guard = 0; guard < 40; guard++) {
    const matchedTotal = countMatchedWings5(cur);
    if (matchedTotal === 24) break;

    const unpaired = EDGE_SLOTS_5_EXACT.filter((sl) => !isSlotPaired5(cur, sl));

    // Special case: 1 slot unpaired (its own two wings are swapped -> 5x5 Edge Parity!)
    if (unpaired.length === 1) {
      const path = outerBfs(cur, OUTER_MOVES, (s) => !isSlotPaired5(s, ufSlot));
      if (path) push(path);
      push(EDGE_PARITY_UF, 'Stage 2: 5×5 Edge Flip Parity', 'ধাপ ২: ৫×৫ এজ ফ্লিপ প্যারিটি সমাধান');
      break;
    }

    // Check if an unpaired slot exists whose needed wing is NOT inside the same slot
    const hasExternalUnpaired = (sl: EdgeSlot5) => {
      const mid = wingColors5(cur, sl, 'mid');
      const wa = wingColors5(cur, sl, 'a');
      const wb = wingColors5(cur, sl, 'b');
      return !samePair(wa, mid) || !samePair(wb, mid);
    };

    const targetSlot = unpaired.find(hasExternalUnpaired);
    if (!targetSlot) {
      // Every remaining unpaired slot just has its own 2 wings swapped! Fix one at UF with parity alg.
      const path = outerBfs(cur, OUTER_MOVES, (s) => !isSlotPaired5(s, ufSlot));
      if (path) push(path);
      push(EDGE_PARITY_UF, 'Stage 2: 5×5 Edge Flip Parity', 'ধাপ ২: ৫×৫ এজ ফ্লিপ প্যারিটি সমাধান');
      continue;
    }

    // Bring targetSlot to FR if FR is already paired (or only self-swapped)
    if (isSlotPaired5(cur, frSlot) || !hasExternalUnpaired(frSlot)) {
      const path = outerBfs(cur, OUTER_MOVES, (s) => {
        if (isSlotPaired5(s, frSlot)) return false;
        const mid = wingColors5(s, frSlot, 'mid');
        const wa = wingColors5(s, frSlot, 'a');
        const wb = wingColors5(s, frSlot, 'b');
        return !samePair(wa, mid) || !samePair(wb, mid);
      });
      if (path) push(path);
    }

    const frMid = wingColors5(cur, frSlot, 'mid');
    // Find which wing color pair we still need in FR (either wing 'a' or wing 'b' doesn't match frMid)
    // Route an edge containing a wing matching frMid (that is currently NOT matched to its own middle!) to FL
    const partnerInFL = (s: CubeState) => {
      const flMid = wingColors5(s, flSlot, 'mid');
      const flA = wingColors5(s, flSlot, 'a');
      const flB = wingColors5(s, flSlot, 'b');
      return (
        (samePair(flA, frMid) && !samePair(flA, flMid)) ||
        (samePair(flB, frMid) && !samePair(flB, flMid))
      );
    };

    if (!partnerInFL(cur)) {
      const path = outerBfs(cur, SAFE_FL_MOVES, partnerInFL, 1800);
      if (path) {
        push(path);
      } else {
        push(['R', 'U', "R'"]);
        continue;
      }
    }

    let didPair = false;
    const uSwapMacros = [
      ['R', 'U', "R'"],
      ['R', "U'", "R'"],
      ['R', 'U2', "R'"],
    ];
    const dSwapMacros = [
      ["R'", 'D', 'R'],
      ["R'", "D'", 'R'],
      ["R'", 'D2', 'R'],
    ];

    const tryPairAfterSetup = (baseState: CubeState, prefixMoves: string[]): boolean => {
      const baseMatched = countMatchedWings5(baseState);
      for (const sliceMove of ["2U'", '2U', '2D', "2D'"] as const) {
        const invSlice = sliceMove.endsWith("'") ? sliceMove.slice(0, -1) : `${sliceMove}'`;

        // 1. Try slice + flip FR + invSlice (handles last 2 edges cleanly!)
        const afterFlip = applyMoves(baseState, [sliceMove, ...FLIP_FR, invSlice], 5);
        if (countMatchedWings5(afterFlip) > baseMatched) {
          push([...prefixMoves, sliceMove, ...FLIP_FR, invSlice]);
          return true;
        }

        const sliced = applyMove(baseState, sliceMove, 5);
        const slicedFrMatched =
          (sliced[frSlot.f1][frSlot.w1a] === sliced[frSlot.f1][frSlot.m1] &&
            sliced[frSlot.f2][frSlot.w2a] === sliced[frSlot.f2][frSlot.m2] ? 1 : 0) +
          (sliced[frSlot.f1][frSlot.w1b] === sliced[frSlot.f1][frSlot.m1] &&
            sliced[frSlot.f2][frSlot.w2b] === sliced[frSlot.f2][frSlot.m2] ? 1 : 0);
        const curFrMatched =
          (baseState[frSlot.f1][frSlot.w1a] === baseState[frSlot.f1][frSlot.m1] &&
            baseState[frSlot.f2][frSlot.w2a] === baseState[frSlot.f2][frSlot.m2] ? 1 : 0) +
          (baseState[frSlot.f1][frSlot.w1b] === baseState[frSlot.f1][frSlot.m1] &&
            baseState[frSlot.f2][frSlot.w2b] === baseState[frSlot.f2][frSlot.m2] ? 1 : 0);

        if (slicedFrMatched <= curFrMatched) continue;

        // 2. Try swapping an unpaired edge from U layer into FR
        for (let u = 0; u < 4; u++) {
          const uMoves = Array<string>(u).fill('U');
          const uState = applyMoves(sliced, uMoves, 5);
          for (const sm of uSwapMacros) {
            const cand = applyMoves(uState, [...sm, invSlice], 5);
            if (countMatchedWings5(cand) > baseMatched) {
              push([...prefixMoves, sliceMove, ...uMoves, ...sm, invSlice]);
              return true;
            }
          }
        }

        // 3. Try swapping an unpaired edge from D layer into FR
        for (let d = 0; d < 4; d++) {
          const dMoves = Array<string>(d).fill('D');
          const dState = applyMoves(sliced, dMoves, 5);
          for (const sm of dSwapMacros) {
            const cand = applyMoves(dState, [...sm, invSlice], 5);
            if (countMatchedWings5(cand) > baseMatched) {
              push([...prefixMoves, sliceMove, ...dMoves, ...sm, invSlice]);
              return true;
            }
          }
        }
      }
      return false;
    };

    didPair = tryPairAfterSetup(cur, []);

    if (!didPair) {
      // Flip FL in place (moves wing between top/bottom & reverses orientation) and retry!
      const flippedFL = applyMoves(cur, FLIP_FL, 5);
      didPair = tryPairAfterSetup(flippedFL, FLIP_FL);
    }

    if (!didPair) {
      const anyBackUnpaired =
        !isSlotPaired5(cur, EDGE_SLOTS_5_EXACT[2]) || !isSlotPaired5(cur, EDGE_SLOTS_5_EXACT[3]);
      if (unpaired.length === 2) {
        // Flip wing parity on one unpaired edge at UF so the remaining 2-wing swap becomes solvable via 3-cycle!
        const path = outerBfs(cur, OUTER_MOVES, (s) => !isSlotPaired5(s, ufSlot));
        if (path) push(path);
        push(EDGE_PARITY_UF, 'Stage 2: 5×5 Edge Flip Parity', 'ধাপ ২: ৫×৫ এজ ফ্লিপ প্যারিটি সমাধান');
      } else if (anyBackUnpaired) {
        push(!isSlotPaired5(cur, EDGE_SLOTS_5_EXACT[3]) ? ["R'", 'U', 'R'] : ['L', 'U', "L'"]);
      } else {
        push(FLIP_FR);
      }
    }
  }

  return { state: cur, steps };
}

function extractReduced3x3From5x5(state: CubeState): CubeState {
  // Corners: 0, 4, 20, 24; Middle edges: 2, 10, 14, 22; Center: 12
  const extractFace = (arr: StickerColor[]): StickerColor[] => [
    arr[0],
    arr[2],
    arr[4],
    arr[10],
    arr[12],
    arr[14],
    arr[20],
    arr[22],
    arr[24],
  ];

  return {
    U: extractFace(state.U),
    R: extractFace(state.R),
    F: extractFace(state.F),
    D: extractFace(state.D),
    L: extractFace(state.L),
    B: extractFace(state.B),
  };
}

export function solve5x5(
  state: CubeState,
  mode: SolverMode,
  priority: SolutionPriority
): {
  steps: RawMoveStep[];
  algorithmName: string;
  algorithmNameBn: string;
  isOptimalGuaranteed: boolean;
} {
  if (isCubeSolved(state, 5)) {
    return {
      steps: [],
      algorithmName: 'Already Solved',
      algorithmNameBn: 'ইতোমধ্যেই সমাধান করা আছে',
      isOptimalGuaranteed: true,
    };
  }

  // Stage 1: Centers (X-centers + T-centers)
  const cRes = solve5x5Centers(state);
  let cur = cRes.state;
  const allSteps: RawMoveStep[] = [...cRes.steps];

  // Stage 2: Tredge Pairing
  const eRes = solve5x5Edges(cur);
  cur = eRes.state;
  allSteps.push(...eRes.steps);

  const matchedNow = countMatchedWings5(cur);
  if (matchedNow < 24) {
    throw new Error(`5x5 edge pairing incomplete (${matchedNow}/24 matched)`);
  }

  // Stage 3: Solve as 3x3
  const s3 = extractReduced3x3From5x5(cur);
  const stage3Res = solve3x3(s3, mode === 'beginner' ? 'beginner' : 'advanced', priority);
  for (const st of stage3Res.steps) {
    cur = applyMove(cur, st.notation, 5);
    allSteps.push({
      notation: st.notation,
      stage: `Stage 3 (3×3): ${st.stage}`,
      stageBn: `ধাপ ৩ (৩×৩): ${st.stageBn}`,
    });
  }

  return {
    steps: simplifyRawSteps(allSteps),
    algorithmName:
      mode === 'beginner'
        ? '5×5 Reduction + Beginner 3×3'
        : '5×5 Reduction (X/T-Centers → Tredges → Kociemba 3×3)',
    algorithmNameBn:
      mode === 'beginner'
        ? '৫×৫ রিডাকশন + বিগিনার ৩×৩'
        : '৫×৫ রিডাকশন (এক্স/টি-সেন্টার → এজ পেয়ারিং → কোসিয়েম্বা ৩×৩)',
    isOptimalGuaranteed: false,
  };
}
