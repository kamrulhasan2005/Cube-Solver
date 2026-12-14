import { CubeSize, CubeState, SolutionMove, SolutionPriority, SolverMode } from '../../types/cube';
import { getMoveDescription } from '../cubeState';

export interface RawMoveStep {
  notation: string;
  stage: string;
  stageBn: string;
}

export interface SolverEngineInput {
  state: CubeState;
  size: CubeSize;
  mode: SolverMode;
  priority: SolutionPriority;
}

export function buildSolutionMoves(rawSteps: RawMoveStep[]): SolutionMove[] {
  return rawSteps.map((step) => ({
    notation: step.notation,
    stage: step.stage,
    stageBn: step.stageBn,
    description: getMoveDescription(step.notation, 'en'),
    descriptionBn: getMoveDescription(step.notation, 'bn'),
  }));
}

/**
 * Simplifies redundant consecutive turns on the exact same base move
 * (e.g., U + U -> U2, R + R' -> nothing, U2 + U -> U') while preserving stage tags.
 */
export function simplifyRawSteps(steps: RawMoveStep[]): RawMoveStep[] {
  const stack: RawMoveStep[] = [];

  const parseBase = (m: string): { base: string; quarter: number } | null => {
    const t = m.trim();
    if (!t) return null;
    if (t.endsWith('2')) return { base: t.slice(0, -1), quarter: 2 };
    if (t.endsWith("'")) return { base: t.slice(0, -1), quarter: 3 };
    return { base: t, quarter: 1 };
  };

  const formatMove = (base: string, quarter: number): string | null => {
    const q = ((quarter % 4) + 4) % 4;
    if (q === 0) return null;
    if (q === 1) return base;
    if (q === 2) return `${base}2`;
    return `${base}'`;
  };

  for (const step of steps) {
    const cur = parseBase(step.notation);
    if (!cur) continue;

    if (stack.length > 0) {
      const prev = parseBase(stack[stack.length - 1].notation);
      if (prev && prev.base === cur.base) {
        const combined = formatMove(cur.base, prev.quarter + cur.quarter);
        stack.pop();
        if (combined) {
          stack.push({
            notation: combined,
            stage: step.stage,
            stageBn: step.stageBn,
          });
        }
        continue;
      }
    }

    stack.push(step);
  }

  return stack;
}
