import { create } from 'zustand';
import {
  AppSettings,
  AppTab,
  CubeSize,
  CubeState,
  EditableCubeState,
  EditableStickerColor,
  FaceName,
  OutputPlayerMode,
  PracticeProgress,
  SolutionPriority,
  SolutionResult,
  SolveRecord,
  SolverMode,
  ValidationResult,
} from '../types/cube';
import {
  applyMove,
  applyMoves,
  cloneCubeState,
  cloneEditableState,
  createBlankEditableState,
  createSolvedState,
  generateScramble,
  invertMove,
  isEditableComplete,
  SOLVED_FACE_COLOR,
} from '../engine/cubeState';
import { canPlaceSticker } from '../engine/cubeInputRules';
import { validateCubeState } from '../engine/cubeValidation';
import { solveCube } from '../engine/solvers/solveCube';
import {
  clearSolveHistory,
  deleteSolveRecord,
  loadPracticeProgress,
  loadSettings,
  loadSolveHistory,
  savePracticeProgress,
  saveSettings,
  saveSolveRecord,
} from '../storage/historyDb';

export interface PendingAnimation {
  id: number;
  notation: string;
}

interface AppStore {
  activeTab: AppTab;
  settingsOpen: boolean;
  cubeSize: CubeSize;
  cubeState: EditableCubeState;
  undoStack: EditableCubeState[];
  redoStack: EditableCubeState[];
  activeColor: EditableStickerColor;
  lockCenters: boolean;
  inputLimitNotice: { reasonEn: string; reasonBn: string } | null;

  solverMode: SolverMode;
  solutionPriority: SolutionPriority;
  outputMode: OutputPlayerMode;
  solution: SolutionResult | null;
  solutionInitialState: CubeState | null;
  stepIndex: number;
  stepUndoStack: number[];
  stepRedoStack: number[];
  isPlaying: boolean;
  isSolving: boolean;
  solveError: string | null;
  solveErrorBn: string | null;

  validation: ValidationResult | null;
  lastScramble: string[];
  pendingAnimation: PendingAnimation | null;
  animSeq: number;

  settings: AppSettings;
  solveHistory: SolveRecord[];
  practiceProgress: PracticeProgress;

  setActiveTab: (tab: AppTab) => void;
  setSettingsOpen: (open: boolean) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;

  setCubeSize: (size: CubeSize) => void;
  setActiveColor: (color: EditableStickerColor) => void;
  setLockCenters: (locked: boolean) => void;
  paintSticker: (face: FaceName, index: number) => void;
  applyFullState: (state: CubeState) => void;
  resetFace: (face: FaceName) => void;
  resetCube: () => void;
  clearCube: () => void;
  scrambleCube: (customMoves?: string[]) => string[];
  performMove: (notation: string, animate?: boolean) => void;

  undo: () => void;
  redo: () => void;
  runValidation: () => ValidationResult;

  setSolverMode: (mode: SolverMode) => void;
  setSolutionPriority: (priority: SolutionPriority) => void;
  setOutputMode: (mode: OutputPlayerMode) => void;
  generateSolution: () => void;
  clearSolution: () => void;

  setIsPlaying: (playing: boolean) => void;
  nextStep: () => void;
  prevStep: () => void;
  stepUndo: () => void;
  stepRedo: () => void;
  restartSolution: () => void;
  jumpToStep: (idx: number) => void;

  initPersistence: () => Promise<void>;
  addSolveRecord: (record: Omit<SolveRecord, 'id' | 'timestamp'>) => Promise<void>;
  removeSolveRecord: (id: string) => Promise<void>;
  wipeSolveHistory: () => Promise<void>;
  recordPracticeMove: (move: string) => void;
  markExerciseCompleted: (id: string) => void;
}

const initialSettings = loadSettings();

export const useAppStore = create<AppStore>((set, get) => ({
  activeTab: 'home',
  settingsOpen: false,
  cubeSize: 3,
  cubeState: createBlankEditableState(3, false),
  undoStack: [],
  redoStack: [],
  activeColor: 'W',
  lockCenters: false,
  inputLimitNotice: null,

  solverMode: initialSettings.defaultSolverMode,
  solutionPriority: 'fast',
  outputMode: 'video',
  solution: null,
  solutionInitialState: null,
  stepIndex: 0,
  stepUndoStack: [],
  stepRedoStack: [],
  isPlaying: false,
  isSolving: false,
  solveError: null,
  solveErrorBn: null,

  validation: null,
  lastScramble: [],
  pendingAnimation: null,
  animSeq: 0,

  settings: initialSettings,
  solveHistory: [],
  practiceProgress: loadPracticeProgress(),

  setActiveTab: (tab) => set({ activeTab: tab, isPlaying: false }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    saveSettings(next);
    set({
      settings: next,
      solverMode: patch.defaultSolverMode ?? get().solverMode,
    });
  },

  setCubeSize: (size) => {
    set({
      cubeSize: size,
      cubeState: createBlankEditableState(size, get().lockCenters),
      undoStack: [],
      redoStack: [],
      inputLimitNotice: null,
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      solveError: null,
      solveErrorBn: null,
      lastScramble: [],
      pendingAnimation: null,
    });
  },

  setActiveColor: (color) => set({ activeColor: color, inputLimitNotice: null }),
  setLockCenters: (locked) => set({ lockCenters: locked }),

  paintSticker: (face, index) => {
    const { cubeState, cubeSize, activeColor, undoStack, lockCenters } = get();
    if (
      lockCenters &&
      (cubeSize === 3 || cubeSize === 5) &&
      index === Math.floor((cubeSize * cubeSize) / 2)
    ) {
      return;
    }
    if (cubeState[face][index] === activeColor) return;

    // Enforce real Rubik's Cube piece legality & per-piece-type limits in real time
    if (activeColor !== null) {
      const check = canPlaceSticker(cubeState, cubeSize, face, index, activeColor);
      if (!check.allowed) {
        set({
          inputLimitNotice: {
            reasonEn: check.reasonEn || 'Invalid placement for this piece.',
            reasonBn: check.reasonBn || 'এই স্থানে এই রঙটি বসানো সম্ভব নয়।',
          },
        });
        return;
      }
    }

    const next = cloneEditableState(cubeState);
    next[face][index] = activeColor;
    set({
      cubeState: next,
      undoStack: [...undoStack.slice(-59), cloneEditableState(cubeState)],
      redoStack: [],
      inputLimitNotice: null,
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      solveError: null,
      solveErrorBn: null,
    });
  },

  applyFullState: (newState) => {
    const { cubeState, undoStack } = get();
    set({
      cubeState: cloneCubeState(newState),
      undoStack: [...undoStack.slice(-59), cloneEditableState(cubeState)],
      redoStack: [],
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      solveError: null,
      solveErrorBn: null,
    });
  },

  resetFace: (face) => {
    const { cubeState, cubeSize, undoStack, lockCenters } = get();
    const next = cloneEditableState(cubeState);
    const total = cubeSize * cubeSize;
    const mid = Math.floor(total / 2);
    const isOdd = cubeSize === 3 || cubeSize === 5;
    next[face] = Array<EditableStickerColor>(total).fill(null);
    if (lockCenters && isOdd) {
      next[face][mid] = SOLVED_FACE_COLOR[face];
    }
    set({
      cubeState: next,
      undoStack: [...undoStack.slice(-59), cloneEditableState(cubeState)],
      redoStack: [],
      inputLimitNotice: null,
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      solveError: null,
      solveErrorBn: null,
    });
  },

  resetCube: () => {
    const { cubeSize, cubeState, undoStack } = get();
    set({
      cubeState: createSolvedState(cubeSize),
      undoStack: [...undoStack.slice(-59), cloneEditableState(cubeState)],
      redoStack: [],
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      solveError: null,
      solveErrorBn: null,
      lastScramble: [],
      pendingAnimation: null,
    });
  },

  clearCube: () => {
    const { cubeSize, cubeState, undoStack, lockCenters } = get();
    const cleared = createBlankEditableState(cubeSize, lockCenters);
    set({
      cubeState: cleared,
      undoStack: [...undoStack.slice(-59), cloneEditableState(cubeState)],
      redoStack: [],
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      solveError: null,
      solveErrorBn: null,
      lastScramble: [],
      pendingAnimation: null,
    });
  },

  scrambleCube: (customMoves) => {
    const { cubeSize, cubeState, undoStack } = get();
    const moves = customMoves ?? generateScramble(cubeSize);
    const scrambled = applyMoves(createSolvedState(cubeSize), moves, cubeSize);
    set({
      cubeState: scrambled,
      undoStack: [...undoStack.slice(-59), cloneEditableState(cubeState)],
      redoStack: [],
      lastScramble: moves,
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      solveError: null,
      solveErrorBn: null,
      pendingAnimation: null,
    });
    return moves;
  },

  performMove: (notation, animate = true) => {
    const { cubeState, cubeSize, undoStack, animSeq } = get();
    if (!isEditableComplete(cubeState)) return;
    const next = applyMove(cubeState, notation, cubeSize);
    set({
      cubeState: next,
      undoStack: [...undoStack.slice(-59), cloneEditableState(cubeState)],
      redoStack: [],
      pendingAnimation: animate ? { id: animSeq + 1, notation } : null,
      animSeq: animate ? animSeq + 1 : animSeq,
    });
  },

  undo: () => {
    const { undoStack, redoStack, cubeState } = get();
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    set({
      cubeState: prev,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, cloneEditableState(cubeState)],
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      pendingAnimation: null,
    });
  },

  redo: () => {
    const { undoStack, redoStack, cubeState } = get();
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    set({
      cubeState: next,
      undoStack: [...undoStack, cloneEditableState(cubeState)],
      redoStack: redoStack.slice(0, -1),
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      validation: null,
      pendingAnimation: null,
    });
  },

  runValidation: () => {
    const { cubeState, cubeSize } = get();
    const result = validateCubeState(cubeState, cubeSize);
    set({ validation: result });
    return result;
  },

  setSolverMode: (mode) => set({ solverMode: mode }),
  setSolutionPriority: (priority) => set({ solutionPriority: priority }),
  setOutputMode: (mode) =>
    set({
      outputMode: mode,
      isPlaying: mode === 'manual' ? false : get().isPlaying,
    }),

  generateSolution: () => {
    const { cubeState, cubeSize, solverMode, solutionPriority, lastScramble } = get();
    const val = validateCubeState(cubeState, cubeSize);
    set({ validation: val, solveError: null, solveErrorBn: null });
    if (!val.valid || !isEditableComplete(cubeState)) return;

    set({ isSolving: true });
    setTimeout(() => {
      try {
        const result = solveCube(cubeState, cubeSize, solverMode, solutionPriority);
        const startCopy = cloneCubeState(cubeState);
        set({
          solution: result,
          solutionInitialState: startCopy,
          stepIndex: 0,
          stepUndoStack: [],
          stepRedoStack: [],
          isPlaying: false,
          isSolving: false,
          solveError: null,
          solveErrorBn: null,
          pendingAnimation: null,
        });

        if (result.moveCount > 0) {
          void get().addSolveRecord({
            size: cubeSize,
            scramble: lastScramble.length > 0 ? lastScramble.join(' ') : 'Manual / Scanned Cube',
            solutionMoves: result.moves.map((m) => m.notation).join(' '),
            moveCount: result.moveCount,
            solveTimeMs: result.computeTimeMs,
            method: result.algorithmName,
            source: 'solver',
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to generate solution.';
        set({
          isSolving: false,
          solveError: msg,
          solveErrorBn: `সমাধান তৈরি করা যায়নি: ${msg}`,
        });
      }
    }, 20);
  },

  clearSolution: () => {
    const { solutionInitialState } = get();
    set({
      cubeState: solutionInitialState ? cloneCubeState(solutionInitialState) : get().cubeState,
      solution: null,
      solutionInitialState: null,
      stepIndex: 0,
      stepUndoStack: [],
      stepRedoStack: [],
      isPlaying: false,
      solveError: null,
      solveErrorBn: null,
      pendingAnimation: null,
    });
  },

  setIsPlaying: (playing) => set({ isPlaying: playing }),

  nextStep: () => {
    const { solution, solutionInitialState, stepIndex, cubeSize, animSeq, stepUndoStack } = get();
    if (!solution || !solutionInitialState) return;
    if (stepIndex >= solution.moves.length) {
      set({ isPlaying: false });
      return;
    }
    const move = solution.moves[stepIndex];
    const nextIdx = stepIndex + 1;
    const nextState = applyMoves(
      solutionInitialState,
      solution.moves.slice(0, nextIdx).map((m) => m.notation),
      cubeSize
    );
    set({
      cubeState: nextState,
      stepIndex: nextIdx,
      stepUndoStack: [...stepUndoStack, stepIndex],
      stepRedoStack: [],
      isPlaying: nextIdx < solution.moves.length ? get().isPlaying : false,
      pendingAnimation: { id: animSeq + 1, notation: move.notation },
      animSeq: animSeq + 1,
    });
  },

  prevStep: () => {
    const { solution, solutionInitialState, stepIndex, cubeSize, animSeq, stepUndoStack } = get();
    if (!solution || !solutionInitialState || stepIndex <= 0) return;
    const prevMove = solution.moves[stepIndex - 1];
    const prevIdx = stepIndex - 1;
    const prevState = applyMoves(
      solutionInitialState,
      solution.moves.slice(0, prevIdx).map((m) => m.notation),
      cubeSize
    );
    set({
      cubeState: prevState,
      stepIndex: prevIdx,
      stepUndoStack: [...stepUndoStack, stepIndex],
      stepRedoStack: [],
      isPlaying: false,
      pendingAnimation: { id: animSeq + 1, notation: invertMove(prevMove.notation) },
      animSeq: animSeq + 1,
    });
  },

  stepUndo: () => {
    const {
      solution,
      solutionInitialState,
      stepIndex,
      stepUndoStack,
      stepRedoStack,
      cubeSize,
      animSeq,
    } = get();
    if (!solution || !solutionInitialState || stepUndoStack.length === 0) return;
    const targetIdx = stepUndoStack[stepUndoStack.length - 1];
    const targetState = applyMoves(
      solutionInitialState,
      solution.moves.slice(0, targetIdx).map((m) => m.notation),
      cubeSize
    );

    let anim: PendingAnimation | null = null;
    let nextSeq = animSeq;
    if (targetIdx === stepIndex - 1) {
      nextSeq++;
      anim = { id: nextSeq, notation: invertMove(solution.moves[stepIndex - 1].notation) };
    } else if (targetIdx === stepIndex + 1) {
      nextSeq++;
      anim = { id: nextSeq, notation: solution.moves[stepIndex].notation };
    }

    set({
      cubeState: targetState,
      stepIndex: targetIdx,
      stepUndoStack: stepUndoStack.slice(0, -1),
      stepRedoStack: [...stepRedoStack, stepIndex],
      isPlaying: false,
      pendingAnimation: anim,
      animSeq: nextSeq,
    });
  },

  stepRedo: () => {
    const {
      solution,
      solutionInitialState,
      stepIndex,
      stepUndoStack,
      stepRedoStack,
      cubeSize,
      animSeq,
    } = get();
    if (!solution || !solutionInitialState || stepRedoStack.length === 0) return;
    const targetIdx = stepRedoStack[stepRedoStack.length - 1];
    const targetState = applyMoves(
      solutionInitialState,
      solution.moves.slice(0, targetIdx).map((m) => m.notation),
      cubeSize
    );

    let anim: PendingAnimation | null = null;
    let nextSeq = animSeq;
    if (targetIdx === stepIndex + 1) {
      nextSeq++;
      anim = { id: nextSeq, notation: solution.moves[stepIndex].notation };
    } else if (targetIdx === stepIndex - 1) {
      nextSeq++;
      anim = { id: nextSeq, notation: invertMove(solution.moves[stepIndex - 1].notation) };
    }

    set({
      cubeState: targetState,
      stepIndex: targetIdx,
      stepUndoStack: [...stepUndoStack, stepIndex],
      stepRedoStack: stepRedoStack.slice(0, -1),
      isPlaying: false,
      pendingAnimation: anim,
      animSeq: nextSeq,
    });
  },

  restartSolution: () => {
    const { solutionInitialState, stepIndex, stepUndoStack } = get();
    if (!solutionInitialState) return;
    set({
      cubeState: cloneCubeState(solutionInitialState),
      stepIndex: 0,
      stepUndoStack: stepIndex !== 0 ? [...stepUndoStack, stepIndex] : stepUndoStack,
      stepRedoStack: [],
      isPlaying: false,
      pendingAnimation: null,
    });
  },

  jumpToStep: (idx) => {
    const { solution, solutionInitialState, cubeSize, stepIndex, stepUndoStack, animSeq } = get();
    if (!solution || !solutionInitialState) return;
    const clamped = Math.max(0, Math.min(idx, solution.moves.length));
    const targetState = applyMoves(
      solutionInitialState,
      solution.moves.slice(0, clamped).map((m) => m.notation),
      cubeSize
    );

    let anim: PendingAnimation | null = null;
    let nextSeq = animSeq;
    if (clamped === stepIndex + 1) {
      nextSeq++;
      anim = { id: nextSeq, notation: solution.moves[stepIndex].notation };
    } else if (clamped === stepIndex - 1) {
      nextSeq++;
      anim = { id: nextSeq, notation: invertMove(solution.moves[stepIndex - 1].notation) };
    }

    set({
      cubeState: targetState,
      stepIndex: clamped,
      stepUndoStack: clamped !== stepIndex ? [...stepUndoStack, stepIndex] : stepUndoStack,
      stepRedoStack: [],
      isPlaying: false,
      pendingAnimation: anim,
      animSeq: nextSeq,
    });
  },

  initPersistence: async () => {
    const records = await loadSolveHistory();
    set({ solveHistory: records });
  },

  addSolveRecord: async (record) => {
    const existing = get().solveHistory;
    const sameSizeTimer = existing.filter(
      (r) => r.size === record.size && r.source === 'timer'
    );
    const prevBest =
      sameSizeTimer.length > 0
        ? Math.min(...sameSizeTimer.map((r) => r.solveTimeMs))
        : Infinity;

    const full: SolveRecord = {
      ...record,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      isPersonalBest: record.source === 'timer' && record.solveTimeMs < prevBest,
    };

    await saveSolveRecord(full);
    set({ solveHistory: [full, ...get().solveHistory] });
  },

  removeSolveRecord: async (id) => {
    await deleteSolveRecord(id);
    set({ solveHistory: get().solveHistory.filter((r) => r.id !== id) });
  },

  wipeSolveHistory: async () => {
    await clearSolveHistory();
    set({ solveHistory: [] });
  },

  recordPracticeMove: (move) => {
    const cur = get().practiceProgress;
    const updated: PracticeProgress = {
      ...cur,
      practicedMoves: {
        ...cur.practicedMoves,
        [move]: (cur.practicedMoves[move] || 0) + 1,
      },
    };
    savePracticeProgress(updated);
    set({ practiceProgress: updated });
  },

  markExerciseCompleted: (id) => {
    const cur = get().practiceProgress;
    if (cur.completedExercises.includes(id)) return;
    const updated: PracticeProgress = {
      ...cur,
      completedExercises: [...cur.completedExercises, id],
    };
    savePracticeProgress(updated);
    set({ practiceProgress: updated });
  },
}));
