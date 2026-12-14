import { CubeState, FaceName, SolutionPriority, SolverMode, StickerColor } from '../../types/cube';
import { applyMove, applyMoves, FACES, isCubeSolved } from '../cubeState';
import { solve3x3 } from './solver3x3';
import { RawMoveStep, simplifyRawSteps } from './solverTypes';

// 4x4 Center indices on each face: [5, 6, 9, 10]
const CENTER_IDXS = [5, 6, 9, 10] as const;

const TARGET_CENTER: Record<FaceName, StickerColor> = {
  D: 'Y',
  U: 'W',
  F: 'G',
  R: 'R',
  B: 'B',
  L: 'O',
};

/**
 * Lightweight 24-sticker center-only representation to find short sequences
 * in microseconds without allocating full 96-sticker CubeState objects.
 */
type CenterVec = StickerColor[]; // length 24: 4 per face in FACES order [U, R, F, D, L, B]

const centerPermCache = new Map<string, Uint8Array>();

function getCenterPerm(move: string): Uint8Array {
  const cached = centerPermCache.get(move);
  if (cached) return cached;

  // Build permutation by applying move to a uniquely tagged solved 4x4 CubeState
  const base: CubeState = {
    U: Array<StickerColor>(16).fill('W'),
    R: Array<StickerColor>(16).fill('R'),
    F: Array<StickerColor>(16).fill('G'),
    D: Array<StickerColor>(16).fill('Y'),
    L: Array<StickerColor>(16).fill('O'),
    B: Array<StickerColor>(16).fill('B'),
  };
  // Tag each of the 24 center slots with unique string id via custom array
  const perm = new Uint8Array(24);
  const tagged: Record<FaceName, number[]> = {
    U: new Array(16).fill(-1),
    R: new Array(16).fill(-1),
    F: new Array(16).fill(-1),
    D: new Array(16).fill(-1),
    L: new Array(16).fill(-1),
    B: new Array(16).fill(-1),
  };
  let id = 0;
  for (const f of FACES) {
    for (const idx of CENTER_IDXS) {
      tagged[f][idx] = id++;
    }
  }
  void base;

  // Use applyMove via encoding numbers 0..23 as temporary StickerColor strings
  const s = {
    U: tagged.U.map(String),
    R: tagged.R.map(String),
    F: tagged.F.map(String),
    D: tagged.D.map(String),
    L: tagged.L.map(String),
    B: tagged.B.map(String),
  } as unknown as CubeState;

  const after = applyMove(s, move, 4);
  let outIdx = 0;
  for (const f of FACES) {
    for (const idx of CENTER_IDXS) {
      perm[outIdx++] = parseInt(after[f][idx] as unknown as string, 10);
    }
  }
  centerPermCache.set(move, perm);
  return perm;
}

function applyCenterMoves(vec: CenterVec, moves: string[]): CenterVec {
  let cur = vec;
  for (const m of moves) {
    const p = getCenterPerm(m);
    const next = new Array<StickerColor>(24);
    for (let i = 0; i < 24; i++) next[i] = cur[p[i]];
    cur = next;
  }
  return cur;
}

function extractCenterVec(state: CubeState): CenterVec {
  const vec: StickerColor[] = [];
  for (const f of FACES) {
    for (const idx of CENTER_IDXS) vec.push(state[f][idx]);
  }
  return vec;
}

const FACE_OFFSET: Record<FaceName, number> = {
  U: 0,
  R: 4,
  F: 8,
  D: 12,
  L: 16,
  B: 20,
};

function vecMatchesFace(vec: CenterVec, face: FaceName, color: StickerColor): number {
  const off = FACE_OFFSET[face];
  let c = 0;
  for (let i = 0; i < 4; i++) if (vec[off + i] === color) c++;
  return c;
}

/**
 * Solves all 6 centers on a 4x4 cube (D -> U -> F -> R -> B -> L) in < 5ms.
 */
export function solve4x4Centers(start: CubeState): { state: CubeState; steps: RawMoveStep[] } {
  let cur = start;
  let vec = extractCenterVec(start);
  const steps: RawMoveStep[] = [];

  const push = (moves: string[]) => {
    if (moves.length === 0) return;
    cur = applyMoves(cur, moves, 4);
    vec = applyCenterMoves(vec, moves);
    for (const notation of moves) {
      steps.push({
        notation,
        stage: 'Stage 1: Solve 4×4 Centers',
        stageBn: 'ধাপ ১: ৪×৪ সেন্টার মেলানো',
      });
    }
  };

  // Prebuild pure 3-cycle / 2-face commutators
  const buildUCommutators = (): string[][] => {
    const res: string[][] = [];
    // 1. Slice-U-Slice' (only valid when they preserve D? Wait: checked by lockedOk!)
    // 2. 8-move 1-sticker Niklas commutators between U and {F, R, B, L}
    const pairs: [string, string][] = [
      ['2R', "2L'"],
      ["2R'", '2L'],
      ['2R', '2L'],
      ["2R'", "2L'"],
      ['2F', "2B'"],
      ["2F'", '2B'],
      ['2F', '2B'],
      ["2F'", "2B'"],
    ];
    for (const [a, b] of pairs) {
      const ai = a.endsWith("'") ? a.slice(0, -1) : `${a}'`;
      const bi = b.endsWith("'") ? b.slice(0, -1) : `${b}'`;
      for (const u of ['U', "U'", 'U2']) {
        const ui = u === 'U2' ? 'U2' : u === 'U' ? "U'" : 'U';
        res.push([a, u, b, ui, ai, u, bi, ui]);
      }
    }
    return res;
  };

  const buildAdjSideCommutators = (tFace: FaceName, sFace: FaceName): string[][] => {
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
          // [sl st sl', tt] -> touches ONLY sFace and tFace!
          res.push([sl, st, sli, tt, sl, sti, sli, tti]);
        }
      }
    }
    return res;
  };

  // 1. Solve D center (Yellow):
  // First fast greedy BFS for first 2-3 stickers, then exact 1-sticker D-commutators!
  const dSingleMoves = ['U', "U'", 'U2', 'D', "D'", 'D2', 'F', "F'", 'F2', 'R', "R'", 'R2', 'B', "B'", 'B2', 'L', "L'", 'L2', '2R', "2R'", '2R2', '2L', "2L'", '2L2', '2F', "2F'", '2F2', '2B', "2B'", '2B2'];
  while (vecMatchesFace(vec, 'D', 'Y') < 3) {
    const startCount = vecMatchesFace(vec, 'D', 'Y');
    const visited = new Set<string>([vec.join('')]);
    const queue: { v: CenterVec; path: string[] }[] = [{ v: vec, path: [] }];
    let head = 0;
    let found: string[] | null = null;
    while (head < queue.length && visited.size < 2500) {
      const node = queue[head++];
      for (const m of dSingleMoves) {
        const nv = applyCenterMoves(node.v, [m]);
        const k = nv.join('');
        if (visited.has(k)) continue;
        visited.add(k);
        const path = [...node.path, m];
        if (vecMatchesFace(nv, 'D', 'Y') > startCount) {
          found = path;
          break;
        }
        queue.push({ v: nv, path });
      }
      if (found) break;
    }
    if (!found) break;
    push(found);
  }

  // Build D-face 1-sticker commutators (same structure as U-commutators with D turns)
  const buildDCommutators = (): string[][] => {
    const res: string[][] = [];
    const pairs: [string, string][] = [
      ['2R', "2L'"],
      ["2R'", '2L'],
      ['2R', '2L'],
      ["2R'", "2L'"],
      ['2F', "2B'"],
      ["2F'", '2B'],
      ['2F', '2B'],
      ["2F'", "2B'"],
    ];
    for (const [a, b] of pairs) {
      const ai = a.endsWith("'") ? a.slice(0, -1) : `${a}'`;
      const bi = b.endsWith("'") ? b.slice(0, -1) : `${b}'`;
      for (const d of ['D', "D'", 'D2']) {
        const di = d === 'D2' ? 'D2' : d === 'D' ? "D'" : 'D';
        res.push([a, d, b, di, ai, d, bi, di]);
      }
    }
    return res;
  };
  const dComms = buildDCommutators();
  const faceTurns4 = (f: FaceName): string[][] => [[], [f], [`${f}'`], [`${f}2`]];

  while (vecMatchesFace(vec, 'D', 'Y') < 4) {
    const curY = vecMatchesFace(vec, 'D', 'Y');
    let bestMoves: string[] | null = null;

    // If remaining Y is on U, bring it to F first via 2R2/2F2? Actually 2R U2 2R' or 2R2 puts U on D? No, 2R F 2R' brings U to F? Wait: 2R moves U -> B -> D -> F! So 2R' moves U -> F without touching D? No, 2R' moves D too.
    // Instead, [2R, F 2L F'] or simply if Y is on U, rotate U to [6,10] and do 2R' F 2R (disturbs D temporarily? No, use U->F commutator: [2R', F' 2L F] or [2R, U' 2L' U]!)
    const sideFaces: FaceName[] = ['F', 'R', 'B', 'L'];
    for (const dSet of faceTurns4('D')) {
      for (const sf of sideFaces) {
        if (vecMatchesFace(vec, sf, 'Y') === 0) continue;
        for (const sSet of faceTurns4(sf)) {
          for (const comm of dComms) {
            const seq = [...dSet, ...sSet, ...comm];
            const nv = applyCenterMoves(vec, seq);
            if (vecMatchesFace(nv, 'D', 'Y') > curY) {
              bestMoves = seq;
              break;
            }
          }
          if (bestMoves) break;
        }
        if (bestMoves) break;
      }
      if (bestMoves) break;
    }

    if (!bestMoves && vecMatchesFace(vec, 'U', 'Y') > 0) {
      // Move a Y from U to F using a U-commutator (preserving D!)
      for (const uSet of faceTurns4('U')) {
        for (const comm of buildUCommutators()) {
          const seq = [...uSet, ...comm];
          const nv = applyCenterMoves(vec, seq);
          if (vecMatchesFace(nv, 'D', 'Y') === curY && vecMatchesFace(nv, 'U', 'Y') < vecMatchesFace(vec, 'U', 'Y')) {
            bestMoves = seq;
            break;
          }
        }
        if (bestMoves) break;
      }
    }

    if (!bestMoves) break;
    push(bestMoves);
  }

  // 2. Solve U center (White) keeping D locked:
  // Any W on F/R/B/L can be moved to U in <= 1 U-setup + 1 source-face setup + 1 commutator!
  const uComms = buildUCommutators();

  while (vecMatchesFace(vec, 'U', 'W') < 4) {
    const curW = vecMatchesFace(vec, 'U', 'W');
    let bestMoves: string[] | null = null;

    // Try direct U-setup + side-setup + commutator
    const sideFaces: FaceName[] = ['F', 'R', 'B', 'L'];
    for (const uSet of faceTurns4('U')) {
      for (const sf of sideFaces) {
        if (vecMatchesFace(vec, sf, 'W') === 0) continue;
        for (const sSet of faceTurns4(sf)) {
          for (const comm of uComms) {
            const seq = [...uSet, ...sSet, ...comm];
            const nv = applyCenterMoves(vec, seq);
            if (vecMatchesFace(nv, 'D', 'Y') === 4 && vecMatchesFace(nv, 'U', 'W') > curW) {
              bestMoves = seq;
              break;
            }
          }
          if (bestMoves) break;
        }
        if (bestMoves) break;
      }
      if (bestMoves) break;
    }

    if (!bestMoves) {
      // Fallback: 2-step BFS over U-commutators + face rotations
      const sideSet = new Set<string>();
      for (const sf of sideFaces) {
        for (const sSet of faceTurns4(sf)) {
          const v1 = applyCenterMoves(vec, sSet);
          for (const uSet of faceTurns4('U')) {
            const v2 = applyCenterMoves(v1, uSet);
            for (const comm of uComms) {
              const nv = applyCenterMoves(v2, comm);
              if (vecMatchesFace(nv, 'D', 'Y') === 4 && vecMatchesFace(nv, 'U', 'W') > curW) {
                bestMoves = [...sSet, ...uSet, ...comm];
                break;
              }
            }
            if (bestMoves) break;
          }
          if (bestMoves) break;
        }
        if (bestMoves) break;
      }
      void sideSet;
    }

    if (!bestMoves) break;
    push(bestMoves);
  }

  // 3. Solve side faces F -> R -> B -> L
  // Helper: move 1 sticker of color `col` from `sFace` (later unlocked) into `tFace` (preserving `locked`)
  const transferSideSticker = (
    tFace: FaceName,
    sFace: FaceName,
    targetColor: StickerColor,
    locked: FaceName[]
  ): boolean => {
    const curCount = vecMatchesFace(vec, tFace, targetColor);
    const comms = buildAdjSideCommutators(tFace, sFace);
    for (const tSet of faceTurns4(tFace)) {
      for (const sSet of faceTurns4(sFace)) {
        for (const comm of comms) {
          const seq = [...tSet, ...sSet, ...comm];
          const nv = applyCenterMoves(vec, seq);
          const lockedOk = locked.every((lf) => vecMatchesFace(nv, lf, TARGET_CENTER[lf]) === 4);
          if (lockedOk && vecMatchesFace(nv, tFace, targetColor) > curCount) {
            push(seq);
            return true;
          }
        }
      }
    }
    return false;
  };

  // Helper: move any sticker of color `col` from `oppFace` to `midFace` (neither locked!)
  const bridgeOppositeToAdjacent = (
    oppFace: FaceName,
    midFace: FaceName,
    col: StickerColor,
    locked: FaceName[],
    preserveFace: FaceName
  ): boolean => {
    const beforeMid = vecMatchesFace(vec, midFace, col);
    const beforePreserve = vecMatchesFace(vec, preserveFace, col);
    const comms = buildAdjSideCommutators(midFace, oppFace);
    for (const mSet of faceTurns4(midFace)) {
      for (const oSet of faceTurns4(oppFace)) {
        for (const comm of comms) {
          const seq = [...mSet, ...oSet, ...comm];
          const nv = applyCenterMoves(vec, seq);
          const lockedOk = locked.every((lf) => vecMatchesFace(nv, lf, TARGET_CENTER[lf]) === 4);
          if (
            lockedOk &&
            vecMatchesFace(nv, preserveFace, col) >= beforePreserve &&
            vecMatchesFace(nv, midFace, col) > beforeMid
          ) {
            push(seq);
            return true;
          }
        }
      }
    }
    return false;
  };

  // Solve F (Green): adjacent sources R, L; opposite source B (bridge B -> R)
  const lockedF: FaceName[] = ['D', 'U'];
  while (vecMatchesFace(vec, 'F', 'G') < 4) {
    if (vecMatchesFace(vec, 'R', 'G') > 0 && transferSideSticker('F', 'R', 'G', lockedF)) continue;
    if (vecMatchesFace(vec, 'L', 'G') > 0 && transferSideSticker('F', 'L', 'G', lockedF)) continue;
    if (vecMatchesFace(vec, 'B', 'G') > 0 && bridgeOppositeToAdjacent('B', 'R', 'G', lockedF, 'F')) continue;
    break;
  }

  // Solve R (Red): adjacent source B; opposite source L (bridge L -> B)
  const lockedR: FaceName[] = ['D', 'U', 'F'];
  while (vecMatchesFace(vec, 'R', 'R') < 4) {
    if (vecMatchesFace(vec, 'B', 'R') > 0 && transferSideSticker('R', 'B', 'R', lockedR)) continue;
    if (vecMatchesFace(vec, 'L', 'R') > 0 && bridgeOppositeToAdjacent('L', 'B', 'R', lockedR, 'R')) continue;
    break;
  }

  // Solve B (Blue): only remaining source is L (adjacent!)
  const lockedB: FaceName[] = ['D', 'U', 'F', 'R'];
  while (vecMatchesFace(vec, 'B', 'B') < 4) {
    if (vecMatchesFace(vec, 'L', 'B') > 0 && transferSideSticker('B', 'L', 'B', lockedB)) continue;
    break;
  }

  return { state: cur, steps };
}

// ---------- Stage 2: 4x4 Edge Pairing ----------

interface EdgeSlot4 {
  name: string;
  f1: FaceName;
  w1a: number;
  w1b: number;
  f2: FaceName;
  w2a: number;
  w2b: number;
}

const EDGE_SLOTS_4: EdgeSlot4[] = [
  { name: 'FR', f1: 'F', w1a: 7, w1b: 11, f2: 'R', w2a: 4, w2b: 8 },
  { name: 'FL', f1: 'F', w1a: 4, w1b: 8, f2: 'L', w2a: 7, w2b: 11 },
  { name: 'BL', f1: 'B', w1a: 7, w1b: 11, f2: 'L', w2a: 4, w2b: 8 },
  { name: 'BR', f1: 'B', w1a: 4, w1b: 8, f2: 'R', w2a: 7, w2b: 11 },
  { name: 'UF', f1: 'U', w1a: 13, w1b: 14, f2: 'F', w2a: 1, w2b: 2 },
  { name: 'UR', f1: 'U', w1a: 11, w1b: 7, f2: 'R', w2a: 1, w2b: 2 },
  { name: 'UB', f1: 'U', w1a: 2, w1b: 1, f2: 'B', w2a: 1, w2b: 2 },
  { name: 'UL', f1: 'U', w1a: 4, w1b: 8, f2: 'L', w2a: 1, w2b: 2 },
  { name: 'DF', f1: 'D', w1a: 1, w1b: 2, f2: 'F', w2a: 13, w2b: 14 },
  { name: 'DR', f1: 'D', w1a: 7, w1b: 11, f2: 'R', w2a: 13, w2b: 14 },
  { name: 'DB', f1: 'D', w1a: 14, w1b: 13, f2: 'B', w2a: 13, w2b: 14 },
  { name: 'DL', f1: 'D', w1a: 8, w1b: 4, f2: 'L', w2a: 13, w2b: 14 },
];

function isSlotPaired4(state: CubeState, slot: EdgeSlot4): boolean {
  return (
    state[slot.f1][slot.w1a] === state[slot.f1][slot.w1b] &&
    state[slot.f2][slot.w2a] === state[slot.f2][slot.w2b]
  );
}

function getUnpairedSlots4(state: CubeState): EdgeSlot4[] {
  return EDGE_SLOTS_4.filter((sl) => !isSlotPaired4(state, sl));
}

function wingColorsAt(state: CubeState, slot: EdgeSlot4, wingIdx: 0 | 1): [StickerColor, StickerColor] {
  if (wingIdx === 0) {
    return [state[slot.f1][slot.w1a], state[slot.f2][slot.w2a]];
  }
  return [state[slot.f1][slot.w1b], state[slot.f2][slot.w2b]];
}

function samePair(a: [StickerColor, StickerColor], b: [StickerColor, StickerColor]): boolean {
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

export function solve4x4Edges(start: CubeState): { state: CubeState; steps: RawMoveStep[] } {
  let cur = start;
  const steps: RawMoveStep[] = [];

  const push = (moves: string[], stage = 'Stage 2: Pair 4×4 Edges', stageBn = 'ধাপ ২: ৪×৪ এজ পেয়ারিং') => {
    for (const notation of moves) {
      cur = applyMove(cur, notation, 4);
      steps.push({ notation, stage, stageBn });
    }
  };

  const OUTER_MOVES = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
  const SAFE_FL_MOVES = ['U', "U'", 'U2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'B', "B'", 'B2'];

  const frSlot = EDGE_SLOTS_4[0];
  const flSlot = EDGE_SLOTS_4[1];
  const ufSlot = EDGE_SLOTS_4[4];

  const FLIP_FR = ['R', 'U', "R'", 'F', "R'", "F'", 'R'];
  const FLIP_FL = ["L'", "U'", 'L', "F'", 'L', 'F', "L'"];
  const OLL_PARITY_UF = ['Rw2', 'B2', 'U2', 'Lw', 'U2', "Rw'", 'U2', 'Rw', 'U2', 'F2', 'Rw', 'F2', "Lw'", 'B2', 'Rw2'];

  const outerBfs = (
    initial: CubeState,
    allowedMoves: string[],
    predicate: (s: CubeState) => boolean,
    maxStates = 1200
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
        const ns = applyMove(node.state, m, 4);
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

  for (let guard = 0; guard < 30; guard++) {
    const unpaired = getUnpairedSlots4(cur);
    if (unpaired.length === 0) break;

    if (unpaired.length === 1) {
      const path = outerBfs(cur, OUTER_MOVES, (s) => !isSlotPaired4(s, ufSlot));
      if (path) push(path);
      push(OLL_PARITY_UF, 'Stage 2: Fix Single Swapped Edge', 'ধাপ ২: একক এজ পেয়ারিং প্যারিটি সমাধান');
      break;
    }

    const splitUnpaired = unpaired.find((sl) => {
      const w0 = wingColorsAt(cur, sl, 0);
      const w1 = wingColorsAt(cur, sl, 1);
      return !samePair(w0, w1);
    });

    if (!splitUnpaired) {
      const path = outerBfs(cur, OUTER_MOVES, (s) => !isSlotPaired4(s, ufSlot));
      if (path) push(path);
      push(OLL_PARITY_UF, 'Stage 2: Fix Swapped Edge Pair', 'ধাপ ২: উল্টানো এজ জোড়া ঠিক করা');
      continue;
    }

    if (isSlotPaired4(cur, frSlot) || samePair(wingColorsAt(cur, frSlot, 0), wingColorsAt(cur, frSlot, 1))) {
      const path = outerBfs(
        cur,
        OUTER_MOVES,
        (s) => !isSlotPaired4(s, frSlot) && !samePair(wingColorsAt(s, frSlot, 0), wingColorsAt(s, frSlot, 1))
      );
      if (path) push(path);
    }

    const targetColors = wingColorsAt(cur, frSlot, 1);

    const partnerInFL = (s: CubeState) =>
      samePair(wingColorsAt(s, flSlot, 0), targetColors) ||
      samePair(wingColorsAt(s, flSlot, 1), targetColors);

    if (!partnerInFL(cur)) {
      const path = outerBfs(cur, SAFE_FL_MOVES, partnerInFL, 1500);
      if (path) {
        push(path);
      } else {
        push(['R', 'U', "R'"]);
        continue;
      }
    }

    let didPair = false;
    const beforePairedCount = 12 - unpaired.length;

    for (const sliceMove of ["2U'", '2U', '2D', "2D'"] as const) {
      const invSlice = sliceMove.endsWith("'") ? sliceMove.slice(0, -1) : `${sliceMove}'`;

      // Try slice + flip FR + invSlice (handles last 2 edges: pairs BOTH FR and FL!)
      const afterFlipAndRestore = applyMoves(cur, [sliceMove, ...FLIP_FR, invSlice], 4);
      if (12 - getUnpairedSlots4(afterFlipAndRestore).length > beforePairedCount) {
        push([sliceMove, ...FLIP_FR, invSlice]);
        didPair = true;
        break;
      }

      const sliced = applyMove(cur, sliceMove, 4);
      if (!isSlotPaired4(sliced, frSlot)) continue;

      // Otherwise swap an unpaired edge from U into FR
      const swapMacros = [
        ['R', 'U', "R'"],
        ['R', "U'", "R'"],
        ['R', 'U2', "R'"],
        ["R'", 'U', 'R'],
        ["R'", "U'", 'R'],
      ];
      for (let u = 0; u < 4 && !didPair; u++) {
        const uMoves = Array<string>(u).fill('U');
        const uState = applyMoves(sliced, uMoves, 4);
        for (const sm of swapMacros) {
          const candidate = applyMoves(uState, [...sm, invSlice], 4);
          if (12 - getUnpairedSlots4(candidate).length > beforePairedCount) {
            push([sliceMove, ...uMoves, ...sm, invSlice]);
            didPair = true;
            break;
          }
        }
      }
      if (didPair) break;
    }

    if (!didPair) {
      // If partnerInFL is flipped the wrong way (e.g. for last 2 edges), flip FL or rotate FL/U
      const tryFlipFL = applyMoves(cur, FLIP_FL, 4);
      let fixedAfterFlip = false;
      for (const sliceMove of ["2U'", '2U', '2D', "2D'"] as const) {
        const invSlice = sliceMove.endsWith("'") ? sliceMove.slice(0, -1) : `${sliceMove}'`;
        const cand = applyMoves(tryFlipFL, [sliceMove, ...FLIP_FR, invSlice], 4);
        if (12 - getUnpairedSlots4(cand).length > beforePairedCount) {
          push([...FLIP_FL, sliceMove, ...FLIP_FR, invSlice]);
          fixedAfterFlip = true;
          break;
        }
      }
      if (!fixedAfterFlip) {
        push(FLIP_FL);
      }
    }
  }

  return { state: cur, steps };
}

// ---------- Stage 3: Extract Reduced 3x3 State & Fix 4x4 Parity ----------

function extractReduced3x3(state: CubeState): CubeState {
  const extractFace = (arr: StickerColor[]): StickerColor[] => [
    arr[0],
    arr[1],
    arr[3],
    arr[4],
    arr[5],
    arr[7],
    arr[12],
    arr[13],
    arr[15],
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

function get4x4ParityIssues(s3: CubeState): { ollParity: boolean; pllParity: boolean } {
  const upColor = s3.U[4];
  const downColor = s3.D[4];
  const frontColor = s3.F[4];
  const backColor = s3.B[4];

  const edgeSpecs: [FaceName, number, FaceName, number][] = [
    ['U', 5, 'R', 1],
    ['U', 7, 'F', 1],
    ['U', 3, 'L', 1],
    ['U', 1, 'B', 1],
    ['D', 5, 'R', 7],
    ['D', 1, 'F', 7],
    ['D', 3, 'L', 7],
    ['D', 7, 'B', 7],
    ['F', 5, 'R', 3],
    ['F', 3, 'L', 5],
    ['B', 3, 'R', 5],
    ['B', 5, 'L', 3],
  ];

  let flipSum = 0;
  for (const [f1, i1, f2, i2] of edgeSpecs) {
    const e0 = s3[f1][i1];
    const e1 = s3[f2][i2];
    const hasUD = e0 === upColor || e0 === downColor || e1 === upColor || e1 === downColor;
    if (hasUD) {
      if (e1 === upColor || e1 === downColor) flipSum++;
    } else {
      if (e1 === frontColor || e1 === backColor) flipSum++;
    }
  }

  const ollParity = flipSum % 2 !== 0;

  const rColor = s3.R[4];
  const lColor = s3.L[4];

  const canonicalCorners: [StickerColor, StickerColor, StickerColor][] = [
    [upColor, rColor, frontColor],
    [upColor, backColor, rColor],
    [upColor, lColor, backColor],
    [upColor, frontColor, lColor],
    [downColor, frontColor, rColor],
    [downColor, rColor, backColor],
    [downColor, backColor, lColor],
    [downColor, lColor, frontColor],
  ];
  const cornerIdMap = new Map<string, number>();
  canonicalCorners.forEach((cols, idx) => {
    cornerIdMap.set([cols[0], cols[1], cols[2]].sort().join(''), idx);
  });

  const cornerFacelets: [FaceName, number, FaceName, number, FaceName, number][] = [
    ['U', 8, 'R', 0, 'F', 2],
    ['U', 2, 'B', 0, 'R', 2],
    ['U', 0, 'L', 0, 'B', 2],
    ['U', 6, 'F', 0, 'L', 2],
    ['D', 2, 'F', 8, 'R', 6],
    ['D', 8, 'R', 8, 'B', 6],
    ['D', 6, 'B', 8, 'L', 6],
    ['D', 0, 'L', 8, 'F', 6],
  ];

  const cornerPerm = cornerFacelets.map(
    ([f0, i0, f1, i1, f2, i2]) =>
      cornerIdMap.get([s3[f0][i0], s3[f1][i1], s3[f2][i2]].sort().join('')) ?? 0
  );

  const canonicalEdges: [StickerColor, StickerColor][] = [
    [upColor, rColor],
    [upColor, frontColor],
    [upColor, lColor],
    [upColor, backColor],
    [downColor, rColor],
    [downColor, frontColor],
    [downColor, lColor],
    [downColor, backColor],
    [frontColor, rColor],
    [frontColor, lColor],
    [backColor, rColor],
    [backColor, lColor],
  ];
  const edgeIdMap = new Map<string, number>();
  canonicalEdges.forEach(([a, b], idx) => {
    edgeIdMap.set([a, b].sort().join(''), idx);
  });
  const edgePerm = edgeSpecs.map(
    ([f1, i1, f2, i2]) => edgeIdMap.get([s3[f1][i1], s3[f2][i2]].sort().join('')) ?? 0
  );

  const permParity = (perm: number[]) => {
    const vis = new Array<boolean>(perm.length).fill(false);
    let swaps = 0;
    for (let i = 0; i < perm.length; i++) {
      if (vis[i]) continue;
      let len = 0;
      let x = i;
      while (!vis[x]) {
        vis[x] = true;
        x = perm[x];
        len++;
      }
      if (len > 1) swaps += len - 1;
    }
    return swaps % 2;
  };

  const pllParity = permParity(cornerPerm) !== permParity(edgePerm);

  return { ollParity, pllParity };
}

export function solve4x4(
  state: CubeState,
  mode: SolverMode,
  priority: SolutionPriority
): {
  steps: RawMoveStep[];
  algorithmName: string;
  algorithmNameBn: string;
  isOptimalGuaranteed: boolean;
} {
  if (isCubeSolved(state, 4)) {
    return {
      steps: [],
      algorithmName: 'Already Solved',
      algorithmNameBn: 'ইতোমধ্যেই সমাধান করা আছে',
      isOptimalGuaranteed: true,
    };
  }

  // Stage 1: Centers
  const cRes = solve4x4Centers(state);
  let cur = cRes.state;
  const allSteps: RawMoveStep[] = [...cRes.steps];

  // Stage 2: Edge Pairing
  const eRes = solve4x4Edges(cur);
  cur = eRes.state;
  allSteps.push(...eRes.steps);

  if (getUnpairedSlots4(cur).length > 0) {
    throw new Error(`4x4 edge pairing incomplete (${getUnpairedSlots4(cur).length} unpaired)`);
  }

  // Stage 3: Parity Detection & Fix
  const OLL_PARITY_UF = ['Rw2', 'B2', 'U2', 'Lw', 'U2', "Rw'", 'U2', 'Rw', 'U2', 'F2', 'Rw', 'F2', "Lw'", 'B2', 'Rw2'];
  const PLL_PARITY = ['2R2', 'U2', '2R2', 'Uw2', '2R2', '2U2'];

  let s3 = extractReduced3x3(cur);
  let { ollParity, pllParity } = get4x4ParityIssues(s3);

  if (ollParity) {
    for (const m of OLL_PARITY_UF) {
      cur = applyMove(cur, m, 4);
      allSteps.push({
        notation: m,
        stage: 'Stage 3: 4×4 OLL Parity Fix',
        stageBn: 'ধাপ ৩: ৪×৪ OLL প্যারিটি সমাধান',
      });
    }
    s3 = extractReduced3x3(cur);
    ({ pllParity } = get4x4ParityIssues(s3));
  }

  if (pllParity) {
    for (const m of PLL_PARITY) {
      cur = applyMove(cur, m, 4);
      allSteps.push({
        notation: m,
        stage: 'Stage 3: 4×4 PLL Parity Fix',
        stageBn: 'ধাপ ৩: ৪×৪ PLL প্যারিটি সমাধান',
      });
    }
    s3 = extractReduced3x3(cur);
  }

  // Stage 4: Solve as 3x3
  const stage3Res = solve3x3(s3, mode === 'beginner' ? 'beginner' : 'advanced', priority);
  for (const st of stage3Res.steps) {
    cur = applyMove(cur, st.notation, 4);
    allSteps.push({
      notation: st.notation,
      stage: `Stage 4 (3×3): ${st.stage}`,
      stageBn: `ধাপ ৪ (৩×৩): ${st.stageBn}`,
    });
  }

  return {
    steps: simplifyRawSteps(allSteps),
    algorithmName:
      mode === 'beginner'
        ? '4×4 Reduction + Beginner 3×3'
        : '4×4 Reduction (Centers → Edges → Parity → Kociemba 3×3)',
    algorithmNameBn:
      mode === 'beginner'
        ? '৪×৪ রিডাকশন + বিগিনার ৩×৩'
        : '৪×৪ রিডাকশন (সেন্টার → এজ → প্যারিটি → কোসিয়েম্বা ৩×৩)',
    isOptimalGuaranteed: false,
  };
}
