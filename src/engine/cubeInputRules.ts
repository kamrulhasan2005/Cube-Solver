import {
  CubeSize,
  EditableCubeState,
  FaceName,
  StickerColor,
} from '../types/cube';
import {
  COLOR_META,
  countColorInRole,
  FACES,
  getStickerCoords,
  getStickerRole,
  ROLE_MAX_PER_COLOR,
  ROLE_META,
  StickerCoord,
  StickerRole,
} from './cubeState';

const OPPOSITE_COLOR: Record<StickerColor, StickerColor> = {
  W: 'Y',
  Y: 'W',
  R: 'O',
  O: 'R',
  G: 'B',
  B: 'G',
};

const OPPOSITE_FACE: Record<FaceName, FaceName> = {
  U: 'D',
  D: 'U',
  R: 'L',
  L: 'R',
  F: 'B',
  B: 'F',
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

export interface PlacementRuleResult {
  allowed: boolean;
  reasonEn?: string;
  reasonBn?: string;
  role: StickerRole;
}

interface CubieTopology {
  byFaceIndex: Map<string, StickerCoord>;
  byPos: Map<string, StickerCoord[]>;
  corners: StickerCoord[][]; // each sorted clockwise [s0, s1, s2]
  middleEdges: StickerCoord[][];
  wingEdges: { first: StickerCoord; second: StickerCoord }[];
}

const topologyCache = new Map<CubeSize, CubieTopology>();

function getTopology(size: CubeSize): CubieTopology {
  const cached = topologyCache.get(size);
  if (cached) return cached;

  const coords = getStickerCoords(size);
  const byFaceIndex = new Map<string, StickerCoord>();
  const byPos = new Map<string, StickerCoord[]>();
  const max = size - 1;

  for (const c of coords) {
    byFaceIndex.set(`${c.face}:${c.index}`, c);
    const k = `${c.x},${c.y},${c.z}`;
    const arr = byPos.get(k) ?? [];
    arr.push(c);
    byPos.set(k, arr);
  }

  const corners: StickerCoord[][] = [];
  const middleEdges: StickerCoord[][] = [];
  const wingEdges: { first: StickerCoord; second: StickerCoord }[] = [];

  for (const [, group] of byPos) {
    if (group.length === 3) {
      const s0 = group.find((s) => s.ny !== 0)!;
      const others = group.filter((s) => s !== s0);
      const n0: [number, number, number] = [s0.nx, s0.ny, s0.nz];
      const n1: [number, number, number] = [others[0].nx, others[0].ny, others[0].nz];
      const pos: [number, number, number] = [s0.x, s0.y, s0.z];
      const s1 = dot(cross(n0, n1), pos) < 0 ? others[0] : others[1];
      const s2 = s1 === others[0] ? others[1] : others[0];
      corners.push([s0, s1, s2]);
    } else if (group.length === 2) {
      const c = group[0];
      const isMiddle = (c.x === 0 ? 1 : 0) + (c.y === 0 ? 1 : 0) + (c.z === 0 ? 1 : 0) === 1;
      if (isMiddle) {
        middleEdges.push(group);
      } else {
        const s0 = group[0];
        const s1 = group[1];
        const toMid: [number, number, number] = [
          Math.abs(s0.x) !== max ? -s0.x : 0,
          Math.abs(s0.y) !== max ? -s0.y : 0,
          Math.abs(s0.z) !== max ? -s0.z : 0,
        ];
        const cp = cross([s0.nx, s0.ny, s0.nz], [s1.nx, s1.ny, s1.nz]);
        const first = dot(cp, toMid) > 0 ? s0 : s1;
        const second = first === s0 ? s1 : s0;
        wingEdges.push({ first, second });
      }
    }
  }

  const topo: CubieTopology = { byFaceIndex, byPos, corners, middleEdges, wingEdges };
  topologyCache.set(size, topo);
  return topo;
}

/**
 * Checks in real time whether painting `color` at `(face, index)` is physically possible
 * on a real N×N×N Rubik's cube (by piece-type limits, same-cubie constraints, chirality,
 * fixed-center rules, and piece uniqueness).
 */
export function canPlaceSticker(
  state: EditableCubeState,
  size: CubeSize,
  face: FaceName,
  index: number,
  color: StickerColor
): PlacementRuleResult {
  const role = getStickerRole(size, index);
  if (state[face][index] === color) {
    return { allowed: true, role };
  }

  const colorEn = COLOR_META[color].name;
  const colorBn = COLOR_META[color].nameBn;

  // 1. Per-piece-type count limit per color
  const maxInRole = ROLE_MAX_PER_COLOR[role];
  const currentInRole = countColorInRole(state, size, color, role);
  if (currentInRole >= maxInRole) {
    return {
      allowed: false,
      role,
      reasonEn: `${colorEn} already has ${currentInRole}/${maxInRole} ${ROLE_META[role].en} stickers.`,
      reasonBn: `${colorBn} রঙ ইতোমধ্যেই ${currentInRole}/${maxInRole}টি ${ROLE_META[role].bn}-এ দেওয়া হয়েছে।`,
    };
  }

  // 2. Fixed center layout rules (3x3 and 5x5)
  if (role === 'center') {
    const midIdx = Math.floor((size * size) / 2);
    const oppFace = OPPOSITE_FACE[face];
    const oppCenter = state[oppFace][midIdx];
    if (oppCenter !== null && OPPOSITE_COLOR[oppCenter] !== color) {
      return {
        allowed: false,
        role,
        reasonEn: `Impossible center: opposite face ${oppFace} is ${COLOR_META[oppCenter].name}, so ${face} center must be ${COLOR_META[OPPOSITE_COLOR[oppCenter]].name}.`,
        reasonBn: `অসম্ভব সেন্টার: বিপরীত দিক ${oppFace}-তে ${COLOR_META[oppCenter].nameBn} আছে, তাই ${face} সেন্টারে ${COLOR_META[OPPOSITE_COLOR[oppCenter]].nameBn} হতে হবে।`,
      };
    }

    for (const adj of FACES) {
      if (adj === face || adj === oppFace) continue;
      const adjCenter = state[adj][midIdx];
      if (adjCenter !== null && OPPOSITE_COLOR[adjCenter] === color) {
        return {
          allowed: false,
          role,
          reasonEn: `Impossible center: ${colorEn} cannot be adjacent to ${COLOR_META[adjCenter].name} (${adj} center).`,
          reasonBn: `অসম্ভব সেন্টার: ${colorBn} এবং ${COLOR_META[adjCenter].nameBn} বিপরীত রঙ, তাই পাশাপাশি সেন্টারে বসতে পারবে না।`,
        };
      }
    }

    // Check chirality if U/D, F/B, R/L axes are all represented after this placement
    const axisColor = (posF: FaceName, negF: FaceName): StickerColor | null => {
      const p = posF === face ? color : state[posF][midIdx];
      if (p !== null) return p;
      const n = negF === face ? color : state[negF][midIdx];
      if (n !== null) return OPPOSITE_COLOR[n];
      return null;
    };
    const uCol = axisColor('U', 'D');
    const rCol = axisColor('R', 'L');
    const fCol = axisColor('F', 'B');
    if (uCol && rCol && fCol) {
      const cp = cross(COLOR_AXIS_VEC[fCol], COLOR_AXIS_VEC[rCol]);
      const uv = COLOR_AXIS_VEC[uCol];
      if (cp[0] !== uv[0] || cp[1] !== uv[1] || cp[2] !== uv[2]) {
        return {
          allowed: false,
          role,
          reasonEn: `Mirrored center layout! ${colorEn} here violates real cube orientation.`,
          reasonBn: `উল্টো/মিররড সেন্টার! এখানে ${colorBn} বসালে কিউবের দিকনির্দেশনা অসম্ভব হয়ে যাবে।`,
        };
      }
    }
  }

  // 3. Same-cubie physical constraints (no duplicate or opposite colors on the same piece)
  const topo = getTopology(size);
  const targetCoord = topo.byFaceIndex.get(`${face}:${index}`);
  if (!targetCoord) return { allowed: true, role };

  const cubieStickers = topo.byPos.get(`${targetCoord.x},${targetCoord.y},${targetCoord.z}`) ?? [];
  const otherStickers = cubieStickers.filter(
    (s) => !(s.face === face && s.index === index)
  );

  for (const other of otherStickers) {
    const otherColor = state[other.face][other.index];
    if (otherColor === null) continue;

    if (otherColor === color) {
      return {
        allowed: false,
        role,
        reasonEn: `Impossible piece: ${colorEn} is already on another side of this same ${ROLE_META[role].en.toLowerCase()} piece.`,
        reasonBn: `অসম্ভব গুটি: একই ${ROLE_META[role].bn} পিসের অন্য দিকে ইতোমধ্যেই ${colorBn} রঙ আছে।`,
      };
    }

    if (OPPOSITE_COLOR[otherColor] === color) {
      return {
        allowed: false,
        role,
        reasonEn: `Impossible piece: ${colorEn} and ${COLOR_META[otherColor].name} are opposite colors and can never be on the same piece.`,
        reasonBn: `অসম্ভব গুটি: ${colorBn} ও ${COLOR_META[otherColor].nameBn} বিপরীত রঙ — কখনোই একই পিসে থাকতে পারে না।`,
      };
    }
  }

  // 4. Corner chirality & uniqueness check (when all 3 stickers of this corner become filled)
  if (role === 'corner') {
    const cornerGroup = topo.corners.find((g) =>
      g.some((s) => s.face === face && s.index === index)
    );
    if (cornerGroup) {
      const cols = cornerGroup.map((s) =>
        s.face === face && s.index === index ? color : state[s.face][s.index]
      );
      if (cols.every((c): c is StickerColor => c !== null)) {
        // Chirality: cross(v0, v1) must equal -v2
        const cp = cross(COLOR_AXIS_VEC[cols[0]], COLOR_AXIS_VEC[cols[1]]);
        const v2 = COLOR_AXIS_VEC[cols[2]];
        if (cp[0] !== -v2[0] || cp[1] !== -v2[1] || cp[2] !== -v2[2]) {
          return {
            allowed: false,
            role,
            reasonEn: `Impossible corner orientation: (${COLOR_META[cols[0]].name}, ${COLOR_META[cols[1]].name}, ${COLOR_META[cols[2]].name}) is mirrored and cannot exist on a real cube.`,
            reasonBn: `অসম্ভব কর্নার: এই ৩টি রঙ (${COLOR_META[cols[0]].nameBn}, ${COLOR_META[cols[1]].nameBn}, ${COLOR_META[cols[2]].nameBn}) এই ক্রমে কোনো আসল কিউবে থাকতে পারে না।`,
          };
        }

        // Uniqueness: check other 7 corners
        const thisSorted = [...cols].sort().join('');
        for (const otherCorner of topo.corners) {
          if (otherCorner === cornerGroup) continue;
          const oCols = otherCorner.map((s) => state[s.face][s.index]);
          if (oCols.every((c): c is StickerColor => c !== null)) {
            if ([...oCols].sort().join('') === thisSorted) {
              return {
                allowed: false,
                role,
                reasonEn: `Duplicate corner: this ${cols.map((c) => COLOR_META[c].name).join('/')} corner already exists on the cube.`,
                reasonBn: `ডুপ্লিকেট কর্নার: এই ৩-রঙের কর্নার পিসটি ইতোমধ্যেই কিউবের অন্য জায়গায় বসানো আছে।`,
              };
            }
          }
        }
      }
    }
  }

  // 5. Middle edge uniqueness (3x3, 5x5)
  if (role === 'edge') {
    const edgeGroup = topo.middleEdges.find((g) =>
      g.some((s) => s.face === face && s.index === index)
    );
    if (edgeGroup) {
      const cols = edgeGroup.map((s) =>
        s.face === face && s.index === index ? color : state[s.face][s.index]
      );
      if (cols.every((c): c is StickerColor => c !== null)) {
        const thisPair = [...cols].sort().join('');
        for (const otherEdge of topo.middleEdges) {
          if (otherEdge === edgeGroup) continue;
          const oCols = otherEdge.map((s) => state[s.face][s.index]);
          if (oCols.every((c): c is StickerColor => c !== null)) {
            if ([...oCols].sort().join('') === thisPair) {
              return {
                allowed: false,
                role,
                reasonEn: `Duplicate edge: this ${COLOR_META[cols[0]].name}/${COLOR_META[cols[1]].name} edge is already placed elsewhere.`,
                reasonBn: `ডুপ্লিকেট এজ: ${COLOR_META[cols[0]].nameBn}/${COLOR_META[cols[1]].nameBn} এজ পিসটি ইতোমধ্যেই অন্য জায়গায় বসানো আছে।`,
              };
            }
          }
        }
      }
    }
  }

  // 6. Directed wing edge uniqueness (4x4, 5x5)
  if (role === 'wing') {
    const wingGroup = topo.wingEdges.find(
      (w) =>
        (w.first.face === face && w.first.index === index) ||
        (w.second.face === face && w.second.index === index)
    );
    if (wingGroup) {
      const c1 =
        wingGroup.first.face === face && wingGroup.first.index === index
          ? color
          : state[wingGroup.first.face][wingGroup.first.index];
      const c2 =
        wingGroup.second.face === face && wingGroup.second.index === index
          ? color
          : state[wingGroup.second.face][wingGroup.second.index];

      if (c1 !== null && c2 !== null) {
        const dirKey = `${c1}${c2}`;
        for (const ow of topo.wingEdges) {
          if (ow === wingGroup) continue;
          const oc1 = state[ow.first.face][ow.first.index];
          const oc2 = state[ow.second.face][ow.second.index];
          if (oc1 !== null && oc2 !== null && `${oc1}${oc2}` === dirKey) {
            return {
              allowed: false,
              role,
              reasonEn: `Duplicate wing edge (${COLOR_META[c1].name} → ${COLOR_META[c2].name}) already exists elsewhere.`,
              reasonBn: `ডুপ্লিকেট উইং এজ: (${COLOR_META[c1].nameBn} → ${COLOR_META[c2].nameBn}) পিসটি ইতোমধ্যেই অন্য জায়গায় আছে।`,
            };
          }
        }
      }
    }
  }

  return { allowed: true, role };
}
