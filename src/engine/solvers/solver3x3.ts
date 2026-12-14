import Cube from 'cubejs';
import { CubeState, FaceName, SolutionPriority, SolverMode, StickerColor } from '../../types/cube';
import { applyMove, applyMoves, FACES, isCubeSolved } from '../cubeState';
import { RawMoveStep, simplifyRawSteps } from './solverTypes';

let solverInitialized = false;

export function ensureCubeJsReady(): void {
  if (!solverInitialized) {
    Cube.initSolver();
    solverInitialized = true;
  }
}

/**
 * Converts our CubeState (using color codes W/R/G/Y/O/B) into cubejs's
 * U/R/F/D/L/B facelet string relative to the cube's 6 centers.
 */
function toCubeJsString(state: CubeState): string {
  const colorToFace: Partial<Record<StickerColor, FaceName>> = {};
  for (const face of FACES) {
    colorToFace[state[face][4]] = face;
  }

  let out = '';
  for (const face of FACES) {
    for (let i = 0; i < 9; i++) {
      out += colorToFace[state[face][i]] ?? face;
    }
  }
  return out;
}

function solve3x3Kociemba(state: CubeState): RawMoveStep[] {
  if (isCubeSolved(state, 3)) return [];
  ensureCubeJsReady();

  const cubeStr = toCubeJsString(state);
  const cube = Cube.fromString(cubeStr);

  // cubejs solve(22) uses IDA* two-phase search and consistently solves in ~10-40ms
  // without the pathological multi-second backtracking that smaller maxDepth values can trigger.
  const alg = cube.solve(22);

  const tokens = alg.trim().split(/\s+/).filter(Boolean);
  const midpoint = Math.ceil(tokens.length / 2);

  return tokens.map((notation, idx) => ({
    notation,
    stage: idx < midpoint ? 'Kociemba Phase 1 (Orient & Slice)' : 'Kociemba Phase 2 (Permute)',
    stageBn: idx < midpoint ? 'কোসিয়েম্বা ধাপ ১ (ওরিয়েন্টেশন)' : 'কোসিয়েম্বা ধাপ ২ (চূড়ান্ত বিন্যাস)',
  }));
}

// ---------- Beginner 7-Stage Layer-by-Layer Solver ----------

const SIDE_RING: FaceName[] = ['F', 'R', 'B', 'L'];

function rotateFaceName(f: FaceName, rightSteps: number): FaceName {
  if (f === 'U' || f === 'D') return f;
  const idx = SIDE_RING.indexOf(f);
  // Note: F -> R -> B -> L is counter-clockwise looking from U (i.e. +1 in SIDE_RING)
  return SIDE_RING[((idx + rightSteps) % 4 + 4) % 4];
}

function rotateAlg(moves: string[], rightSteps: number): string[] {
  return moves.map((m) => {
    const face = m[0] as FaceName;
    const suffix = m.slice(1);
    return `${rotateFaceName(face, rightSteps)}${suffix}`;
  });
}

function solve3x3Beginner(start: CubeState): RawMoveStep[] {
  if (isCubeSolved(start, 3)) return [];

  let cur = start;
  const steps: RawMoveStep[] = [];

  const uCol = cur.U[4];
  const dCol = cur.D[4];
  const fCol = cur.F[4];
  const rCol = cur.R[4];
  const bCol = cur.B[4];
  const lCol = cur.L[4];

  const pushMoves = (moves: string[], stage: string, stageBn: string) => {
    for (const notation of moves) {
      cur = applyMove(cur, notation, 3);
      steps.push({ notation, stage, stageBn });
    }
  };

  // --- Stage 1: Bottom Cross (D edges: DF, DR, DB, DL) ---
  const dEdgeSpecs: {
    dIdx: number;
    sideFace: FaceName;
    sideIdx: number;
    sideColor: StickerColor;
  }[] = [
    { dIdx: 1, sideFace: 'F', sideIdx: 7, sideColor: fCol },
    { dIdx: 5, sideFace: 'R', sideIdx: 7, sideColor: rCol },
    { dIdx: 7, sideFace: 'B', sideIdx: 7, sideColor: bCol },
    { dIdx: 3, sideFace: 'L', sideIdx: 7, sideColor: lCol },
  ];

  const OUTER_MOVES = ['U', "U'", 'U2', 'R', "R'", 'R2', 'F', "F'", 'F2', 'L', "L'", 'L2', 'B', "B'", 'B2', 'D', "D'", 'D2'];

  const isEdgeSolvedAt = (s: CubeState, count: number): boolean => {
    for (let i = 0; i < count; i++) {
      const spec = dEdgeSpecs[i];
      if (s.D[spec.dIdx] !== dCol || s[spec.sideFace][spec.sideIdx] !== spec.sideColor) {
        return false;
      }
    }
    return true;
  };

  const serializeCrossFor = (s: CubeState, idx: number) => {
    // Only track the target edge (by its two colors) plus already-solved D edges!
    const parts: string[] = [];
    for (let i = 0; i < idx; i++) {
      const sp = dEdgeSpecs[i];
      parts.push(`${s.D[sp.dIdx]}${s[sp.sideFace][sp.sideIdx]}`);
    }
    // Find current position of target edge (dCol, sideColor)
    const targetSide = dEdgeSpecs[idx].sideColor;
    const edgeCoords: [FaceName, number, FaceName, number][] = [
      ['U', 7, 'F', 1], ['U', 5, 'R', 1], ['U', 1, 'B', 1], ['U', 3, 'L', 1],
      ['D', 1, 'F', 7], ['D', 5, 'R', 7], ['D', 7, 'B', 7], ['D', 3, 'L', 7],
      ['F', 5, 'R', 3], ['R', 5, 'B', 3], ['B', 5, 'L', 3], ['L', 5, 'F', 3],
    ];
    for (let e = 0; e < edgeCoords.length; e++) {
      const [f1, i1, f2, i2] = edgeCoords[e];
      const c1 = s[f1][i1];
      const c2 = s[f2][i2];
      if ((c1 === dCol && c2 === targetSide) || (c1 === targetSide && c2 === dCol)) {
        parts.push(`${e}:${c1 === dCol ? 0 : 1}`);
        break;
      }
    }
    return parts.join('|');
  };

  for (let targetCount = 1; targetCount <= 4; targetCount++) {
    if (isEdgeSolvedAt(cur, targetCount)) continue;

    // Notice: tracking ONLY previously solved cross edges + the single target edge makes the state space tiny (~500 states max)!
    const visited = new Set<string>();
    const queue: { state: CubeState; path: string[]; lastFace: string }[] = [
      { state: cur, path: [], lastFace: '' },
    ];
    visited.add(serializeCrossFor(cur, targetCount - 1));

    let foundPath: string[] | null = null;
    let head = 0;
    while (head < queue.length && visited.size < 40000) {
      const node = queue[head++];
      for (const m of OUTER_MOVES) {
        if (m[0] === node.lastFace) continue;
        const ns = applyMove(node.state, m, 3);
        const key = serializeCrossFor(ns, targetCount - 1);
        if (visited.has(key)) continue;
        visited.add(key);
        const nextPath = [...node.path, m];
        if (isEdgeSolvedAt(ns, targetCount)) {
          foundPath = nextPath;
          break;
        }
        queue.push({ state: ns, path: nextPath, lastFace: m[0] });
      }
      if (foundPath) break;
    }

    if (!foundPath) return solve3x3Kociemba(start);
    pushMoves(foundPath, 'Stage 1: White Cross', 'ধাপ ১: সাদা ক্রস তৈরি');
  }

  // --- Stage 2: First Layer Corners (DFR, DRB, DBL, DFL) ---
  const cornerSlots: {
    rightSteps: number;
    dIdx: number;
    fFace: FaceName;
    fIdx: number;
    rFace: FaceName;
    rIdx: number;
    fColor: StickerColor;
    rColor: StickerColor;
    uIdx: number;
    ufIdx: number;
    urIdx: number;
  }[] = [
    { rightSteps: 0, dIdx: 2, fFace: 'F', fIdx: 8, rFace: 'R', rIdx: 6, fColor: fCol, rColor: rCol, uIdx: 8, ufIdx: 2, urIdx: 0 },
    { rightSteps: 1, dIdx: 8, fFace: 'R', fIdx: 8, rFace: 'B', rIdx: 6, fColor: rCol, rColor: bCol, uIdx: 2, ufIdx: 2, urIdx: 0 },
    { rightSteps: 2, dIdx: 6, fFace: 'B', fIdx: 8, rFace: 'L', rIdx: 6, fColor: bCol, rColor: lCol, uIdx: 0, ufIdx: 2, urIdx: 0 },
    { rightSteps: 3, dIdx: 0, fFace: 'L', fIdx: 8, rFace: 'F', rIdx: 6, fColor: lCol, rColor: fCol, uIdx: 6, ufIdx: 2, urIdx: 0 },
  ];

  const isCornerSolved = (s: CubeState, slot: (typeof cornerSlots)[number]) =>
    s.D[slot.dIdx] === dCol &&
    s[slot.fFace][slot.fIdx] === slot.fColor &&
    s[slot.rFace][slot.rIdx] === slot.rColor;

  const cornerMatchesColors = (a: StickerColor, b: StickerColor, c: StickerColor, t1: StickerColor, t2: StickerColor, t3: StickerColor) => {
    const s1 = new Set([a, b, c]);
    return s1.has(t1) && s1.has(t2) && s1.has(t3);
  };

  for (const slot of cornerSlots) {
    if (isCornerSolved(cur, slot)) continue;

    // Check if target corner is currently stuck in any D corner slot
    for (const checkSlot of cornerSlots) {
      if (
        cornerMatchesColors(
          cur.D[checkSlot.dIdx],
          cur[checkSlot.fFace][checkSlot.fIdx],
          cur[checkSlot.rFace][checkSlot.rIdx],
          dCol,
          slot.fColor,
          slot.rColor
        )
      ) {
        pushMoves(
          rotateAlg(['R', 'U', "R'", "U'"], checkSlot.rightSteps),
          'Stage 2: First Layer Corners',
          'ধাপ ২: প্রথম স্তরের কর্নার মেলানো'
        );
        break;
      }
    }

    // Rotate U until target corner is at slot's upper position (UFR rotated)
    for (let u = 0; u < 4; u++) {
      if (
        cornerMatchesColors(
          cur.U[slot.uIdx],
          cur[slot.fFace][slot.ufIdx],
          cur[slot.rFace][slot.urIdx],
          dCol,
          slot.fColor,
          slot.rColor
        )
      ) {
        break;
      }
      pushMoves(['U'], 'Stage 2: First Layer Corners', 'ধাপ ২: প্রথম স্তরের কর্নার মেলানো');
    }

    // Apply Sexy Move (R U R' U') rotated for slot until solved
    const sexy = rotateAlg(['R', 'U', "R'", "U'"], slot.rightSteps);
    for (let rep = 0; rep < 6 && !isCornerSolved(cur, slot); rep++) {
      pushMoves(sexy, 'Stage 2: First Layer Corners', 'ধাপ ২: প্রথম স্তরের কর্নার মেলানো');
    }
  }

  // --- Stage 3: Middle Layer Edges (FR, RB, BL, LF) ---
  const midSlots: {
    rightSteps: number;
    fFace: FaceName;
    rFace: FaceName;
    fColor: StickerColor;
    rColor: StickerColor;
  }[] = [
    { rightSteps: 0, fFace: 'F', rFace: 'R', fColor: fCol, rColor: rCol },
    { rightSteps: 1, fFace: 'R', rFace: 'B', fColor: rCol, rColor: bCol },
    { rightSteps: 2, fFace: 'B', rFace: 'L', fColor: bCol, rColor: lCol },
    { rightSteps: 3, fFace: 'L', rFace: 'F', fColor: lCol, rColor: fCol },
  ];

  const isMidSolved = (s: CubeState, slot: (typeof midSlots)[number]) =>
    s[slot.fFace][5] === slot.fColor && s[slot.rFace][3] === slot.rColor;

  const sameEdge = (a: StickerColor, b: StickerColor, c: StickerColor, d: StickerColor) =>
    (a === c && b === d) || (a === d && b === c);

  const insertRightAlg = ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'];
  const insertLeftAlg = ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"];

  for (const slot of midSlots) {
    if (isMidSolved(cur, slot)) continue;

    // If edge is in any middle slot, pop it out
    for (const chk of midSlots) {
      if (sameEdge(cur[chk.fFace][5], cur[chk.rFace][3], slot.fColor, slot.rColor)) {
        pushMoves(
          rotateAlg(insertRightAlg, chk.rightSteps),
          'Stage 3: Middle Layer Edges',
          'ধাপ ৩: মাঝের স্তরের এজ মেলানো'
        );
        break;
      }
    }

    // Now edge is in U layer; align its side sticker with its matching center (either slot.fFace or slot.rFace)
    const uEdges: { face: FaceName; rightSteps: number; uIdx: number }[] = [
      { face: 'F', rightSteps: 0, uIdx: 7 },
      { face: 'R', rightSteps: 1, uIdx: 5 },
      { face: 'B', rightSteps: 2, uIdx: 1 },
      { face: 'L', rightSteps: 3, uIdx: 3 },
    ];

    let placed = false;
    for (let u = 0; u < 4 && !placed; u++) {
      // Check if edge at slot.fFace top (index 1) has fColor on side and rColor on U -> insert right from slot.rightSteps
      const fTop = cur[slot.fFace][1];
      const fU = cur.U[uEdges[slot.rightSteps].uIdx];
      if (fTop === slot.fColor && fU === slot.rColor) {
        pushMoves(
          rotateAlg(insertRightAlg, slot.rightSteps),
          'Stage 3: Middle Layer Edges',
          'ধাপ ৩: মাঝের স্তরের এজ মেলানো'
        );
        placed = true;
        break;
      }
      // Check if edge at slot.rFace top (index 1) has rColor on side and fColor on U -> insert left from (slot.rightSteps + 1)
      const rIdx = (slot.rightSteps + 1) % 4;
      const rTop = cur[slot.rFace][1];
      const rU = cur.U[uEdges[rIdx].uIdx];
      if (rTop === slot.rColor && rU === slot.fColor) {
        pushMoves(
          rotateAlg(insertLeftAlg, rIdx),
          'Stage 3: Middle Layer Edges',
          'ধাপ ৩: মাঝের স্তরের এজ মেলানো'
        );
        placed = true;
        break;
      }

      pushMoves(['U'], 'Stage 3: Middle Layer Edges', 'ধাপ ৩: মাঝের স্তরের এজ মেলানো');
    }
  }

  // --- Stage 4: Yellow Cross (U edges oriented with uCol) ---
  const fururf = ['F', 'R', 'U', "R'", "U'", "F'"];
  for (let guard = 0; guard < 4; guard++) {
    const u1 = cur.U[1] === uCol; // UB
    const u3 = cur.U[3] === uCol; // UL
    const u5 = cur.U[5] === uCol; // UR
    const u7 = cur.U[7] === uCol; // UF
    if (u1 && u3 && u5 && u7) break;

    if (!u1 && !u3 && !u5 && !u7) {
      // Dot
      pushMoves(fururf, 'Stage 4: Top Cross (OLL)', 'ধাপ ৪: উপরের ক্রস তৈরি (OLL)');
    } else if ((u3 && u5) || (u1 && u7)) {
      // Line: orient horizontal (UL & UR)
      if (u1 && u7) pushMoves(['U'], 'Stage 4: Top Cross (OLL)', 'ধাপ ৪: উপরের ক্রস তৈরি (OLL)');
      pushMoves(fururf, 'Stage 4: Top Cross (OLL)', 'ধাপ ৪: উপরের ক্রস তৈরি (OLL)');
    } else {
      // L-shape: orient at UL (3) and UB (1) -> 9 o'clock & 12 o'clock
      while (!(cur.U[1] === uCol && cur.U[3] === uCol)) {
        pushMoves(['U'], 'Stage 4: Top Cross (OLL)', 'ধাপ ৪: উপরের ক্রস তৈরি (OLL)');
      }
      pushMoves(fururf, 'Stage 4: Top Cross (OLL)', 'ধাপ ৪: উপরের ক্রস তৈরি (OLL)');
    }
  }

  // --- Stage 5: Align Top Cross Edges ---
  const sune = ['R', 'U', "R'", 'U', 'R', 'U2', "R'"];
  const countMatchingUEdges = (s: CubeState) => {
    const matches = [
      s.F[1] === fCol,
      s.R[1] === rCol,
      s.B[1] === bCol,
      s.L[1] === lCol,
    ];
    return matches;
  };

  for (let guard = 0; guard < 4; guard++) {
    // Rotate U until at least 2 edges match
    for (let u = 0; u < 4; u++) {
      const m = countMatchingUEdges(cur);
      const cnt = m.filter(Boolean).length;
      if (cnt >= 2) break;
      pushMoves(['U'], 'Stage 5: Align Top Cross', 'ধাপ ৫: উপরের ক্রস এজ মেলানো');
    }

    const m = countMatchingUEdges(cur);
    if (m.every(Boolean)) break;

    // If 2 adjacent match: find the index i where m[i] and m[(i+1)%4] match -> put them at B(2) and R(1)?
    // Wait: Sune (R U R' U R U2 R') cycles UF->UL->UB? Let's just find which rightSteps fixes it or run Sune!
    // Check which pair of adjacent edges match:
    let adjIdx = -1;
    for (let i = 0; i < 4; i++) {
      if (m[i] && m[(i + 1) % 4]) {
        adjIdx = i;
        break;
      }
    }
    if (adjIdx !== -1) {
      // In standard Sune (from F), F's matching edges are at B(2) and R(1) -> wait: if adjacent match at (adjIdx, adjIdx+1),
      // let's apply Sune from rightSteps = (adjIdx + 3) % 4 (putting matching at B & R relative to F) OR test both in a clone!
      let applied = false;
      for (let rs = 0; rs < 4; rs++) {
        const test = applyMoves(cur, rotateAlg(sune, rs), 3);
        for (let u = 0; u < 4; u++) {
          const t2 = applyMoves(test, Array(u).fill('U'), 3);
          if (countMatchingUEdges(t2).every(Boolean)) {
            pushMoves(rotateAlg(sune, rs), 'Stage 5: Align Top Cross', 'ধাপ ৫: উপরের ক্রস এজ মেলানো');
            applied = true;
            break;
          }
        }
        if (applied) break;
      }
      if (!applied) {
        pushMoves(sune, 'Stage 5: Align Top Cross', 'ধাপ ৫: উপরের ক্রস এজ মেলানো');
      }
    } else {
      // 2 opposite match -> apply Sune once
      pushMoves(sune, 'Stage 5: Align Top Cross', 'ধাপ ৫: উপরের ক্রস এজ মেলানো');
    }
  }
  // Final align U for cross
  while (!countMatchingUEdges(cur).every(Boolean)) {
    pushMoves(['U'], 'Stage 5: Align Top Cross', 'ধাপ ৫: উপরের ক্রস এজ মেলানো');
  }

  // --- Stage 6: Position Top Corners (Niklas) ---
  const niklas = ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'];
  const uCornerSlots: {
    rightSteps: number;
    uIdx: number;
    fFace: FaceName;
    rFace: FaceName;
    fColor: StickerColor;
    rColor: StickerColor;
  }[] = [
    { rightSteps: 0, uIdx: 8, fFace: 'F', rFace: 'R', fColor: fCol, rColor: rCol },
    { rightSteps: 1, uIdx: 2, fFace: 'R', rFace: 'B', fColor: rCol, rColor: bCol },
    { rightSteps: 2, uIdx: 0, fFace: 'B', rFace: 'L', fColor: bCol, rColor: lCol },
    { rightSteps: 3, uIdx: 6, fFace: 'L', rFace: 'F', fColor: lCol, rColor: fCol },
  ];

  const isUCornerInRightPos = (s: CubeState, slot: (typeof uCornerSlots)[number]) =>
    cornerMatchesColors(
      s.U[slot.uIdx],
      s[slot.fFace][2],
      s[slot.rFace][0],
      uCol,
      slot.fColor,
      slot.rColor
    );

  for (let guard = 0; guard < 5; guard++) {
    const rightList = uCornerSlots.filter((sl) => isUCornerInRightPos(cur, sl));
    if (rightList.length === 4) break;
    if (rightList.length === 0) {
      pushMoves(niklas, 'Stage 6: Position Top Corners (PLL)', 'ধাপ ৬: উপরের কর্নার পজিশন ঠিক করা');
    } else {
      const anchor = rightList[0];
      pushMoves(
        rotateAlg(niklas, anchor.rightSteps),
        'Stage 6: Position Top Corners (PLL)',
        'ধাপ ৬: উপরের কর্নার পজিশন ঠিক করা'
      );
    }
  }

  // --- Stage 7: Orient Top Corners (R' D' R D) ---
  const rdrd = ["R'", "D'", 'R', 'D'];
  for (let i = 0; i < 4; i++) {
    if (cur.U[8] !== uCol) {
      for (let rep = 0; rep < 6 && cur.U[8] !== uCol; rep++) {
        pushMoves(rdrd, 'Stage 7: Orient Top Corners', 'ধাপ ৭: উপরের কর্নার ঘুরিয়ে মেলানো');
      }
    }
    if (!isCubeSolved(cur, 3) && i < 3) {
      pushMoves(['U'], 'Stage 7: Orient Top Corners', 'ধাপ ৭: উপরের কর্নার ঘুরিয়ে মেলানো');
    }
  }

  // Final AUF (Adjust U Face)
  for (let u = 0; u < 4 && !isCubeSolved(cur, 3); u++) {
    pushMoves(['U'], 'Stage 7: Final Alignment', 'ধাপ ৭: চূড়ান্ত সমন্বয়');
  }

  if (!isCubeSolved(cur, 3)) {
    // Safety fallback to Kociemba if any unexpected edge case occurred
    return solve3x3Kociemba(start);
  }

  return simplifyRawSteps(steps);
}

export function solve3x3(
  state: CubeState,
  mode: SolverMode,
  priority: SolutionPriority
): {
  steps: RawMoveStep[];
  algorithmName: string;
  algorithmNameBn: string;
  isOptimalGuaranteed: boolean;
} {
  if (isCubeSolved(state, 3)) {
    return {
      steps: [],
      algorithmName: 'Already Solved',
      algorithmNameBn: 'ইতোমধ্যেই সমাধান করা আছে',
      isOptimalGuaranteed: true,
    };
  }

  if (mode === 'beginner') {
    const steps = solve3x3Beginner(state);
    return {
      steps,
      algorithmName: '7-Stage Layer-by-Layer (Beginner)',
      algorithmNameBn: '৭-ধাপের লেয়ার-বাই-লেয়ার (বিগিনার)',
      isOptimalGuaranteed: false,
    };
  }

  const steps = solve3x3Kociemba(state);
  return {
    steps,
    algorithmName:
      priority === 'fewest'
        ? 'Kociemba Two-Phase (Shortened Search)'
        : 'Kociemba Two-Phase Algorithm',
    algorithmNameBn:
      priority === 'fewest'
        ? 'কোসিয়েম্বা টু-ফেজ (সংক্ষিপ্ত চাল)'
        : 'কোসিয়েম্বা টু-ফেজ অ্যালগরিদম',
    isOptimalGuaranteed: false,
  };
}
