import {
  CubeSize,
  CubeState,
  SolutionPriority,
  SolutionResult,
  SolverMode,
} from '../../types/cube';
import { applyMoves, isCubeSolved } from '../cubeState';
import { validateCubeState } from '../cubeValidation';
import { solve2x2 } from './solver2x2';
import { solve3x3 } from './solver3x3';
import { solve4x4 } from './solver4x4';
import { solve5x5 } from './solver5x5';
import { buildSolutionMoves, RawMoveStep } from './solverTypes';

function resolveEffectiveMode(size: CubeSize, mode: SolverMode, priority: SolutionPriority): SolverMode {
  if (mode !== 'auto') return mode;
  // Auto selects efficient algorithms for Fewest Moves or larger cubes, and beginner-friendly on 2x2 if already short
  if (priority === 'fewest' || size >= 3) return 'advanced';
  return 'advanced';
}

function runSolverForSize(
  state: CubeState,
  size: CubeSize,
  mode: SolverMode,
  priority: SolutionPriority
): {
  steps: RawMoveStep[];
  algorithmName: string;
  algorithmNameBn: string;
  isOptimalGuaranteed: boolean;
} {
  switch (size) {
    case 2:
      return solve2x2(state, mode, priority);
    case 3:
      return solve3x3(state, mode, priority);
    case 4:
      return solve4x4(state, mode, priority);
    case 5:
      return solve5x5(state, mode, priority);
  }
}

function estimateDifficulty(size: CubeSize, moveCount: number): SolutionResult['estimatedDifficulty'] {
  if (moveCount === 0) return 'Easy';
  if (size === 2) return moveCount <= 8 ? 'Easy' : 'Medium';
  if (size === 3) return moveCount <= 22 ? 'Medium' : moveCount <= 45 ? 'Hard' : 'Expert';
  if (size === 4) return 'Hard';
  return 'Expert';
}

/**
 * Validates and solves any 2x2, 3x3, 4x4, or 5x5 cube state,
 * strictly verifying that applying the generated moves yields a solved cube.
 */
export function solveCube(
  state: CubeState,
  size: CubeSize,
  mode: SolverMode = 'auto',
  priority: SolutionPriority = 'fast'
): SolutionResult {
  const validation = validateCubeState(state, size);
  if (!validation.valid) {
    throw new Error(validation.errors[0] || 'Invalid cube configuration.');
  }

  const t0 = performance.now();
  const effectiveMode = resolveEffectiveMode(size, mode, priority);
  const raw = runSolverForSize(state, size, effectiveMode, priority);
  const computeTimeMs = Math.round(performance.now() - t0);

  const moves = buildSolutionMoves(raw.steps);
  const finalState = applyMoves(
    state,
    moves.map((m) => m.notation),
    size
  );
  const verified = isCubeSolved(finalState, size);

  if (!verified) {
    throw new Error(
      `Internal solver verification failed for ${size}×${size}. Please retry or switch solving mode.`
    );
  }

  // Provide an alternative comparison count when helpful (e.g., Fast vs Fewest or Beginner vs Advanced)
  let alternativeSummary: SolutionResult['alternativeSummary'];
  if (size <= 3 && !isCubeSolved(state, size)) {
    const altMode: SolverMode = effectiveMode === 'beginner' ? 'advanced' : 'beginner';
    const alt = runSolverForSize(state, size, altMode, priority);
    const altVerified = isCubeSolved(
      applyMoves(
        state,
        alt.steps.map((s) => s.notation),
        size
      ),
      size
    );
    if (altVerified) {
      alternativeSummary = {
        label: altMode === 'beginner' ? 'Beginner Method' : 'Advanced (Fewer Moves)',
        labelBn: altMode === 'beginner' ? 'বিগিনার পদ্ধতি' : 'অ্যাডভান্সড (কম চাল)',
        moveCount: alt.steps.length,
      };
    }
  }

  return {
    size,
    mode: effectiveMode,
    priority,
    algorithmName: raw.algorithmName,
    algorithmNameBn: raw.algorithmNameBn,
    moves,
    moveCount: moves.length,
    estimatedDifficulty: estimateDifficulty(size, moves.length),
    computeTimeMs,
    verified,
    isOptimalGuaranteed: raw.isOptimalGuaranteed,
    alternativeSummary,
  };
}
