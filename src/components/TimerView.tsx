import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, RefreshCw, RotateCcw, Square, Timer as TimerIcon, Trash2, Trophy } from 'lucide-react';
import { generateScramble } from '../engine/cubeState';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { CubeSize } from '../types/cube';

type TimerPhase = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running';

export function formatTimeMs(ms: number): string {
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(2).padStart(5, '0');
  return mins > 0 ? `${mins}:${secs}` : `${(ms / 1000).toFixed(2)}s`;
}

function calcWcaAverage(times: number[], windowSize: number): number | null {
  if (times.length < windowSize) return null;
  const slice = [...times.slice(0, windowSize)].sort((a, b) => a - b);
  const trimmed = slice.slice(1, -1);
  return Math.round(trimmed.reduce((a, b) => a + b, 0) / trimmed.length);
}

export const TimerView: React.FC = () => {
  const {
    cubeSize,
    setCubeSize,
    settings,
    updateSettings,
    solveHistory,
    addSolveRecord,
    removeSolveRecord,
  } = useAppStore();

  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const [scramble, setScramble] = useState<string[]>(() => generateScramble(cubeSize));
  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [inspectionLeft, setInspectionLeft] = useState<number>(settings.inspectionSeconds);
  const [wcaHoldMode, setWcaHoldMode] = useState<boolean>(false);

  const startTimeRef = useRef<number>(0);
  const holdTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const phaseRef = useRef<TimerPhase>(phase);
  phaseRef.current = phase;

  useEffect(() => {
    setScramble(generateScramble(cubeSize));
    setElapsedMs(0);
    setPhase('idle');
  }, [cubeSize]);

  // Running animation frame loop
  useEffect(() => {
    if (phase !== 'running') {
      cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = () => {
      setElapsedMs(Math.round(performance.now() - startTimeRef.current));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase]);

  // Inspection countdown
  useEffect(() => {
    if (phase !== 'inspecting') return;
    if (inspectionLeft <= 0) return;
    const id = window.setTimeout(() => {
      setInspectionLeft((v) => Math.max(0, v - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, inspectionLeft]);

  const startTimerNow = useCallback(() => {
    startTimeRef.current = performance.now();
    setElapsedMs(0);
    setPhase('running');
  }, []);

  const stopTimer = useCallback(() => {
    if (phaseRef.current !== 'running') return;
    const finalMs = Math.max(10, Math.round(performance.now() - startTimeRef.current));
    setElapsedMs(finalMs);
    setPhase('idle');

    void addSolveRecord({
      size: cubeSize,
      scramble: scramble.join(' '),
      solveTimeMs: finalMs,
      method: 'Speedcube Timer',
      source: 'timer',
    });
    setScramble(generateScramble(cubeSize));
  }, [addSolveRecord, cubeSize, scramble]);

  const resetTimer = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setElapsedMs(0);
    setPhase('idle');
  }, []);

  const beginInteraction = useCallback(() => {
    if (phaseRef.current === 'running') {
      stopTimer();
      return;
    }

    if (phaseRef.current === 'idle' && settings.inspectionEnabled) {
      setInspectionLeft(settings.inspectionSeconds);
      setPhase('inspecting');
      return;
    }

    if (!wcaHoldMode) {
      // Instant mode: start immediately!
      startTimerNow();
      return;
    }

    // WCA Hold mode: hold 250ms until green, then release to start
    if (phaseRef.current === 'holding' || phaseRef.current === 'ready') return;
    setPhase('holding');
    holdTimerRef.current = window.setTimeout(() => {
      setPhase('ready');
    }, 250);
  }, [settings.inspectionEnabled, settings.inspectionSeconds, startTimerNow, stopTimer, wcaHoldMode]);

  const endInteraction = useCallback(() => {
    if (!wcaHoldMode) return;
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (phaseRef.current === 'ready') {
      startTimerNow();
    } else if (phaseRef.current === 'holding') {
      setPhase(settings.inspectionEnabled ? 'inspecting' : 'idle');
    }
  }, [settings.inspectionEnabled, startTimerNow, wcaHoldMode]);

  // Keyboard spacebar support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLButtonElement
      ) {
        return;
      }
      if (phaseRef.current === 'running') {
        e.preventDefault();
        stopTimer();
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        beginInteraction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        endInteraction();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [beginInteraction, endInteraction, stopTimer]);

  const sizeSolves = useMemo(
    () => solveHistory.filter((r) => r.size === cubeSize && r.source === 'timer'),
    [solveHistory, cubeSize]
  );

  const times = useMemo(() => sizeSolves.map((s) => s.solveTimeMs), [sizeSolves]);
  const bestTime = times.length > 0 ? Math.min(...times) : null;
  const ao5 = calcWcaAverage(times, 5);
  const ao12 = calcWcaAverage(times, 12);

  const timerColor =
    phase === 'ready'
      ? 'text-emerald-400'
      : phase === 'holding'
      ? 'text-rose-400'
      : phase === 'inspecting'
      ? 'text-amber-400'
      : phase === 'running'
      ? 'text-sky-400'
      : isDark
      ? 'text-white'
      : 'text-slate-900';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Cube Size */}
      <div
        className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
          <TimerIcon className="w-6 h-6 text-amber-400" />
          <span>{t.timer.title}</span>
        </h1>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={settings.inspectionEnabled}
              onChange={(e) => updateSettings({ inspectionEnabled: e.target.checked })}
              className="w-4 h-4 accent-amber-500"
            />
            <span>{t.timer.inspection}</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={wcaHoldMode}
              onChange={(e) => setWcaHoldMode(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
            <span>{t.timer.wcaHoldMode}</span>
          </label>

          <div className="flex items-center gap-1">
            {([2, 3, 4, 5] as CubeSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setCubeSize(sz)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                  cubeSize === sz
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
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
      </div>

      {/* Scramble Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'
        }`}
      >
        <div className="font-mono text-sm sm:text-base font-bold text-blue-400">
          {scramble.join(' ')}
        </div>
        <button
          type="button"
          onClick={() => setScramble(generateScramble(cubeSize))}
          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
            isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t.timer.newScramble}</span>
        </button>
      </div>

      {/* Main Interactive Timer Pad */}
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          beginInteraction();
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          endInteraction();
        }}
        className={`select-none touch-none cursor-pointer rounded-2xl border py-14 sm:py-20 px-6 text-center transition ${
          phase === 'ready'
            ? 'border-emerald-500 bg-emerald-500/10'
            : phase === 'holding'
            ? 'border-rose-500 bg-rose-500/10'
            : phase === 'running'
            ? 'border-sky-500/60 bg-sky-500/5'
            : isDark
            ? 'bg-[#111c33] border-[#253659] hover:border-[#334b78]'
            : 'bg-white border-slate-200 shadow-md'
        }`}
      >
        <div className={`font-mono text-6xl sm:text-8xl font-extrabold tracking-tight ${timerColor}`}>
          {phase === 'inspecting' ? `${inspectionLeft}` : formatTimeMs(elapsedMs)}
        </div>
        <p className="text-xs sm:text-sm text-slate-300 mt-5 max-w-md mx-auto">
          <span className="hidden sm:inline">{t.timer.readyHintDesktop}</span>
          <span className="sm:hidden">{t.timer.readyHintMobile}</span>
        </p>
        {phase === 'inspecting' && (
          <p className="text-xs font-bold text-amber-400 mt-2">{t.timer.inspectionActive}</p>
        )}
      </div>

      {/* Explicit Start / Stop / Reset Action Buttons */}
      <div className="flex items-center justify-center gap-3">
        {phase === 'running' ? (
          <button
            type="button"
            onClick={stopTimer}
            className="px-8 py-3.5 rounded-2xl bg-rose-600 text-white font-extrabold text-sm hover:bg-rose-500 transition shadow-sm flex items-center gap-2"
          >
            <Square className="w-4 h-4 fill-current" />
            <span>{t.timer.stopBtn}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={startTimerNow}
            className="px-8 py-3.5 rounded-2xl bg-emerald-600 text-white font-extrabold text-sm hover:bg-emerald-500 transition shadow-sm flex items-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{t.timer.startBtn}</span>
          </button>
        )}

        <button
          type="button"
          onClick={resetTimer}
          className={`px-6 py-3.5 rounded-2xl border font-bold text-sm flex items-center gap-2 transition ${
            isDark
              ? 'border-[#334b78] bg-[#0f172a] text-slate-100 hover:bg-[#192847]'
              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          <span>{t.timer.resetBtn}</span>
        </button>
      </div>

      {/* Statistics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'}`}>
          <div className="text-xs text-slate-300 font-semibold flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.timer.best}</span>
          </div>
          <div className="text-2xl font-extrabold font-mono text-amber-400 mt-1">
            {bestTime !== null ? formatTimeMs(bestTime) : '--'}
          </div>
        </div>
        <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'}`}>
          <div className="text-xs text-slate-300 font-semibold">{t.timer.ao5}</div>
          <div className="text-2xl font-extrabold font-mono text-blue-400 mt-1">
            {ao5 !== null ? formatTimeMs(ao5) : '--'}
          </div>
        </div>
        <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'}`}>
          <div className="text-xs text-slate-300 font-semibold">{t.timer.ao12}</div>
          <div className="text-2xl font-extrabold font-mono text-emerald-400 mt-1">
            {ao12 !== null ? formatTimeMs(ao12) : '--'}
          </div>
        </div>
        <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'}`}>
          <div className="text-xs text-slate-300 font-semibold">{t.timer.solvesCount}</div>
          <div className="text-2xl font-extrabold font-mono mt-1">{sizeSolves.length}</div>
        </div>
      </div>

      {/* Recent Solves for Current Cube Size */}
      {sizeSolves.length > 0 && (
        <div
          className={`rounded-2xl border p-5 space-y-3 ${
            isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {cubeSize}×{cubeSize} Recent Times
          </div>
          <div className="flex flex-wrap gap-2">
            {sizeSolves.slice(0, 20).map((s) => (
              <div
                key={s.id}
                className={`px-3 py-1.5 rounded-xl border text-xs font-mono flex items-center gap-2 ${
                  s.isPersonalBest
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-bold'
                    : isDark
                    ? 'bg-[#0f172a]/75 border-[#253659] text-slate-100'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <span>{formatTimeMs(s.solveTimeMs)}</span>
                <button
                  type="button"
                  onClick={() => void removeSolveRecord(s.id)}
                  className="text-slate-500 hover:text-rose-400"
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
