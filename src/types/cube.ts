export type CubeSize = 2 | 3 | 4 | 5;

export type FaceName = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type StickerColor = 'W' | 'R' | 'G' | 'Y' | 'O' | 'B';

export type EditableStickerColor = StickerColor | null;

export type CubeState = Record<FaceName, StickerColor[]>;

export type EditableCubeState = Record<FaceName, EditableStickerColor[]>;

export type OutputPlayerMode = 'video' | 'manual';

export type SolverMode = 'beginner' | 'advanced' | 'auto';

export type SolutionPriority = 'fast' | 'fewest';

export type Language = 'en' | 'bn';

export type ThemeMode = 'dark' | 'light';

export type AppTab =
  | 'home'
  | 'solver'
  | 'play'
  | 'scanner'
  | 'scramble'
  | 'timer'
  | 'practice'
  | 'tutorial'
  | 'history';

export interface SolutionMove {
  notation: string;
  stage: string;
  stageBn: string;
  description: string;
  descriptionBn: string;
}

export interface SolutionResult {
  size: CubeSize;
  mode: SolverMode;
  priority: SolutionPriority;
  algorithmName: string;
  algorithmNameBn: string;
  moves: SolutionMove[];
  moveCount: number;
  estimatedDifficulty: 'Easy' | 'Medium' | 'Hard' | 'Expert';
  computeTimeMs: number;
  verified: boolean;
  isOptimalGuaranteed: boolean;
  alternativeSummary?: {
    label: string;
    labelBn: string;
    moveCount: number;
  };
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  errorsBn: string[];
  warnings: string[];
  warningsBn: string[];
  affectedFaces: FaceName[];
  colorCounts: Record<StickerColor, number>;
}

export interface SolveRecord {
  id: string;
  timestamp: number;
  size: CubeSize;
  scramble: string;
  solutionMoves?: string;
  moveCount?: number;
  solveTimeMs: number;
  method: string;
  isPersonalBest?: boolean;
  source: 'timer' | 'solver';
}

export interface AppSettings {
  theme: ThemeMode;
  language: Language;
  animationSpeed: number; // 0.5 to 3.0
  defaultSolverMode: SolverMode;
  inspectionEnabled: boolean;
  inspectionSeconds: number;
}

export interface PracticeProgress {
  completedExercises: string[];
  practicedMoves: Record<string, number>;
}
