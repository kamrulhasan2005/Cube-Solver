import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dices,
  Eraser,
  Film,
  Hand,
  Loader2,
  Lock,
  Pause,
  Pin,
  PinOff,
  Play,
  Redo2,
  RotateCcw,
  ShieldCheck,
  StepForward,
  Undo2,
  Unlock,
  Wand2,
} from 'lucide-react';
import { FaceName, StickerColor } from '../types/cube';
import {
  COLOR_META,
  countColorInRole,
  FACES,
  FACE_NAMES_BN,
  FACE_NAMES_EN,
  getRolesForSize,
  isCubeSolved,
  isEditableComplete,
  parseMove,
  ROLE_MAX_PER_COLOR,
  ROLE_META,
} from '../engine/cubeState';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { Cube3DViewer } from './Cube3DViewer';

const PALETTE_ORDER: StickerColor[] = ['W', 'Y', 'R', 'O', 'G', 'B'];

export const SolverWorkspace: React.FC = () => {
  const {
    cubeSize,
    cubeState,
    activeColor,
    setActiveColor,
    lockCenters,
    setLockCenters,
    inputLimitNotice,
    paintSticker,
    resetFace,
    resetCube,
    clearCube,
    scrambleCube,
    undo,
    redo,
    undoStack,
    redoStack,
    validation,
    runValidation,
    solverMode,
    setSolverMode,
    solutionPriority,
    setSolutionPriority,
    outputMode,
    setOutputMode,
    generateSolution,
    clearSolution,
    solution,
    stepIndex,
    stepUndoStack,
    stepRedoStack,
    stepUndo,
    stepRedo,
    isPlaying,
    setIsPlaying,
    nextStep,
    prevStep,
    restartSolution,
    jumpToStep,
    isSolving,
    solveError,
    solveErrorBn,
    pendingAnimation,
    settings,
    updateSettings,
  } = useAppStore();

  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const [isPaintingDrag, setIsPaintingDrag] = useState(false);
  const [pinCubeMobile, setPinCubeMobile] = useState(true);

  useEffect(() => {
    const stopDrag = () => setIsPaintingDrag(false);
    window.addEventListener('pointerup', stopDrag);
    return () => window.removeEventListener('pointerup', stopDrag);
  }, []);

  // Compute live color counts (supporting null/blank cells)
  const { colorCounts, emptyCount } = useMemo(() => {
    const counts: Record<StickerColor, number> = { W: 0, Y: 0, R: 0, O: 0, G: 0, B: 0 };
    let empty = 0;
    for (const f of FACES) {
      for (const c of cubeState[f]) {
        if (c === null) empty++;
        else counts[c]++;
      }
    }
    return { colorCounts: counts, emptyCount: empty };
  }, [cubeState]);

  const expectedPerColor = cubeSize * cubeSize;
  const midCell = Math.floor(expectedPerColor / 2);
  const isOddCube = cubeSize === 3 || cubeSize === 5;

  // Auto-playback timer ONLY in Video Mode when isPlaying is true
  useEffect(() => {
    if (outputMode !== 'video' || !isPlaying || !solution) return;
    if (stepIndex >= solution.moves.length) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.max(320, 1050 / Math.max(0.25, settings.animationSpeed));
    const timer = window.setTimeout(() => {
      nextStep();
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [outputMode, isPlaying, stepIndex, solution, settings.animationSpeed, nextStep, setIsPlaying]);

  const currentMove =
    solution && stepIndex < solution.moves.length ? solution.moves[stepIndex] : null;
  const prevExecutedMove =
    solution && stepIndex > 0 ? solution.moves[stepIndex - 1] : null;

  const activeHighlightFace = useMemo<FaceName | null>(() => {
    if (!currentMove) return null;
    const parsed = parseMove(currentMove.notation, cubeSize);
    if (!parsed || parsed.isRotation || parsed.isSlice) return null;
    if (['U', 'R', 'F', 'D', 'L', 'B'].includes(parsed.baseFace)) {
      return parsed.baseFace as FaceName;
    }
    return null;
  }, [currentMove, cubeSize]);

  const renderFaceGrid = (face: FaceName) => {
    const stickers = cubeState[face];
    const isAffected = validation && !validation.valid && validation.affectedFaces.includes(face);
    const faceLabel = lang === 'bn' ? FACE_NAMES_BN[face] : FACE_NAMES_EN[face];

    return (
      <div
        key={face}
        className={`p-2 rounded-2xl border transition select-none ${isAffected
            ? 'border-rose-500 ring-2 ring-rose-500/30 bg-rose-500/5'
            : isDark
              ? 'border-[#253659] bg-[#111c33]'
              : 'border-slate-200 bg-white'
          }`}
      >
        <div className="flex items-center justify-between gap-1 mb-1.5 px-0.5">
          <span className="text-[11px] font-bold tracking-tight truncate">
            {face} · {faceLabel.split(' ')[0]}
          </span>
          <button
            type="button"
            onClick={() => resetFace(face)}
            className={`text-[10px] px-1.5 py-0.5 rounded-md transition ${isDark
                ? 'text-slate-300 hover:text-white hover:bg-[#192847]'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
            title={t.solver.resetFace}
          >
            ↺
          </button>
        </div>

        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${cubeSize}, minmax(0, 1fr))` }}
        >
          {stickers.map((color, idx) => {
            const locked = lockCenters && isOddCube && idx === midCell;
            const meta = color ? COLOR_META[color] : null;
            return (
              <button
                key={idx}
                type="button"
                disabled={locked}
                onPointerDown={() => {
                  if (locked) return;
                  setIsPaintingDrag(true);
                  paintSticker(face, idx);
                }}
                onPointerEnter={() => {
                  if (isPaintingDrag && !locked) {
                    paintSticker(face, idx);
                  }
                }}
                className={`aspect-square rounded-[5px] border transition-transform relative flex items-center justify-center ${locked
                    ? 'cursor-not-allowed opacity-95'
                    : 'hover:scale-105 active:scale-95 cursor-pointer'
                  }`}
                style={{
                  backgroundColor: meta ? meta.hex : '#475569',
                  borderColor: color === 'W' ? '#CBD5E1' : 'rgba(255,255,255,0.18)',
                }}
                title={locked ? 'Locked Center' : `${face}[${idx}] (${meta ? meta.name : 'Empty'})`}
              >
                {locked ? (
                  <Lock className="w-2.5 h-2.5 text-slate-900/50" />
                ) : color === null ? (
                  <span className="text-[9px] font-bold text-slate-100/80">?</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const progressPct =
    solution && solution.moveCount > 0
      ? Math.round((stepIndex / solution.moveCount) * 100)
      : solution
        ? 100
        : 0;

  const isSolvedCube = isEditableComplete(cubeState) && isCubeSolved(cubeState, cubeSize);

  return (
    <div className="max-w-7xl mx-auto px-2.5 sm:px-6 py-3 sm:py-5 space-y-4 sm:space-y-6">
      {/* Top Toolbar */}
      <div
        className={`rounded-2xl border p-3 sm:p-4 flex-wrap items-center justify-between gap-2.5 sm:gap-3 ${
          solution ? 'hidden lg:flex' : 'flex'
        } ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'}`}
      >
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
            <span>{t.solver.title}</span>
            <span className="px-2 py-0.5 text-xs rounded-lg bg-blue-500/15 text-blue-400 border border-blue-500/30">
              {cubeSize}×{cubeSize}
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={undoStack.length === 0}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 disabled:opacity-40 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
              }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>{t.solver.undo}</span>
          </button>

          <button
            type="button"
            onClick={redo}
            disabled={redoStack.length === 0}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 disabled:opacity-40 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
              }`}
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>{t.solver.redo}</span>
          </button>

          <button
            type="button"
            onClick={() => scrambleCube()}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-600/25 transition flex items-center gap-1.5"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>{t.solver.scrambleNow}</span>
          </button>

          <button
            type="button"
            onClick={clearCube}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition flex items-center gap-1.5"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>{t.solver.clearCube}</span>
          </button>

          <button
            type="button"
            onClick={resetCube}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
              }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.solver.resetCube}</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left: 3D Viewer + 2-Option Output Player (contents on mobile so sticky cube spans full page) */}
        <div className="contents lg:block lg:col-span-6 lg:space-y-4">
          <div
            className={`relative h-[225px] sm:h-[310px] lg:h-[420px] rounded-2xl border overflow-hidden shadow-md lg:shadow-none ${
              pinCubeMobile ? 'mobile-cube-sticky' : ''
            } ${isDark
                ? 'bg-[#0b1120] border-[#253659]'
                : 'bg-slate-100 border-slate-200 shadow-sm'
              }`}
          >
            <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold bg-[#111c33]/90 text-slate-100 border border-white/10 backdrop-blur-sm">
                {solution
                  ? `${t.solver.player.currentStep}: ${stepIndex}/${solution.moveCount}`
                  : lang === 'bn'
                    ? '3D-তে রঙ দিন বা ঘোরান'
                    : 'Drag to orbit · Tap sticker'}
              </span>
              <button
                type="button"
                onClick={() => setPinCubeMobile((v) => !v)}
                className={`lg:hidden px-2 py-1 rounded-lg text-[11px] font-semibold border backdrop-blur-sm flex items-center gap-1 transition ${
                  pinCubeMobile
                    ? 'bg-blue-600/85 border-blue-400/50 text-white'
                    : 'bg-[#111c33]/85 border-white/15 text-slate-300'
                }`}
                title="Pin/Unpin 3D Cube on mobile"
              >
                {pinCubeMobile ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                <span className="hidden xs:inline">{pinCubeMobile ? 'Pinned' : 'Pin'}</span>
              </button>
            </div>

            {currentMove && (
              <div className="absolute top-2.5 right-2.5 z-10 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-blue-600 text-white font-mono font-extrabold text-base sm:text-lg shadow-lg">
                {currentMove.notation}
              </div>
            )}

            <Cube3DViewer
              size={cubeSize}
              state={cubeState}
              pendingAnimation={pendingAnimation}
              animationSpeed={settings.animationSpeed}
              highlightFace={activeHighlightFace}
              interactivePaint={!solution}
              onStickerClick={(face, idx) => paintSticker(face, idx)}
            />
          </div>

          {/* Output Player (2 Options: Video Mode & Manual Mode) */}
          {solution && (
            <div
              className={`rounded-2xl border p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
                }`}
            >
              {/* Output Mode Switcher + Quick Edit Button */}
              <div className="flex items-center gap-2">
                <div className="flex-1 grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0f172a]/75 border border-[#253659]">
                  <button
                    type="button"
                    onClick={() => setOutputMode('video')}
                    className={`py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition ${outputMode === 'video'
                        ? 'bg-blue-600 text-white shadow'
                        : 'text-slate-300 hover:text-white'
                      }`}
                  >
                    <Film className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>{t.solver.player.videoMode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutputMode('manual')}
                    className={`py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition ${outputMode === 'manual'
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                        : 'text-slate-300 hover:text-white'
                      }`}
                  >
                    <Hand className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>{t.solver.player.manualMode}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={clearSolution}
                  className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-bold shrink-0 transition ${
                    isDark ? 'border-[#334b78] text-slate-200 hover:bg-[#192847]' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  ✕ Edit
                </button>
              </div>

              {/* Current Instruction Banner (right under cube on mobile!) */}
              {solution.moveCount === 0 || stepIndex >= solution.moveCount ? (
                <div className="p-3 sm:p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-bold text-sm text-emerald-400">{t.solver.player.doneTitle}</div>
                    <div className="text-xs text-slate-200">{t.solver.player.doneDesc}</div>
                  </div>
                </div>
              ) : (
                <div className="p-3 sm:p-4 rounded-2xl bg-blue-600/15 border border-blue-500/30 space-y-1">
                  <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-blue-400">
                    <span>{lang === 'bn' ? currentMove?.stageBn : currentMove?.stage}</span>
                    <span>
                      {stepIndex + 1} / {solution.moveCount}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <span className="px-2.5 sm:px-3 py-1 rounded-xl bg-blue-600 text-white font-mono text-lg sm:text-xl font-extrabold shrink-0">
                      {currentMove?.notation}
                    </span>
                    <span className="font-semibold text-xs sm:text-base">
                      {lang === 'bn' ? currentMove?.descriptionBn : currentMove?.description}
                    </span>
                  </div>
                  {prevExecutedMove && (
                    <div className="text-[11px] text-slate-300 pt-0.5">
                      Last: {prevExecutedMove.notation}
                    </div>
                  )}
                </div>
              )}

              {/* Primary Playback / Manual Buttons (immediately accessible without scrolling!) */}
              {outputMode === 'video' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="w-full grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:w-auto">
                      <button
                        type="button"
                        onClick={restartSolution}
                        className={`p-2.5 rounded-xl border transition flex items-center justify-center ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                          }`}
                        title={t.solver.player.restart}
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={prevStep}
                        disabled={stepIndex <= 0}
                        className={`px-2 sm:px-3 py-2.5 rounded-xl border disabled:opacity-40 transition flex items-center justify-center gap-1 text-xs font-semibold ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                          }`}
                      >
                        <ChevronLeft className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t.solver.player.backward}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (stepIndex >= solution.moveCount) restartSolution();
                          setIsPlaying(!isPlaying);
                        }}
                        className="px-3 sm:px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-blue-500 transition shadow-md shadow-blue-600/20"
                      >
                        {isPlaying ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 fill-current shrink-0" />}
                        <span>{isPlaying ? t.solver.player.pause : t.solver.player.play}</span>
                      </button>

                      <button
                        type="button"
                        onClick={nextStep}
                        disabled={stepIndex >= solution.moveCount}
                        className={`px-2 sm:px-3 py-2.5 rounded-xl border disabled:opacity-40 transition flex items-center justify-center gap-1 text-xs font-semibold ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                          }`}
                      >
                        <span className="truncate">{t.solver.player.forward}</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </div>

                  {/* Interactive Progress Scrubber */}
                  <div className="space-y-1.5">
                    <div className="w-full h-2 rounded-full bg-[#16223b] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-200"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {solution.moveCount > 0 && (
                      <input
                        type="range"
                        min={0}
                        max={solution.moveCount}
                        value={stepIndex}
                        onChange={(e) => jumpToStep(parseInt(e.target.value, 10))}
                        className="w-full accent-blue-500 h-1.5 cursor-pointer"
                      />
                    )}
                  </div>

                  {/* Custom Speed Slider + Presets */}
                  <div className={`p-3 rounded-2xl border space-y-2 ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300">{t.solver.player.speed}</span>
                      <span className="font-mono font-bold text-blue-400">{settings.animationSpeed.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0.25"
                      max="3.0"
                      step="0.25"
                      value={settings.animationSpeed}
                      onChange={(e) => updateSettings({ animationSpeed: parseFloat(e.target.value) })}
                      className="w-full accent-blue-500 cursor-pointer"
                    />
                    <div className="grid grid-cols-5 gap-1.5">
                      {[0.25, 0.5, 1.0, 1.5, 2.5].map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => updateSettings({ animationSpeed: sp })}
                          className={`py-1 rounded-lg text-[11px] font-bold border transition ${Math.abs(settings.animationSpeed - sp) < 0.01
                              ? 'bg-blue-600 text-white border-blue-500'
                              : isDark
                                ? 'bg-[#0f172a] border-[#253659] text-slate-300 hover:text-white'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                        >
                          {sp}×
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Manual Mode: 1 Click = 1 Move + Undo/Redo + Forward/Backward */
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={stepIndex >= solution.moveCount}
                    onClick={nextStep}
                    className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm shadow-sm hover:brightness-110 disabled:opacity-40 active:scale-[0.99] transition flex items-center justify-center gap-2.5"
                  >
                    <StepForward className="w-5 h-5" />
                    <span>
                      {currentMove
                        ? `${t.solver.player.nextMoveBtn}: ${currentMove.notation}`
                        : t.solver.player.doneTitle}
                    </span>
                  </button>

                  <div className="grid grid-cols-5 gap-2">
                    <button
                      type="button"
                      onClick={restartSolution}
                      className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                        }`}
                      title={t.solver.player.restart}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={prevStep}
                      disabled={stepIndex <= 0}
                      className={`py-2.5 rounded-xl border disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                        }`}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.solver.player.backward}</span>
                    </button>

                    <button
                      type="button"
                      onClick={stepUndo}
                      disabled={stepUndoStack.length === 0}
                      className={`py-2.5 rounded-xl border disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                        }`}
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>{t.solver.player.stepUndo}</span>
                    </button>

                    <button
                      type="button"
                      onClick={stepRedo}
                      disabled={stepRedoStack.length === 0}
                      className={`py-2.5 rounded-xl border disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                        }`}
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                      <span>{t.solver.player.stepRedo}</span>
                    </button>

                    <button
                      type="button"
                      onClick={nextStep}
                      disabled={stepIndex >= solution.moveCount}
                      className={`py-2.5 rounded-xl border disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1 transition ${isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                        }`}
                    >
                      <span className="hidden sm:inline">{t.solver.player.forward}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Interactive Progress Scrubber */}
                  <div className="space-y-1.5">
                    <div className="w-full h-2 rounded-full bg-[#16223b] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-200"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {solution.moveCount > 0 && (
                      <input
                        type="range"
                        min={0}
                        max={solution.moveCount}
                        value={stepIndex}
                        onChange={(e) => jumpToStep(parseInt(e.target.value, 10))}
                        className="w-full accent-blue-500 h-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Metadata Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className={`p-2 rounded-xl border ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="text-[10px] uppercase text-slate-300 font-semibold">{t.solver.player.totalMoves}</div>
                  <div className="text-base sm:text-lg font-extrabold text-blue-400">{solution.moveCount}</div>
                </div>
                <div className={`p-2 rounded-xl border ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="text-[10px] uppercase text-slate-300 font-semibold">{t.solver.player.remaining}</div>
                  <div className="text-base sm:text-lg font-extrabold">{Math.max(0, solution.moveCount - stepIndex)}</div>
                </div>
                <div className={`p-2 rounded-xl border ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="text-[10px] uppercase text-slate-300 font-semibold">{t.solver.player.difficulty}</div>
                  <div className="text-xs sm:text-sm font-bold text-amber-400 mt-0.5">{solution.estimatedDifficulty}</div>
                </div>
                <div className={`p-2 rounded-xl border ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="text-[10px] uppercase text-slate-300 font-semibold">{t.solver.player.computeTime}</div>
                  <div className="text-xs sm:text-sm font-bold mt-0.5">{solution.computeTimeMs} ms</div>
                </div>
              </div>

              <div className={`text-xs flex flex-wrap items-center justify-between gap-2 px-1 ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                <span>
                  <strong>{t.solver.player.algorithm}:</strong>{' '}
                  {lang === 'bn' ? solution.algorithmNameBn : solution.algorithmName}
                </span>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {solution.isOptimalGuaranteed
                    ? t.solver.player.optimalNote
                    : t.solver.player.nonOptimalNote}
                </span>
              </div>

              {/* Clickable Move Chips */}
              {solution.moveCount > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">{t.solver.player.moveSequence}</span>
                    <button
                      type="button"
                      onClick={clearSolution}
                      className="text-xs text-slate-300 hover:text-rose-400 transition"
                    >
                      ✕ Edit Cube
                    </button>
                  </div>
                  <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 p-2 rounded-xl bg-[#0f172a]/75 border border-[#253659]">
                    {solution.moves.map((m, idx) => {
                      const done = idx < stepIndex;
                      const current = idx === stepIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => jumpToStep(idx + 1)}
                          className={`px-2 py-1 rounded-lg font-mono text-xs font-bold transition ${current
                              ? 'bg-blue-600 text-white ring-2 ring-blue-400'
                              : done
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : isDark
                                  ? 'bg-[#16223b] text-slate-200 hover:bg-slate-700'
                                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                        >
                          {m.notation}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Palette, Color Counts, 6-Face Net, Validation & Solve Controls */}
        <div className="lg:col-span-6 space-y-4">
          {/* Color Palette & Live Color Counts */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
              }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t.solver.palette}
              </span>
              <span className="text-xs font-semibold">
                {t.solver.selectedColor}:{' '}
                <span className="text-blue-400">
                  {activeColor === null
                    ? t.solver.eraser
                    : lang === 'bn'
                    ? COLOR_META[activeColor].nameBn
                    : COLOR_META[activeColor].name}
                </span>
              </span>
            </div>

            <p className="text-[11px] text-slate-300">
              {t.solver.fillHint} <strong>{expectedPerColor}</strong> ({cubeSize}×{cubeSize}).
              {emptyCount > 0 && (
                <span className="text-amber-400 font-semibold ml-1.5">
                  ({emptyCount} empty)
                </span>
              )}
            </p>

            {inputLimitNotice && (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn' ? inputLimitNotice.reasonBn : inputLimitNotice.reasonEn}
                </span>
              </div>
            )}

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {PALETTE_ORDER.map((c) => {
                const meta = COLOR_META[c];
                const selected = activeColor === c;
                const count = colorCounts[c];
                const exact = count === expectedPerColor;
                const over = count > expectedPerColor;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setActiveColor(c)}
                    className={`p-2 rounded-2xl border flex flex-col items-center gap-1 transition relative ${selected
                        ? 'ring-2 ring-blue-500 border-blue-400 scale-[1.03]'
                        : isDark
                          ? 'border-[#253659] hover:border-[#334b78]'
                          : 'border-slate-200 hover:border-slate-300'
                      } ${exact ? 'opacity-85' : ''}`}
                  >
                    <span
                      className="w-7 h-7 rounded-lg border shadow-inner flex items-center justify-center"
                      style={{
                        backgroundColor: meta.hex,
                        borderColor: c === 'W' ? '#CBD5E1' : 'rgba(0,0,0,0.25)',
                      }}
                    >
                      {exact && (
                        <span className="text-[9px] font-extrabold px-1 rounded bg-[#0f172a]/75 text-emerald-300">
                          ✓
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${exact ? 'text-emerald-400' : over ? 'text-rose-400' : 'text-amber-400'
                        }`}
                    >
                      {count}/{expectedPerColor}
                    </span>
                  </button>
                );
              })}

              {/* Eraser Tool */}
              <button
                type="button"
                onClick={() => setActiveColor(null)}
                className={`p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 transition ${
                  activeColor === null
                    ? 'ring-2 ring-amber-400 border-amber-400 scale-[1.03] bg-amber-500/10'
                    : isDark
                      ? 'border-[#253659] hover:border-[#334b78] bg-[#0f172a]/75'
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                }`}
                title={t.solver.eraser}
              >
                <span className="w-7 h-7 rounded-lg border border-slate-600 bg-slate-700 text-slate-100 flex items-center justify-center font-bold text-sm">
                  ?
                </span>
                <span className="text-[10px] font-bold text-slate-300">{t.solver.eraser}</span>
              </button>
            </div>

            {/* Live Piece-Type Breakdown for Active Color */}
            {activeColor !== null && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {getRolesForSize(cubeSize).map((role) => {
                  const cnt = countColorInRole(cubeState, cubeSize, activeColor, role);
                  const max = ROLE_MAX_PER_COLOR[role];
                  const done = cnt === max;
                  return (
                    <span
                      key={role}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                        done
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : isDark
                          ? 'bg-[#0f172a]/75 border-[#253659] text-slate-200'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {lang === 'bn' ? ROLE_META[role].bn : ROLE_META[role].en}: {cnt}/{max}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* 6-Face Unfolded Net */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
              }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t.solver.faceGridTitle}
              </span>
              {isOddCube && (
                <button
                  type="button"
                  onClick={() => setLockCenters(!lockCenters)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border flex items-center gap-1 transition ${lockCenters
                      ? 'bg-blue-600/15 border-blue-500/40 text-blue-400'
                      : isDark
                        ? 'border-[#334b78] text-slate-300 hover:text-white'
                        : 'border-slate-300 text-slate-600'
                    }`}
                >
                  {lockCenters ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{t.solver.lockCenters}</span>
                </button>
              )}
            </div>

            <div className="hidden sm:grid grid-cols-4 gap-2.5 items-center">
              <div />
              {renderFaceGrid('U')}
              <div />
              <div />
              {renderFaceGrid('L')}
              {renderFaceGrid('F')}
              {renderFaceGrid('R')}
              {renderFaceGrid('B')}
              <div />
              {renderFaceGrid('D')}
              <div />
              <div />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:hidden">
              {FACES.map((f) => renderFaceGrid(f))}
            </div>
          </div>

          {/* Mode, Optimization, Validate & Solve Buttons */}
          <div
            className={`rounded-2xl border p-4 space-y-4 ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
              }`}
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  {t.solver.solutionMode}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['auto', 'beginner', 'advanced'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSolverMode(m)}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${solverMode === m
                          ? 'bg-blue-600 text-white border-blue-500'
                          : isDark
                            ? 'bg-[#0f172a] border-[#253659] text-slate-200 hover:bg-[#192847]'
                            : 'bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                    >
                      {t.solver.modes[m]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  {t.solver.priorityLabel}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['fast', 'fewest'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSolutionPriority(p)}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${solutionPriority === p
                          ? 'bg-blue-600 text-white border-blue-500'
                          : isDark
                            ? 'bg-[#0f172a] border-[#253659] text-slate-200 hover:bg-[#192847]'
                            : 'bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                    >
                      {t.solver.priorities[p]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {validation && (
              <div
                className={`p-3.5 rounded-2xl border text-xs space-y-1 ${validation.valid
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                  }`}
              >
                <div className="flex items-start gap-2 font-bold">
                  {validation.valid ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    {validation.valid ? (
                      <span>
                        {isSolvedCube ? t.solver.alreadySolved : t.solver.validSuccess}
                      </span>
                    ) : (
                      (lang === 'bn' ? validation.errorsBn : validation.errors).map((err, i) => (
                        <p key={i}>{err}</p>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {solveError && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                {lang === 'bn' ? solveErrorBn : solveError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={runValidation}
                className={`py-3 rounded-2xl font-bold text-sm border flex items-center justify-center gap-2 transition ${isDark
                    ? 'bg-[#0f172a] border-[#334b78] text-slate-100 hover:bg-[#192847]'
                    : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
                  }`}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>{t.solver.validate}</span>
              </button>

              <button
                type="button"
                disabled={isSolving}
                onClick={generateSolution}
                className="py-3 rounded-2xl font-bold text-sm bg-blue-600 hover:bg-blue-500 text-white shadow-sm hover:brightness-110 disabled:opacity-60 transition flex items-center justify-center gap-2"
              >
                {isSolving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.solver.solving}</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>{t.solver.solve}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Written Step-by-Step Guide List */}
          {solution && solution.moveCount > 0 && (
            <div
              className={`rounded-2xl border p-4 space-y-3 ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
                }`}
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t.solver.player.stepList}
              </h3>
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {solution.moves.map((m, idx) => {
                  const isCurrent = idx === stepIndex;
                  const isDone = idx < stepIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => jumpToStep(idx + 1)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${isCurrent
                          ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                          : isDone
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                            : isDark
                              ? 'bg-[#0f172a]/75 border-[#253659] text-slate-200 hover:bg-[#192847]'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 text-[11px] font-mono text-slate-300">#{idx + 1}</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#16223b] text-white font-mono font-bold">
                          {m.notation}
                        </span>
                        <span className="font-medium">
                          {lang === 'bn' ? m.descriptionBn : m.description}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-300 shrink-0 hidden sm:inline">
                        {lang === 'bn' ? m.stageBn : m.stage}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
