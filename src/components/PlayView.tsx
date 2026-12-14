import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Dices,
  Gamepad2,
  Hand,
  Move3d,
  Pin,
  PinOff,
  Redo2,
  RotateCcw,
  Timer as TimerIcon,
  Undo2,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  applyMove,
  createSolvedState,
  generateScramble,
  getMoveDescription,
  invertMove,
  isCubeSolved,
} from '../engine/cubeState';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { Cube3DViewer } from './Cube3DViewer';
import { CubeSize, CubeState } from '../types/cube';
import { formatTimeMs } from './TimerView';

const OUTER_ROWS: [string, string, string][] = [
  ['U', "U'", 'U2'],
  ['R', "R'", 'R2'],
  ['F', "F'", 'F2'],
  ['D', "D'", 'D2'],
  ['L', "L'", 'L2'],
  ['B', "B'", 'B2'],
];

const ROTATION_BUTTONS = ['x', "x'", 'y', "y'", 'z', "z'"];

export const PlayView: React.FC = () => {
  const {
    cubeSize,
    setCubeSize,
    applyFullState,
    setActiveTab,
    addSolveRecord,
    settings,
  } = useAppStore();

  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const [playState, setPlayState] = useState<CubeState>(() => createSolvedState(cubeSize));
  const [undoMoves, setUndoMoves] = useState<string[]>([]);
  const [redoMoves, setRedoMoves] = useState<string[]>([]);
  const [scrambleQueue, setScrambleQueue] = useState<string[]>([]);
  const [lastScrambleStr, setLastScrambleStr] = useState<string>('');
  const [pendingAnim, setPendingAnim] = useState<{ id: number; notation: string } | null>(null);
  const [, setAnimSeq] = useState(0);
  const [lastMove, setLastMove] = useState<string>('');
  const [swipeTurns, setSwipeTurns] = useState<boolean>(true);
  const [pinCubeMobile, setPinCubeMobile] = useState<boolean>(true);

  // Live solve timer for Virtual Cube
  const [armed, setArmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [solvedNow, setSolvedNow] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  // Reset when cubeSize changes
  useEffect(() => {
    setPlayState(createSolvedState(cubeSize));
    setUndoMoves([]);
    setRedoMoves([]);
    setScrambleQueue([]);
    setLastScrambleStr('');
    setPendingAnim(null);
    setLastMove('');
    setArmed(false);
    setRunning(false);
    setSolvedNow(false);
    setElapsedMs(0);
  }, [cubeSize]);

  // Timer tick
  useEffect(() => {
    if (!running) {
      cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = () => {
      setElapsedMs(Math.round(performance.now() - startTimeRef.current));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [running]);

  // Animated Auto-Scramble Queue
  useEffect(() => {
    if (scrambleQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      const [m, ...rest] = scrambleQueue;
      setPlayState((prev) => applyMove(prev, m, cubeSize));
      setAnimSeq((id) => {
        const nextId = id + 1;
        setPendingAnim({ id: nextId, notation: m });
        return nextId;
      });
      setLastMove(m);
      setScrambleQueue(rest);
      if (rest.length === 0) {
        setArmed(true);
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [scrambleQueue, cubeSize]);

  const executeManualMove = useCallback(
    (notation: string) => {
      if (scrambleQueue.length > 0) return;

      let nextRunning = running;
      if (armed && !running && !solvedNow) {
        startTimeRef.current = performance.now();
        setElapsedMs(0);
        setRunning(true);
        setArmed(false);
        nextRunning = true;
      }

      setPlayState((prev) => {
        const next = applyMove(prev, notation, cubeSize);
        if (nextRunning && isCubeSolved(next, cubeSize)) {
          const finalMs = Math.max(10, Math.round(performance.now() - startTimeRef.current));
          setRunning(false);
          setSolvedNow(true);
          setElapsedMs(finalMs);
          void addSolveRecord({
            size: cubeSize,
            scramble: lastScrambleStr || 'Virtual Cube Play',
            solveTimeMs: finalMs,
            moveCount: undoMoves.length + 1,
            method: 'Virtual Play Cube',
            source: 'timer',
          });
        }
        return next;
      });

      setUndoMoves((prev) => [...prev, notation]);
      setRedoMoves([]);
      setLastMove(notation);
      setAnimSeq((id) => {
        const nextId = id + 1;
        setPendingAnim({ id: nextId, notation });
        return nextId;
      });
    },
    [
      addSolveRecord,
      armed,
      cubeSize,
      lastScrambleStr,
      running,
      scrambleQueue.length,
      solvedNow,
      undoMoves.length,
    ]
  );

  // Keyboard shortcuts (U R F D L B M x y z + Shift for prime)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const key = e.key.toUpperCase();
      if (['U', 'R', 'F', 'D', 'L', 'B'].includes(key)) {
        e.preventDefault();
        executeManualMove(e.shiftKey ? `${key}'` : key);
      } else if (key === 'M' && cubeSize % 2 === 1) {
        e.preventDefault();
        executeManualMove(e.shiftKey ? "M'" : 'M');
      } else if (['X', 'Y', 'Z'].includes(key)) {
        e.preventDefault();
        const low = key.toLowerCase();
        executeManualMove(e.shiftKey ? `${low}'` : low);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cubeSize, executeManualMove]);

  const handleAutoScramble = () => {
    const sc = generateScramble(cubeSize);
    setPlayState(createSolvedState(cubeSize));
    setUndoMoves([]);
    setRedoMoves([]);
    setPendingAnim(null);
    setRunning(false);
    setArmed(false);
    setSolvedNow(false);
    setElapsedMs(0);
    setLastScrambleStr(sc.join(' '));
    setScrambleQueue(sc);
  };

  const handleQuickScramble = () => {
    const sc = generateScramble(cubeSize);
    const scrambled = sc.reduce((s, m) => applyMove(s, m, cubeSize), createSolvedState(cubeSize));
    setScrambleQueue([]);
    setPlayState(scrambled);
    setUndoMoves([]);
    setRedoMoves([]);
    setPendingAnim(null);
    setLastMove('');
    setRunning(false);
    setArmed(true);
    setSolvedNow(false);
    setElapsedMs(0);
    setLastScrambleStr(sc.join(' '));
  };

  const handleReset = () => {
    setScrambleQueue([]);
    setPlayState(createSolvedState(cubeSize));
    setUndoMoves([]);
    setRedoMoves([]);
    setPendingAnim(null);
    setLastMove('');
    setRunning(false);
    setArmed(false);
    setSolvedNow(false);
    setElapsedMs(0);
    setLastScrambleStr('');
  };

  const handleUndo = () => {
    if (undoMoves.length === 0 || scrambleQueue.length > 0) return;
    const last = undoMoves[undoMoves.length - 1];
    const inv = invertMove(last);
    setUndoMoves((prev) => prev.slice(0, -1));
    setRedoMoves((prev) => [...prev, last]);
    setPlayState((prev) => applyMove(prev, inv, cubeSize));
    setLastMove(inv);
    setAnimSeq((id) => {
      const nextId = id + 1;
      setPendingAnim({ id: nextId, notation: inv });
      return nextId;
    });
  };

  const handleRedo = () => {
    if (redoMoves.length === 0 || scrambleQueue.length > 0) return;
    const next = redoMoves[redoMoves.length - 1];
    setRedoMoves((prev) => prev.slice(0, -1));
    setUndoMoves((prev) => [...prev, next]);
    setPlayState((prev) => applyMove(prev, next, cubeSize));
    setLastMove(next);
    setAnimSeq((id) => {
      const nextId = id + 1;
      setPendingAnim({ id: nextId, notation: next });
      return nextId;
    });
  };

  const wideSliceMoves =
    cubeSize === 3
      ? ['M', "M'", 'E', "E'", 'S', "S'"]
      : cubeSize >= 4
      ? ['Rw', "Rw'", 'Uw', "Uw'", 'Fw', "Fw'", '2R', "2R'", '2U', "2U'", '2F', "2F'"]
      : [];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      {/* Header Bar */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <Gamepad2 className="w-6 h-6 text-emerald-400" />
            <span>{t.play.title}</span>
            <span className="px-2 py-0.5 text-xs rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {cubeSize}×{cubeSize}
            </span>
          </h1>
          <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {t.play.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([2, 3, 4, 5] as CubeSize[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setCubeSize(sz)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                cubeSize === sz
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : isDark
                  ? 'bg-[#0f172a] border-[#253659] text-slate-200'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {sz}×{sz}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Area */}
      <div className="grid lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left: Interactive 3D Virtual Cube (contents on mobile so sticky spans move buttons) */}
        <div className="contents lg:block lg:col-span-7 lg:space-y-4">
          <div
            className={`relative h-[245px] sm:h-[360px] lg:h-[480px] rounded-2xl border overflow-hidden shadow-md lg:shadow-none ${
              pinCubeMobile ? 'mobile-cube-sticky' : ''
            } ${
              isDark
                ? 'bg-[#0b1120] border-[#253659]'
                : 'bg-slate-100 border-slate-200 shadow-sm'
            }`}
          >
            {/* Top HUD: Move Counter & Live Timer */}
            <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
              <div className="flex items-center gap-1.5 pointer-events-auto">
                <span className="px-2.5 py-1 rounded-xl bg-[#111c33]/90 text-slate-100 border border-white/10 text-[11px] sm:text-xs font-bold flex items-center gap-1 backdrop-blur-sm">
                  <TimerIcon className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-mono">{formatTimeMs(elapsedMs)}</span>
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-[#111c33]/90 text-slate-100 border border-white/10 text-[11px] sm:text-xs font-bold backdrop-blur-sm">
                  {t.play.movesLabel}: <span className="text-emerald-400 font-mono">{undoMoves.length}</span>
                </span>
                {lastMove && (
                  <span className="px-2.5 py-1 rounded-xl bg-blue-600/90 text-white font-mono text-xs font-extrabold hidden sm:inline">
                    {lastMove} · {getMoveDescription(lastMove, lang)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setPinCubeMobile((v) => !v)}
                  className={`lg:hidden px-2 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1 backdrop-blur-sm transition ${
                    pinCubeMobile
                      ? 'bg-blue-600/90 text-white border-blue-400'
                      : 'bg-[#111c33]/90 text-slate-200 border-white/15'
                  }`}
                >
                  {pinCubeMobile ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => setSwipeTurns(!swipeTurns)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center gap-1.5 backdrop-blur-sm transition ${
                    swipeTurns
                      ? 'bg-emerald-600/90 text-white border-emerald-400'
                      : 'bg-[#111c33]/90 text-slate-100 border-white/15'
                  }`}
                >
                  {swipeTurns ? <Hand className="w-3.5 h-3.5" /> : <Move3d className="w-3.5 h-3.5" />}
                  <span className="hidden xs:inline">{swipeTurns ? t.play.swipeOn : t.play.swipeOff}</span>
                </button>
              </div>
            </div>

            <Cube3DViewer
              size={cubeSize}
              state={playState}
              pendingAnimation={pendingAnim}
              animationSpeed={scrambleQueue.length > 0 ? Math.max(1.8, settings.animationSpeed) : settings.animationSpeed}
              enableSwipeTurns={swipeTurns}
              onSwipeMove={(notation) => executeManualMove(notation)}
            />
          </div>

          <p className="text-xs text-slate-300 px-1">{t.play.swipeHint}</p>

          {solvedNow && (
            <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
              <div className="text-sm font-bold text-emerald-300">
                {t.play.solvedBanner} ({formatTimeMs(elapsedMs)} · {undoMoves.length} {t.play.movesLabel})
              </div>
            </div>
          )}
        </div>

        {/* Right: Auto-Scramble, Undo/Redo, Move Pad */}
        <div className="lg:col-span-5 space-y-4">
          {/* Action Buttons */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleAutoScramble}
                disabled={scrambleQueue.length > 0}
                className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold hover:brightness-110 disabled:opacity-50 transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Dices className="w-4 h-4" />
                <span>{t.play.autoScramble}</span>
              </button>

              <button
                type="button"
                onClick={handleQuickScramble}
                className="py-3 px-3 rounded-2xl bg-blue-600 text-white text-xs font-extrabold hover:bg-blue-500 transition flex items-center justify-center gap-1.5"
              >
                <Zap className="w-4 h-4" />
                <span>{t.play.quickScramble}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoMoves.length === 0 || scrambleQueue.length > 0}
                className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-40 transition ${
                  isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>{t.play.undo}</span>
              </button>

              <button
                type="button"
                onClick={handleRedo}
                disabled={redoMoves.length === 0 || scrambleQueue.length > 0}
                className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-40 transition ${
                  isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Redo2 className="w-3.5 h-3.5" />
                <span>{t.play.redo}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition ${
                  isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.play.resetCube}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  applyFullState(playState);
                  setActiveTab('solver');
                }}
                className="py-2.5 rounded-xl bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 text-xs font-bold hover:bg-indigo-600/30 transition flex items-center justify-center gap-1"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span className="truncate">Solve</span>
              </button>
            </div>
          </div>

          {/* Outer Face Move Pad */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t.play.outerMoves}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {OUTER_ROWS.map(([cw, ccw, dbl]) => (
                <React.Fragment key={cw}>
                  {[cw, ccw, dbl].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => executeManualMove(m)}
                      className={`py-2.5 rounded-xl font-mono font-bold text-sm border transition active:scale-95 ${
                        isDark
                          ? 'bg-[#0f172a] border-[#253659] hover:border-emerald-500 text-slate-100'
                          : 'bg-slate-50 border-slate-200 hover:border-emerald-500 text-slate-800'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Wide & Slice Turns (for 3x3, 4x4, 5x5) */}
          {wideSliceMoves.length > 0 && (
            <div
              className={`rounded-2xl border p-4 space-y-2.5 ${
                isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
              }`}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t.play.wideSliceMoves}
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {wideSliceMoves.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => executeManualMove(m)}
                    className={`py-2 rounded-xl font-mono font-bold text-xs border transition active:scale-95 ${
                      isDark
                        ? 'bg-[#0f172a] border-[#253659] hover:border-blue-500 text-slate-100'
                        : 'bg-slate-50 border-slate-200 hover:border-blue-500 text-slate-800'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Whole Cube Rotations */}
          <div
            className={`rounded-2xl border p-4 space-y-2.5 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t.play.cubeRotations}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {ROTATION_BUTTONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => executeManualMove(m)}
                  className={`py-2 rounded-xl font-mono font-bold text-xs border transition active:scale-95 ${
                    isDark
                      ? 'bg-[#0f172a] border-[#253659] hover:border-amber-500 text-slate-100'
                      : 'bg-slate-50 border-slate-200 hover:border-amber-500 text-slate-800'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
