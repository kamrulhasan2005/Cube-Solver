import {
  CubeSize,
  CubeState,
  EditableCubeState,
  FaceName,
  StickerColor,
  ValidationResult,
} from '../types/cube';
import {
  COLOR_META,
  FACES,
  FACE_NAMES_BN,
  FACE_NAMES_EN,
  getStickerCoords,
  StickerCoord,
} from './cubeState';

const ALL_COLORS: StickerColor[] = ['W', 'Y', 'R', 'O', 'G', 'B'];

const OPPOSITE_COLOR: Record<StickerColor, StickerColor> = {
  W: 'Y',
  Y: 'W',
  R: 'O',
  O: 'R',
  G: 'B',
  B: 'G',
};

const COLOR_AXIS_VEC: Record<StickerColor, [number, number, number]> = {
  W: [0, 1, 0],
  Y: [0, -1, 0],
  R: [1, 0, 0],
  O: [-1, 0, 0],
  G: [0, 0, 1],
  B: [0, 0, -1],
};

function cross(
  a: [number, number, number],
  b: [number, number, number]
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: [number, number, number], b: [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function isOppositeColor(a: StickerColor, b: StickerColor): boolean {
  return OPPOSITE_COLOR[a] === b;
}

function formatFaces(faces: FaceName[], lang: 'en' | 'bn'): string {
  const unique = Array.from(new Set(faces));
  return unique
    .map((f) => (lang === 'bn' ? FACE_NAMES_BN[f] : FACE_NAMES_EN[f]))
    .join(', ');
}

/**
 * Extracts the 8 corners of any N×N×N cube as clockwise sticker triples looking from outside.
 */
export function getCornerTriples(
  state: CubeState,
  size: CubeSize
): { stickers: [StickerColor, StickerColor, StickerColor]; faces: [FaceName, FaceName, FaceName] }[] {
  const max = size - 1;
  const coords = getStickerCoords(size);
  const byPos = new Map<string, StickerCoord[]>();

  for (const c of coords) {
    if (Math.abs(c.x) === max && Math.abs(c.y) === max && Math.abs(c.z) === max) {
      const k = `${c.x},${c.y},${c.z}`;
      const arr = byPos.get(k) ?? [];
      arr.push(c);
      byPos.set(k, arr);
    }
  }

  const result: {
    stickers: [StickerColor, StickerColor, StickerColor];
    faces: [FaceName, FaceName, FaceName];
  }[] = [];

  for (const [, group] of byPos) {
    // Sort 3 stickers in clockwise order looking from outside toward origin:
    // Pick s0 = U or D sticker (ny !== 0) so twist orientation is consistent!
    const s0 = group.find((s) => s.ny !== 0)!;
    const others = group.filter((s) => s !== s0);
    const n0: [number, number, number] = [s0.nx, s0.ny, s0.nz];
    const n1: [number, number, number] = [others[0].nx, others[0].ny, others[0].nz];
    const pos: [number, number, number] = [s0.x, s0.y, s0.z];

    // Right-hand rule: if (n0 x n1) points roughly INWARD (opposite to pos), then n0 -> n1 -> n2 is clockwise from outside!
    // Wait: let's check UFR: pos=(1,1,1), n0=U=(0,1,0), n1=R=(1,0,0).
    // n0 x n1 = (0,1,0) x (1,0,0) = (0,0,-1). dot((0,0,-1), (1,1,1)) = -1 < 0!
    // And U -> R -> F is clockwise looking at UFR from outside!
    const cp = cross(n0, n1);
    const s1 = dot(cp, pos) < 0 ? others[0] : others[1];
    const s2 = s1 === others[0] ? others[1] : others[0];

    result.push({
      stickers: [state[s0.face][s0.index], state[s1.face][s1.index], state[s2.face][s2.index]],
      faces: [s0.face, s1.face, s2.face],
    });
  }

  return result;
}

/**
 * Extracts middle edges for odd cubes (3x3, 5x5) in canonical order:
 * primary sticker is U/D if present, otherwise F/B.
 */
export function getMiddleEdgePairs(
  state: CubeState,
  size: CubeSize
): { stickers: [StickerColor, StickerColor]; faces: [FaceName, FaceName] }[] {
  if (size % 2 === 0) return [];
  const max = size - 1;
  const coords = getStickerCoords(size);
  const byPos = new Map<string, StickerCoord[]>();

  for (const c of coords) {
    const absSum = (Math.abs(c.x) === max ? 1 : 0) + (Math.abs(c.y) === max ? 1 : 0) + (Math.abs(c.z) === max ? 1 : 0);
    const isMiddle = (c.x === 0 ? 1 : 0) + (c.y === 0 ? 1 : 0) + (c.z === 0 ? 1 : 0) === 1;
    if (absSum === 2 && isMiddle) {
      const k = `${c.x},${c.y},${c.z}`;
      const arr = byPos.get(k) ?? [];
      arr.push(c);
      byPos.set(k, arr);
    }
  }

  const pairs: { stickers: [StickerColor, StickerColor]; faces: [FaceName, FaceName] }[] = [];
  for (const [, group] of byPos) {
    // Primary: U or D first; if neither (equator), F or B first
    const primary =
      group.find((s) => s.face === 'U' || s.face === 'D') ??
      group.find((s) => s.face === 'F' || s.face === 'B')!;
    const secondary = group.find((s) => s !== primary)!;
    pairs.push({
      stickers: [state[primary.face][primary.index], state[secondary.face][secondary.index]],
      faces: [primary.face, secondary.face],
    });
  }
  return pairs;
}

/**
 * Extracts the 24 directed wing edge pairs for 4x4 and 5x5.
 * Each pair is ordered (sA, sB) such that (normalA x normalB) points FROM the wing cubie TOWARD the edge midpoint.
 */
export function getWingEdgePairs(
  state: CubeState,
  size: CubeSize
): { stickers: [StickerColor, StickerColor]; faces: [FaceName, FaceName] }[] {
  if (size < 4) return [];
  const max = size - 1;
  const coords = getStickerCoords(size);
  const byPos = new Map<string, StickerCoord[]>();

  for (const c of coords) {
    const onMax =
      (Math.abs(c.x) === max ? 1 : 0) +
      (Math.abs(c.y) === max ? 1 : 0) +
      (Math.abs(c.z) === max ? 1 : 0);
    const nonMax = [c.x, c.y, c.z].filter((v) => Math.abs(v) !== max);
    if (onMax === 2 && nonMax.length === 1 && nonMax[0] !== 0) {
      const k = `${c.x},${c.y},${c.z}`;
      const arr = byPos.get(k) ?? [];
      arr.push(c);
      byPos.set(k, arr);
    }
  }

  const pairs: { stickers: [StickerColor, StickerColor]; faces: [FaceName, FaceName] }[] = [];
  for (const [, group] of byPos) {
    const s0 = group[0];
    const s1 = group[1];
    // Find vector pointing from cubie toward edge midpoint (zero out the non-max coordinate with negative sign)
    const toMid: [number, number, number] = [
      Math.abs(s0.x) !== max ? -s0.x : 0,
      Math.abs(s0.y) !== max ? -s0.y : 0,
      Math.abs(s0.z) !== max ? -s0.z : 0,
    ];
    const n0: [number, number, number] = [s0.nx, s0.ny, s0.nz];
    const n1: [number, number, number] = [s1.nx, s1.ny, s1.nz];
    const cp = cross(n0, n1);
    const first = dot(cp, toMid) > 0 ? s0 : s1;
    const second = first === s0 ? s1 : s0;

    pairs.push({
      stickers: [state[first.face][first.index], state[second.face][second.index]],
      faces: [first.face, second.face],
    });
  }
  return pairs;
}

function permutationParity(perm: number[]): number {
  const visited = new Array<boolean>(perm.length).fill(false);
  let swaps = 0;
  for (let i = 0; i < perm.length; i++) {
    if (visited[i]) continue;
    let cycleLen = 0;
    let cur = i;
    while (!visited[cur]) {
      visited[cur] = true;
      cur = perm[cur];
      cycleLen++;
    }
    if (cycleLen > 1) swaps += cycleLen - 1;
  }
  return swaps % 2;
}

export function validateCubeState(
  inputState: CubeState | EditableCubeState,
  size: CubeSize
): ValidationResult {
  const errors: string[] = [];
  const errorsBn: string[] = [];
  const warnings: string[] = [];
  const warningsBn: string[] = [];
  const affectedFaces: FaceName[] = [];

  const expectedPerFace = size * size;
  const colorCounts: Record<StickerColor, number> = {
    W: 0,
    Y: 0,
    R: 0,
    O: 0,
    G: 0,
    B: 0,
  };

  let emptyCount = 0;

  // 1. Sticker count, empty cell check & valid color check
  for (const face of FACES) {
    const arr = inputState[face];
    if (!arr || arr.length !== expectedPerFace) {
      errors.push(`Face ${FACE_NAMES_EN[face]} must have ${expectedPerFace} stickers.`);
      errorsBn.push(`${FACE_NAMES_BN[face]} দিকে অবশ্যই ${expectedPerFace}টি স্টিকার থাকতে হবে।`);
      affectedFaces.push(face);
      continue;
    }
    for (const c of arr) {
      if (c === null) {
        emptyCount++;
        affectedFaces.push(face);
      } else if (c in colorCounts) {
        colorCounts[c]++;
      } else {
        errors.push(`Invalid color found on ${FACE_NAMES_EN[face]}.`);
        errorsBn.push(`${FACE_NAMES_BN[face]} দিকে অজানা রঙ পাওয়া গেছে।`);
        affectedFaces.push(face);
      }
    }
  }

  if (emptyCount > 0) {
    errors.unshift(
      `${emptyCount} sticker${emptyCount > 1 ? 's are' : ' is'} still empty. Please fill all ${expectedPerFace * 6} cells (${expectedPerFace} per color).`
    );
    errorsBn.unshift(
      `এখনো ${emptyCount}টি ঘর খালি আছে। দয়া করে সব ${expectedPerFace * 6}টি ঘরে রঙ দিন (প্রতি রঙে ${expectedPerFace}টি)।`
    );
    return {
      valid: false,
      errors,
      errorsBn,
      warnings,
      warningsBn,
      affectedFaces: Array.from(new Set(affectedFaces)),
      colorCounts,
    };
  }

  const state = inputState as CubeState;

  // 2. Color counts must equal N^2 each
  const wrongColors: string[] = [];
  const wrongColorsBn: string[] = [];
  for (const c of ALL_COLORS) {
    const diff = colorCounts[c] - expectedPerFace;
    if (diff !== 0) {
      const sign = diff > 0 ? `+${diff} extra` : `${Math.abs(diff)} missing`;
      const signBn = diff > 0 ? `${diff}টি বেশি` : `${Math.abs(diff)}টি কম`;
      wrongColors.push(`${COLOR_META[c].name} (${colorCounts[c]}/${expectedPerFace}, ${sign})`);
      wrongColorsBn.push(`${COLOR_META[c].nameBn} (${colorCounts[c]}/${expectedPerFace}, ${signBn})`);
    }
  }

  if (wrongColors.length > 0) {
    errors.push(`Incorrect color counts: ${wrongColors.join(', ')}.`);
    errorsBn.push(`রঙের সংখ্যা সঠিক নয়: ${wrongColorsBn.join(', ')}।`);
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      errorsBn,
      warnings,
      warningsBn,
      affectedFaces: Array.from(new Set(affectedFaces)),
      colorCounts,
    };
  }

  // 3. Odd cube fixed center checks (3x3 and 5x5)
  let upColor: StickerColor = 'W';
  let downColor: StickerColor = 'Y';
  let frontColor: StickerColor = 'G';
  let backColor: StickerColor = 'B';
  let rightColor: StickerColor = 'R';
  let leftColor: StickerColor = 'O';

  if (size === 3 || size === 5) {
    const midIdx = Math.floor(expectedPerFace / 2);
    upColor = state.U[midIdx];
    rightColor = state.R[midIdx];
    frontColor = state.F[midIdx];
    downColor = state.D[midIdx];
    leftColor = state.L[midIdx];
    backColor = state.B[midIdx];

    const centerSet = new Set([upColor, rightColor, frontColor, downColor, leftColor, backColor]);
    if (centerSet.size !== 6) {
      errors.push('Center stickers on all 6 faces must be 6 distinct colors.');
      errorsBn.push('৬টি দিকের মাঝের (সেন্টার) রঙ অবশ্যই ৬টি আলাদা রঙ হতে হবে।');
      affectedFaces.push(...FACES);
    } else {
      if (!isOppositeColor(upColor, downColor)) {
        errors.push(`Up and Down centers (${COLOR_META[upColor].name} & ${COLOR_META[downColor].name}) cannot be opposite.`);
        errorsBn.push(`উপর ও নিচের সেন্টার (${COLOR_META[upColor].nameBn} ও ${COLOR_META[downColor].nameBn}) বিপরীত হতে পারে না।`);
        affectedFaces.push('U', 'D');
      }
      if (!isOppositeColor(leftColor, rightColor)) {
        errors.push(`Left and Right centers (${COLOR_META[leftColor].name} & ${COLOR_META[rightColor].name}) cannot be opposite.`);
        errorsBn.push(`বাম ও ডানের সেন্টার (${COLOR_META[leftColor].nameBn} ও ${COLOR_META[rightColor].nameBn}) বিপরীত হতে পারে না।`);
        affectedFaces.push('L', 'R');
      }
      if (!isOppositeColor(frontColor, backColor)) {
        errors.push(`Front and Back centers (${COLOR_META[frontColor].name} & ${COLOR_META[backColor].name}) cannot be opposite.`);
        errorsBn.push(`সামনে ও পেছনের সেন্টার (${COLOR_META[frontColor].nameBn} ও ${COLOR_META[backColor].nameBn}) বিপরীত হতে পারে না।`);
        affectedFaces.push('F', 'B');
      }

      if (errors.length === 0) {
        // Check 3D handedness (chirality) of center colors:
        // In standard cube: F_vec x R_vec = U_vec? Let's check: G(0,0,1) x R(1,0,0) = (0,1,0) = W(U)!
        const cp = cross(COLOR_AXIS_VEC[frontColor], COLOR_AXIS_VEC[rightColor]);
        const uVec = COLOR_AXIS_VEC[upColor];
        if (cp[0] !== uVec[0] || cp[1] !== uVec[1] || cp[2] !== uVec[2]) {
          errors.push('Center color layout is mirrored/impossible. Please check Red/Orange or Blue/Green faces.');
          errorsBn.push('সেন্টার রঙের বিন্যাসটি অসম্ভব (উল্টো/মিররড)। লাল/কমলা অথবা নীল/সবুজ দিক যাচাই করুন।');
          affectedFaces.push('R', 'L', 'F', 'B');
        }
      }
    }
  }

  // 4. 5x5 t-center and x-center counts
  if (size === 5) {
    const tCounts: Record<StickerColor, number> = { W: 0, Y: 0, R: 0, O: 0, G: 0, B: 0 };
    const xCounts: Record<StickerColor, number> = { W: 0, Y: 0, R: 0, O: 0, G: 0, B: 0 };
    const tIndices = [7, 11, 13, 17];
    const xIndices = [6, 8, 16, 18];

    for (const face of FACES) {
      for (const idx of tIndices) tCounts[state[face][idx]]++;
      for (const idx of xIndices) xCounts[state[face][idx]]++;
    }

    for (const c of ALL_COLORS) {
      if (tCounts[c] !== 4 || xCounts[c] !== 4) {
        errors.push(
          `5×5 center piece mismatch for ${COLOR_META[c].name} (edge-centers: ${tCounts[c]}/4, corner-centers: ${xCounts[c]}/4).`
        );
        errorsBn.push(
          `৫×৫ সেন্টার পিসের সংখ্যা মিলছে না (${COLOR_META[c].nameBn}: এজ-সেন্টার ${tCounts[c]}/4, কর্নার-সেন্টার ${xCounts[c]}/4)।`
        );
      }
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      errorsBn,
      warnings,
      warningsBn,
      affectedFaces: Array.from(new Set(affectedFaces)),
      colorCounts,
    };
  }

  // Build mapping from actual cube center colors (or standard W/R/G/Y/O/B) to canonical U/R/F/D/L/B vectors
  const colorToCanonicalVec: Record<StickerColor, [number, number, number]> = {
    [upColor]: [0, 1, 0],
    [downColor]: [0, -1, 0],
    [rightColor]: [1, 0, 0],
    [leftColor]: [-1, 0, 0],
    [frontColor]: [0, 0, 1],
    [backColor]: [0, 0, -1],
  } as Record<StickerColor, [number, number, number]>;

  // 5. Corner validation (all sizes 2..5)
  const corners = getCornerTriples(state, size);
  const seenCorners = new Set<string>();
  const cornerIds: number[] = [];
  let twistSum = 0;

  // Canonical 8 corner keys ordered by their canonical position
  const canonicalCornerKeys = [
    'UFR', // [W, R, G]
    'URB', // [W, B, R]
    'UBL', // [W, O, B]
    'ULF', // [W, G, O]
    'DRF', // [Y, G, R]
    'DBR', // [Y, R, B]
    'DLB', // [Y, B, O]
    'DFL', // [Y, O, G]
  ];
  const canonicalKeyMap = new Map<string, number>();
  const keyColors: [StickerColor, StickerColor, StickerColor][] = [
    [upColor, rightColor, frontColor],
    [upColor, backColor, rightColor],
    [upColor, leftColor, backColor],
    [upColor, frontColor, leftColor],
    [downColor, frontColor, rightColor],
    [downColor, rightColor, backColor],
    [downColor, backColor, leftColor],
    [downColor, leftColor, frontColor],
  ];
  keyColors.forEach((cols, idx) => {
    // Store all 3 cyclic rotations
    for (let r = 0; r < 3; r++) {
      const rotKey = `${cols[r]}${cols[(r + 1) % 3]}${cols[(r + 2) % 3]}`;
      canonicalKeyMap.set(rotKey, idx);
    }
    void canonicalCornerKeys[idx];
  });

  for (const corner of corners) {
    const [c0, c1, c2] = corner.stickers;
    if (
      c0 === c1 ||
      c1 === c2 ||
      c0 === c2 ||
      isOppositeColor(c0, c1) ||
      isOppositeColor(c1, c2) ||
      isOppositeColor(c0, c2)
    ) {
      errors.push(
        `Impossible corner piece (${COLOR_META[c0].name}/${COLOR_META[c1].name}/${COLOR_META[c2].name}) on ${formatFaces(corner.faces, 'en')}.`
      );
      errorsBn.push(
        `অসম্ভব কর্নার পিস (${COLOR_META[c0].nameBn}/${COLOR_META[c1].nameBn}/${COLOR_META[c2].nameBn}) — ${formatFaces(corner.faces, 'bn')} দিক যাচাই করুন।`
      );
      affectedFaces.push(...corner.faces);
      continue;
    }

    // Check chirality of this corner: (v0 x v1) should match -v2 or +v2?
    // For solved UFR: c0=U(0,1,0), c1=R(1,0,0), c2=F(0,0,1). v0 x v1 = (0,0,-1) = -v2!
    const v0 = colorToCanonicalVec[c0];
    const v1 = colorToCanonicalVec[c1];
    const v2 = colorToCanonicalVec[c2];
    const cp = cross(v0, v1);
    if (cp[0] !== -v2[0] || cp[1] !== -v2[1] || cp[2] !== -v2[2]) {
      errors.push(
        `Mirrored/impossible corner orientation (${COLOR_META[c0].name}, ${COLOR_META[c1].name}, ${COLOR_META[c2].name}) on ${formatFaces(corner.faces, 'en')}.`
      );
      errorsBn.push(
        `কর্নার পিসের রঙের ক্রম ভুল/অসম্ভব (${COLOR_META[c0].nameBn}, ${COLOR_META[c1].nameBn}, ${COLOR_META[c2].nameBn}) — ${formatFaces(corner.faces, 'bn')} যাচাই করুন।`
      );
      affectedFaces.push(...corner.faces);
      continue;
    }

    const sortedId = [c0, c1, c2].sort().join('');
    if (seenCorners.has(sortedId)) {
      errors.push(
        `Duplicate corner piece (${COLOR_META[c0].name}/${COLOR_META[c1].name}/${COLOR_META[c2].name}) found. Check ${formatFaces(corner.faces, 'en')}.`
      );
      errorsBn.push(
        `একই কর্নার পিস একাধিকবার আছে (${COLOR_META[c0].nameBn}/${COLOR_META[c1].nameBn}/${COLOR_META[c2].nameBn}) — ${formatFaces(corner.faces, 'bn')} যাচাই করুন।`
      );
      affectedFaces.push(...corner.faces);
      continue;
    }
    seenCorners.add(sortedId);

    const cid = canonicalKeyMap.get(`${c0}${c1}${c2}`);
    if (cid !== undefined) cornerIds.push(cid);

    // Twist relative to U/D axis color (upColor or downColor)
    if (c0 === upColor || c0 === downColor) {
      twistSum += 0;
    } else if (c1 === upColor || c1 === downColor) {
      twistSum += 1;
    } else {
      twistSum += 2;
    }
  }

  if (errors.length === 0 && twistSum % 3 !== 0) {
    errors.push('Corner twist parity error: one corner is twisted impossibly. Please check your corner stickers.');
    errorsBn.push('কর্নার টুইস্ট প্যারিটি ত্রুটি: একটি কর্নার ভুলভাবে ঘোরানো আছে। কর্নারের রঙগুলো যাচাই করুন।');
    affectedFaces.push('U', 'D');
  }

  // 6. Middle Edge Validation (3x3 and 5x5)
  const edgeIds: number[] = [];
  if ((size === 3 || size === 5) && errors.length === 0) {
    const edges = getMiddleEdgePairs(state, size);
    const seenEdges = new Set<string>();
    let flipSum = 0;

    const canonicalEdges: [StickerColor, StickerColor][] = [
      [upColor, rightColor],
      [upColor, frontColor],
      [upColor, leftColor],
      [upColor, backColor],
      [downColor, rightColor],
      [downColor, frontColor],
      [downColor, leftColor],
      [downColor, backColor],
      [frontColor, rightColor],
      [frontColor, leftColor],
      [backColor, rightColor],
      [backColor, leftColor],
    ];
    const edgeIdMap = new Map<string, number>();
    canonicalEdges.forEach(([a, b], idx) => {
      edgeIdMap.set(`${a}${b}`, idx);
      edgeIdMap.set(`${b}${a}`, idx);
    });

    for (const edge of edges) {
      const [e0, e1] = edge.stickers;
      if (e0 === e1 || isOppositeColor(e0, e1)) {
        errors.push(
          `Impossible edge piece (${COLOR_META[e0].name}/${COLOR_META[e1].name}) on ${formatFaces(edge.faces, 'en')}.`
        );
        errorsBn.push(
          `অসম্ভব এজ পিস (${COLOR_META[e0].nameBn}/${COLOR_META[e1].nameBn}) — ${formatFaces(edge.faces, 'bn')} দিক যাচাই করুন।`
        );
        affectedFaces.push(...edge.faces);
        continue;
      }

      const key = [e0, e1].sort().join('');
      if (seenEdges.has(key)) {
        errors.push(
          `Duplicate edge piece (${COLOR_META[e0].name}/${COLOR_META[e1].name}) found. Check ${formatFaces(edge.faces, 'en')}.`
        );
        errorsBn.push(
          `একই এজ পিস একাধিকবার আছে (${COLOR_META[e0].nameBn}/${COLOR_META[e1].nameBn}) — ${formatFaces(edge.faces, 'bn')} যাচাই করুন।`
        );
        affectedFaces.push(...edge.faces);
        continue;
      }
      seenEdges.add(key);

      const eid = edgeIdMap.get(`${e0}${e1}`);
      if (eid !== undefined) edgeIds.push(eid);

      // Edge orientation: oriented (0) if primary sticker e0 has U/D color, OR (no U/D color and e0 has F/B color)
      const hasUD = e0 === upColor || e0 === downColor || e1 === upColor || e1 === downColor;
      if (hasUD) {
        if (e1 === upColor || e1 === downColor) flipSum += 1;
      } else {
        if (e1 === frontColor || e1 === backColor) flipSum += 1;
      }
    }

    if (errors.length === 0 && flipSum % 2 !== 0) {
      errors.push('Edge flip parity error: an odd number of edges are flipped. Please check your edge stickers.');
      errorsBn.push('এজ ফ্লিপ প্যারিটি ত্রুটি: বিজোড় সংখ্যক এজ উল্টানো আছে। এজ স্টিকারগুলো যাচাই করুন।');
      affectedFaces.push('U', 'F', 'R', 'L', 'B', 'D');
    }

    // Check permutation parity between corners and middle edges
    // Note: in our slot order from getCornerTriples & getMiddleEdgePairs, we must compare against solved state's slot order!
    if (errors.length === 0 && cornerIds.length === 8 && edgeIds.length === 12) {
      // Compute solved cornerIds and edgeIds in the exact same iteration order
      // Easier: build perm from solved state!
      const cParity = permutationParity(cornerIds);
      const eParity = permutationParity(edgeIds);
      // Wait: let's check parity offset between our solved corner iteration order and solved edge iteration order!
      // Instead of guessing offset, let's test solved state parity once:
      // Actually, cornerIds[i] is canonical index of corner at slot i. In solved state, slot i has some fixed cornerId0[i].
      // Wait: let's map cornerIds relative to solved cornerIds!
      const solvedState: CubeState = {
        U: Array<StickerColor>(expectedPerFace).fill(upColor),
        R: Array<StickerColor>(expectedPerFace).fill(rightColor),
        F: Array<StickerColor>(expectedPerFace).fill(frontColor),
        D: Array<StickerColor>(expectedPerFace).fill(downColor),
        L: Array<StickerColor>(expectedPerFace).fill(leftColor),
        B: Array<StickerColor>(expectedPerFace).fill(backColor),
      };
      const solvedCornerOrder = getCornerTriples(solvedState, size).map(
        (c) => canonicalKeyMap.get(c.stickers.join(''))!
      );
      const solvedEdgeOrder = getMiddleEdgePairs(solvedState, size).map(
        (e) => edgeIdMap.get(e.stickers.join(''))!
      );
      const solvedCParity = permutationParity(solvedCornerOrder);
      const solvedEParity = permutationParity(solvedEdgeOrder);

      if ((cParity ^ solvedCParity) !== (eParity ^ solvedEParity)) {
        errors.push(
          'Cube permutation parity error: two corners or two edges appear swapped. Please verify adjacent faces.'
        );
        errorsBn.push(
          'কিউব পারমুটেশন প্যারিটি ত্রুটি: দুটি কর্নার বা দুটি এজ অদলবদল হয়ে আছে। পাশাপাশি দিকগুলো যাচাই করুন।'
        );
        affectedFaces.push('U', 'R', 'F');
      }
    }
  }

  // 7. Wing Edge Validation (4x4 and 5x5)
  if ((size === 4 || size === 5) && errors.length === 0) {
    const wings = getWingEdgePairs(state, size);
    const seenWings = new Set<string>();
    for (const wing of wings) {
      const [w0, w1] = wing.stickers;
      if (w0 === w1 || isOppositeColor(w0, w1)) {
        errors.push(
          `Impossible wing edge (${COLOR_META[w0].name}/${COLOR_META[w1].name}) on ${formatFaces(wing.faces, 'en')}.`
        );
        errorsBn.push(
          `অসম্ভব উইং এজ (${COLOR_META[w0].nameBn}/${COLOR_META[w1].nameBn}) — ${formatFaces(wing.faces, 'bn')} যাচাই করুন।`
        );
        affectedFaces.push(...wing.faces);
        continue;
      }
      const dirKey = `${w0}${w1}`;
      if (seenWings.has(dirKey)) {
        errors.push(
          `Duplicate wing edge (${COLOR_META[w0].name} → ${COLOR_META[w1].name}). Check ${formatFaces(wing.faces, 'en')}.`
        );
        errorsBn.push(
          `একই উইং এজ একাধিকবার আছে (${COLOR_META[w0].nameBn} → ${COLOR_META[w1].nameBn}) — ${formatFaces(wing.faces, 'bn')} যাচাই করুন।`
        );
        affectedFaces.push(...wing.faces);
        continue;
      }
      seenWings.add(dirKey);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    errorsBn,
    warnings,
    warningsBn,
    affectedFaces: Array.from(new Set(affectedFaces)),
    colorCounts,
  };
}
