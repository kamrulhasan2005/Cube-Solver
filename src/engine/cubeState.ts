import {
  CubeSize,
  CubeState,
  EditableCubeState,
  EditableStickerColor,
  FaceName,
  StickerColor,
} from '../types/cube';

export const FACES: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];

export const SOLVED_FACE_COLOR: Record<FaceName, StickerColor> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};

export const COLOR_META: Record<
  StickerColor,
  {
    name: string;
    nameBn: string;
    hex: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
  }
> = {
  W: {
    name: 'White',
    nameBn: 'সাদা',
    hex: '#F8FAFC',
    bgClass: 'bg-slate-50',
    borderClass: 'border-slate-300',
    textClass: 'text-slate-900',
  },
  Y: {
    name: 'Yellow',
    nameBn: 'হলুদ',
    hex: '#FACC15',
    bgClass: 'bg-yellow-400',
    borderClass: 'border-yellow-500',
    textClass: 'text-slate-950',
  },
  R: {
    name: 'Red',
    nameBn: 'লাল',
    hex: '#EF4444',
    bgClass: 'bg-red-500',
    borderClass: 'border-red-600',
    textClass: 'text-white',
  },
  O: {
    name: 'Orange',
    nameBn: 'কমলা',
    hex: '#F97316',
    bgClass: 'bg-orange-500',
    borderClass: 'border-orange-600',
    textClass: 'text-white',
  },
  G: {
    name: 'Green',
    nameBn: 'সবুজ',
    hex: '#16A34A',
    bgClass: 'bg-green-600',
    borderClass: 'border-green-700',
    textClass: 'text-white',
  },
  B: {
    name: 'Blue',
    nameBn: 'নীল',
    hex: '#2563EB',
    bgClass: 'bg-blue-600',
    borderClass: 'border-blue-700',
    textClass: 'text-white',
  },
};

export const FACE_NAMES_EN: Record<FaceName, string> = {
  U: 'Up (White)',
  R: 'Right (Red)',
  F: 'Front (Green)',
  D: 'Down (Yellow)',
  L: 'Left (Orange)',
  B: 'Back (Blue)',
};

export const FACE_NAMES_BN: Record<FaceName, string> = {
  U: 'উপর (সাদা)',
  R: 'ডান (লাল)',
  F: 'সামনে (সবুজ)',
  D: 'নিচ (হলুদ)',
  L: 'বাম (কমলা)',
  B: 'পেছন (নীল)',
};

export function createSolvedState(size: CubeSize): CubeState {
  const count = size * size;
  return {
    U: Array<StickerColor>(count).fill('W'),
    R: Array<StickerColor>(count).fill('R'),
    F: Array<StickerColor>(count).fill('G'),
    D: Array<StickerColor>(count).fill('Y'),
    L: Array<StickerColor>(count).fill('O'),
    B: Array<StickerColor>(count).fill('B'),
  };
}

export function createBlankEditableState(
  size: CubeSize,
  keepCenters = false
): EditableCubeState {
  const count = size * size;
  const mid = Math.floor(count / 2);
  const isOdd = size === 3 || size === 5;
  const makeFace = (f: FaceName): EditableStickerColor[] => {
    const arr = Array<EditableStickerColor>(count).fill(null);
    if (keepCenters && isOdd) arr[mid] = SOLVED_FACE_COLOR[f];
    return arr;
  };
  return {
    U: makeFace('U'),
    R: makeFace('R'),
    F: makeFace('F'),
    D: makeFace('D'),
    L: makeFace('L'),
    B: makeFace('B'),
  };
}

export function cloneEditableState(state: EditableCubeState): EditableCubeState {
  return {
    U: [...state.U],
    R: [...state.R],
    F: [...state.F],
    D: [...state.D],
    L: [...state.L],
    B: [...state.B],
  };
}

export function isEditableComplete(state: EditableCubeState): state is CubeState {
  return FACES.every((f) => state[f].every((c) => c !== null));
}

export type StickerRole =
  | 'center'
  | 't_center'
  | 'x_center'
  | 'center4'
  | 'edge'
  | 'wing'
  | 'corner';

export const ROLE_MAX_PER_COLOR: Record<StickerRole, number> = {
  center: 1,
  t_center: 4,
  x_center: 4,
  center4: 4,
  edge: 4,
  wing: 8,
  corner: 4,
};

export const ROLE_META: Record<StickerRole, { en: string; bn: string }> = {
  center: { en: 'Center', bn: 'সেন্টার (মাঝের)' },
  t_center: { en: 'T-Center', bn: 'টি-সেন্টার' },
  x_center: { en: 'X-Center', bn: 'এক্স-সেন্টার' },
  center4: { en: 'Center', bn: 'সেন্টার' },
  edge: { en: 'Edge', bn: 'এজ (মাঝ)' },
  wing: { en: 'Wing Edge', bn: 'উইং এজ' },
  corner: { en: 'Corner', bn: 'কর্নার' },
};

export function getStickerRole(size: CubeSize, index: number): StickerRole {
  const row = Math.floor(index / size);
  const col = index % size;
  const last = size - 1;
  const onRowEdge = row === 0 || row === last;
  const onColEdge = col === 0 || col === last;

  if (onRowEdge && onColEdge) return 'corner';

  const mid = Math.floor(size / 2);
  if (onRowEdge || onColEdge) {
    if (size % 2 === 1 && (row === mid || col === mid)) {
      return 'edge';
    }
    return 'wing';
  }

  // Interior center piece
  if (size === 3) return 'center';
  if (size === 4) return 'center4';
  // size === 5
  if (row === mid && col === mid) return 'center';
  if (row === mid || col === mid) return 't_center';
  return 'x_center';
}

export function getRolesForSize(size: CubeSize): StickerRole[] {
  if (size === 2) return ['corner'];
  if (size === 3) return ['center', 'edge', 'corner'];
  if (size === 4) return ['center4', 'wing', 'corner'];
  return ['center', 't_center', 'x_center', 'edge', 'wing', 'corner'];
}

export function countColorInRole(
  state: EditableCubeState | CubeState,
  size: CubeSize,
  color: StickerColor,
  role: StickerRole
): number {
  let count = 0;
  const total = size * size;
  for (const f of FACES) {
    for (let idx = 0; idx < total; idx++) {
      if (state[f][idx] === color && getStickerRole(size, idx) === role) {
        count++;
      }
    }
  }
  return count;
}

export function cloneCubeState(state: CubeState): CubeState {
  return {
    U: [...state.U],
    R: [...state.R],
    F: [...state.F],
    D: [...state.D],
    L: [...state.L],
    B: [...state.B],
  };
}

export function isCubeSolved(state: CubeState, size: CubeSize): boolean {
  const expected = size * size;
  for (const face of FACES) {
    const stickers = state[face];
    if (stickers.length !== expected) return false;
    const first = stickers[0];
    for (let i = 1; i < expected; i++) {
      if (stickers[i] !== first) return false;
    }
  }
  // Ensure all 6 faces are distinct colors (for 2x2..5x5 solved means each face uniform & 6 colors)
  const faceColors = new Set(FACES.map((f) => state[f][0]));
  return faceColors.size === 6;
}

export function isStandardSolvedOrientation(state: CubeState, size: CubeSize): boolean {
  const expected = size * size;
  for (const face of FACES) {
    const target = SOLVED_FACE_COLOR[face];
    if (state[face].length !== expected) return false;
    for (let i = 0; i < expected; i++) {
      if (state[face][i] !== target) return false;
    }
  }
  return true;
}

export interface StickerCoord {
  face: FaceName;
  index: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

function coordVal(idx: number, size: CubeSize): number {
  return 2 * idx - (size - 1);
}

/**
 * Maps every sticker (face, row*size + col) to exact 3D integer coordinates
 * in doubled-grid space [-(size-1) .. +(size-1)] and face normal.
 */
export function getStickerCoords(size: CubeSize): StickerCoord[] {
  const max = size - 1;
  const coords: StickerCoord[] = [];

  for (const face of FACES) {
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const index = row * size + col;
        let x = 0,
          y = 0,
          z = 0,
          nx = 0,
          ny = 0,
          nz = 0;

        switch (face) {
          case 'U':
            nx = 0;
            ny = 1;
            nz = 0;
            y = max;
            x = coordVal(col, size);
            z = coordVal(row, size);
            break;
          case 'D':
            nx = 0;
            ny = -1;
            nz = 0;
            y = -max;
            x = coordVal(col, size);
            z = -coordVal(row, size);
            break;
          case 'F':
            nx = 0;
            ny = 0;
            nz = 1;
            z = max;
            x = coordVal(col, size);
            y = -coordVal(row, size);
            break;
          case 'B':
            nx = 0;
            ny = 0;
            nz = -1;
            z = -max;
            x = -coordVal(col, size);
            y = -coordVal(row, size);
            break;
          case 'R':
            nx = 1;
            ny = 0;
            nz = 0;
            x = max;
            z = -coordVal(col, size);
            y = -coordVal(row, size);
            break;
          case 'L':
            nx = -1;
            ny = 0;
            nz = 0;
            x = -max;
            z = coordVal(col, size);
            y = -coordVal(row, size);
            break;
        }

        coords.push({ face, index, x, y, z, nx, ny, nz });
      }
    }
  }

  return coords;
}

export interface ParsedMove {
  notation: string;
  axis: 'x' | 'y' | 'z';
  /** Right-hand rule sign: +1 = +90deg, -1 = -90deg */
  direction: 1 | -1;
  /** Number of 90-degree quarter turns in `direction` (1 or 2) */
  turns: 1 | 2;
  /** Layer indices in doubled-grid coordinates that rotate */
  layers: number[];
  /** Primary face or rotation symbol for UI display */
  baseFace: FaceName | 'M' | 'E' | 'S' | 'x' | 'y' | 'z';
  isWide: boolean;
  isSlice: boolean;
  isRotation: boolean;
}

function getAllLayers(size: CubeSize): number[] {
  const res: number[] = [];
  for (let i = 0; i < size; i++) {
    res.push(coordVal(i, size));
  }
  return res;
}

/**
 * Parses standard WCA/SiGN notation across 2x2..5x5:
 * Outer: U, R, F, D, L, B
 * Wide: Uw, Rw, Fw, Dw, Lw, Bw (or lowercase u, r, f, d, l, b), 3Uw..3Bw
 * Inner slices: 2U, 2R, 2F, 2D, 2L, 2B, M, E, S
 * Cube rotations: x, y, z
 * Modifiers: '', "'", '2'
 */
export function parseMove(rawNotation: string, size: CubeSize): ParsedMove | null {
  const notation = rawNotation.trim();
  if (!notation) return null;

  let rest = notation;
  let turns: 1 | 2 = 1;
  let prime = false;

  if (rest.endsWith('2')) {
    turns = 2;
    rest = rest.slice(0, -1);
  } else if (rest.endsWith("'")) {
    prime = true;
    rest = rest.slice(0, -1);
  }

  const allLayers = getAllLayers(size); // sorted ascending: [-max ... +max]

  // Whole cube rotations
  if (rest === 'x' || rest === 'y' || rest === 'z') {
    const axis = rest;
    // x follows R (-1), y follows U (-1), z follows F (-1)
    const baseDir: 1 | -1 = -1;
    const direction: 1 | -1 = prime ? ((baseDir * -1) as 1 | -1) : baseDir;
    return {
      notation,
      axis,
      direction,
      turns,
      layers: allLayers,
      baseFace: rest,
      isWide: false,
      isSlice: false,
      isRotation: true,
    };
  }

  // Middle slices M, E, S (valid for odd cubes 3x3, 5x5)
  if (rest === 'M' || rest === 'E' || rest === 'S') {
    if (size % 2 === 0) return null;
    const midLayer = 0;
    const axis: 'x' | 'y' | 'z' = rest === 'M' ? 'x' : rest === 'E' ? 'y' : 'z';
    // M follows L (+1), E follows D (+1), S follows F (-1)
    const baseDir: 1 | -1 = rest === 'S' ? -1 : 1;
    const direction: 1 | -1 = prime ? ((baseDir * -1) as 1 | -1) : baseDir;
    return {
      notation,
      axis,
      direction,
      turns,
      layers: [midLayer],
      baseFace: rest,
      isWide: false,
      isSlice: true,
      isRotation: false,
    };
  }

  // Match prefix number, face letter, and optional 'w'
  const match = rest.match(/^(\d*)([URFDLBurfdlb])(w?)$/);
  if (!match) return null;

  const prefixStr = match[1];
  const rawFace = match[2];
  const hasW = match[3] === 'w';
  const isLower = rawFace !== rawFace.toUpperCase();
  const face = rawFace.toUpperCase() as FaceName;
  const isWide = hasW || isLower;

  const axisMap: Record<FaceName, 'x' | 'y' | 'z'> = {
    R: 'x',
    L: 'x',
    U: 'y',
    D: 'y',
    F: 'z',
    B: 'z',
  };

  // Clockwise direction when looking at face:
  // Positive faces (R, U, F) -> -1; Negative faces (L, D, B) -> +1
  const positiveFace = face === 'R' || face === 'U' || face === 'F';
  const baseDir: 1 | -1 = positiveFace ? -1 : 1;
  const direction: 1 | -1 = prime ? ((baseDir * -1) as 1 | -1) : baseDir;
  const axis = axisMap[face];

  let layers: number[] = [];
  let isSlice = false;

  if (isWide) {
    const depth = prefixStr ? parseInt(prefixStr, 10) : 2;
    if (depth < 1 || depth > size) return null;
    if (positiveFace) {
      layers = allLayers.slice(size - depth);
    } else {
      layers = allLayers.slice(0, depth);
    }
  } else if (prefixStr) {
    // Inner slice e.g. 2R, 2U (1-indexed from the face)
    const sliceIdx = parseInt(prefixStr, 10);
    if (sliceIdx < 1 || sliceIdx > size) return null;
    isSlice = sliceIdx > 1;
    const layer = positiveFace ? allLayers[size - sliceIdx] : allLayers[sliceIdx - 1];
    layers = [layer];
  } else {
    // Standard outer turn
    layers = [positiveFace ? allLayers[size - 1] : allLayers[0]];
  }

  return {
    notation,
    axis,
    direction,
    turns,
    layers,
    baseFace: face,
    isWide,
    isSlice,
    isRotation: false,
  };
}

function rotatePoint90(
  x: number,
  y: number,
  z: number,
  axis: 'x' | 'y' | 'z',
  dir: 1 | -1
): [number, number, number] {
  if (axis === 'x') {
    // +90 around X: (x, -z, y); -90 around X: (x, z, -y)
    return dir === 1 ? [x, -z, y] : [x, z, -y];
  }
  if (axis === 'y') {
    // +90 around Y: (z, y, -x); -90 around Y: (-z, y, x)
    return dir === 1 ? [z, y, -x] : [-z, y, x];
  }
  // axis === 'z'
  // +90 around Z: (-y, x, z); -90 around Z: (y, -x, z)
  return dir === 1 ? [-y, x, z] : [y, -x, z];
}

// Cache permutation maps per (size, notation) for ultra-fast move application
const permCache = new Map<string, Uint16Array>();

function buildMovePermutation(notation: string, size: CubeSize): Uint16Array | null {
  const key = `${size}:${notation}`;
  const cached = permCache.get(key);
  if (cached) return cached;

  const parsed = parseMove(notation, size);
  if (!parsed) return null;

  const coords = getStickerCoords(size);
  const perFace = size * size;
  const total = 6 * perFace;

  const faceOffset: Record<FaceName, number> = {
    U: 0,
    R: perFace,
    F: 2 * perFace,
    D: 3 * perFace,
    L: 4 * perFace,
    B: 5 * perFace,
  };

  // Lookup key from (x, y, z, nx, ny, nz) -> flat sticker index
  const posToIdx = new Map<string, number>();
  for (const c of coords) {
    const flatIdx = faceOffset[c.face] + c.index;
    posToIdx.set(`${c.x},${c.y},${c.z},${c.nx},${c.ny},${c.nz}`, flatIdx);
  }

  const layerSet = new Set(parsed.layers);
  const perm = new Uint16Array(total);
  for (let i = 0; i < total; i++) perm[i] = i;

  for (const c of coords) {
    const coordOnAxis = parsed.axis === 'x' ? c.x : parsed.axis === 'y' ? c.y : c.z;
    if (!layerSet.has(coordOnAxis)) continue;

    let rx = c.x,
      ry = c.y,
      rz = c.z;
    let rnx = c.nx,
      rny = c.ny,
      rnz = c.nz;

    for (let t = 0; t < parsed.turns; t++) {
      [rx, ry, rz] = rotatePoint90(rx, ry, rz, parsed.axis, parsed.direction);
      [rnx, rny, rnz] = rotatePoint90(rnx, rny, rnz, parsed.axis, parsed.direction);
    }

    const srcIdx = faceOffset[c.face] + c.index;
    const dstIdx = posToIdx.get(`${rx},${ry},${rz},${rnx},${rny},${rnz}`);
    if (dstIdx === undefined) {
      throw new Error(`Invalid rotation mapping for ${notation} on size ${size}`);
    }
    perm[dstIdx] = srcIdx; // dstIdx receives color from srcIdx
  }

  permCache.set(key, perm);
  return perm;
}

export function applyMove(state: CubeState, notation: string, size: CubeSize): CubeState {
  const perm = buildMovePermutation(notation, size);
  if (!perm) return cloneCubeState(state);

  const perFace = size * size;
  const flat: StickerColor[] = [
    ...state.U,
    ...state.R,
    ...state.F,
    ...state.D,
    ...state.L,
    ...state.B,
  ];
  const next = new Array<StickerColor>(6 * perFace);
  for (let i = 0; i < next.length; i++) {
    next[i] = flat[perm[i]];
  }

  return {
    U: next.slice(0, perFace),
    R: next.slice(perFace, 2 * perFace),
    F: next.slice(2 * perFace, 3 * perFace),
    D: next.slice(3 * perFace, 4 * perFace),
    L: next.slice(4 * perFace, 5 * perFace),
    B: next.slice(5 * perFace, 6 * perFace),
  };
}

export function applyMoves(state: CubeState, moves: string | string[], size: CubeSize): CubeState {
  const list = Array.isArray(moves)
    ? moves
    : moves
        .trim()
        .split(/\s+/)
        .filter(Boolean);
  let cur = cloneCubeState(state);
  for (const m of list) {
    cur = applyMove(cur, m, size);
  }
  return cur;
}

export function invertMove(notation: string): string {
  const m = notation.trim();
  if (!m) return m;
  if (m.endsWith('2')) return m;
  if (m.endsWith("'")) return m.slice(0, -1);
  return `${m}'`;
}

export function invertMoves(moves: string[]): string[] {
  return [...moves].reverse().map(invertMove);
}

/**
 * Generates a WCA-style random scramble sequence for any cube size (2..5)
 * avoiding consecutive moves on the same face or redundant parallel axes.
 */
export function generateScramble(size: CubeSize, length?: number): string[] {
  const defaultLengths: Record<CubeSize, number> = {
    2: 11,
    3: 20,
    4: 40,
    5: 60,
  };
  const targetLen = length ?? defaultLengths[size];

  const outerFaces: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  const wideFaces = ['Uw', 'Rw', 'Fw'];
  const suffixes = ['', "'", '2'];

  const movePool: { move: string; axis: 'x' | 'y' | 'z'; group: string }[] = [];

  for (const f of outerFaces) {
    if (size === 2 && (f === 'L' || f === 'D' || f === 'B')) continue; // standard 2x2 uses U, R, F
    const axis = f === 'R' || f === 'L' ? 'x' : f === 'U' || f === 'D' ? 'y' : 'z';
    movePool.push({ move: f, axis, group: f });
  }

  if (size >= 4) {
    for (const wf of wideFaces) {
      const base = wf[0] as FaceName;
      const axis = base === 'R' ? 'x' : base === 'U' ? 'y' : 'z';
      movePool.push({ move: wf, axis, group: wf });
    }
  }

  const result: string[] = [];
  let prevGroup = '';
  let prevAxis = '';
  let prevPrevAxis = '';

  while (result.length < targetLen) {
    const candidate = movePool[Math.floor(Math.random() * movePool.length)];
    if (candidate.group === prevGroup) continue;
    // Prevent A B A' redundant same-axis sequences like R L R'
    if (candidate.axis === prevAxis && candidate.axis === prevPrevAxis) continue;

    const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
    result.push(`${candidate.move}${suffix}`);

    prevPrevAxis = prevAxis;
    prevAxis = candidate.axis;
    prevGroup = candidate.group;
  }

  return result;
}

export function statesEqual(a: CubeState, b: CubeState): boolean {
  for (const face of FACES) {
    if (a[face].length !== b[face].length) return false;
    for (let i = 0; i < a[face].length; i++) {
      if (a[face][i] !== b[face][i]) return false;
    }
  }
  return true;
}

export function getMoveDescription(
  notation: string,
  lang: 'en' | 'bn'
): string {
  const trimmed = notation.trim();
  const isDouble = trimmed.endsWith('2');
  const isPrime = trimmed.endsWith("'");
  const base = isDouble || isPrime ? trimmed.slice(0, -1) : trimmed;

  const faceLabelsEn: Record<string, string> = {
    U: 'Top face',
    D: 'Bottom face',
    R: 'Right face',
    L: 'Left face',
    F: 'Front face',
    B: 'Back face',
    Uw: 'Top 2 layers',
    Dw: 'Bottom 2 layers',
    Rw: 'Right 2 layers',
    Lw: 'Left 2 layers',
    Fw: 'Front 2 layers',
    Bw: 'Back 2 layers',
    '2U': 'Top inner slice',
    '2D': 'Bottom inner slice',
    '2R': 'Right inner slice',
    '2L': 'Left inner slice',
    '2F': 'Front inner slice',
    '2B': 'Back inner slice',
    M: 'Middle vertical slice',
    E: 'Horizontal equator slice',
    S: 'Standing front slice',
    x: 'Whole cube (upward)',
    y: 'Whole cube (horizontally)',
    z: 'Whole cube (front tilt)',
  };

  const faceLabelsBn: Record<string, string> = {
    U: 'উপরের দিক',
    D: 'নিচের দিক',
    R: 'ডান দিক',
    L: 'বাম দিক',
    F: 'সামনের দিক',
    B: 'পেছনের দিক',
    Uw: 'উপরের ২টি স্তর',
    Dw: 'নিচের ২টি স্তর',
    Rw: 'ডানের ২টি স্তর',
    Lw: 'বামের ২টি স্তর',
    Fw: 'সামনের ২টি স্তর',
    Bw: 'পেছনের ২টি স্তর',
    '2U': 'উপরের ভেতরের স্লাইস',
    '2D': 'নিচের ভেতরের স্লাইস',
    '2R': 'ডানের ভেতরের স্লাইস',
    '2L': 'বামের ভেতরের স্লাইস',
    '2F': 'সামনের ভেতরের স্লাইস',
    '2B': 'পেছনের ভেতরের স্লাইস',
    M: 'মাঝের উল্লম্ব স্লাইস',
    E: 'মাঝের আনুভূমিক স্লাইস',
    S: 'মাঝের সামনের স্লাইস',
    x: 'পুরো কিউব (উপরের দিকে)',
    y: 'পুরো কিউব (ডান-বামে)',
    z: 'পুরো কিউব (সামনের অক্ষে)',
  };

  const target =
    (lang === 'bn' ? faceLabelsBn[base] : faceLabelsEn[base]) || base;

  if (lang === 'bn') {
    if (isDouble) return `${target} ১৮০° (দুইবার) ঘোরান`;
    if (isPrime) return `${target} ঘড়ির কাঁটার বিপরীতে ৯০° ঘোরান`;
    return `${target} ঘড়ির কাঁটার দিকে ৯০° ঘোরান`;
  }

  if (isDouble) return `Turn ${target} 180°`;
  if (isPrime) return `Turn ${target} 90° counter-clockwise`;
  return `Turn ${target} 90° clockwise`;
}
