import React, { useEffect, useState } from 'react';
import { Check, Copy, Dices, ListChecks, Play, RotateCcw, Wand2 } from 'lucide-react';
import { applyMove, createSolvedState, generateScramble } from '../engine/cubeState';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { Cube3DViewer } from './Cube3DViewer';
import { CubeSize } from '../types/cube';

export const ScrambleView: React.FC = () => {
  const {
    cubeSize,
    setCubeSize,
    applyFullState,
    setActiveTab,
    settings,
  } = useAppStore();

  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const [currentScramble, setCurrentScramble] = useState<string[]>(() => generateScramble(cubeSize));
  const [batch, setBatch] = useState<string[][]>([]);
  const [copied, setCopied] = useState(false);

  const [previewState, setPreviewState] = useState(() =>
    currentScramble.reduce((s, m) => applyMove(s, m, cubeSize), createSolvedState(cubeSize))
  );
  const [animQueue, setAnimQueue] = useState<string[]>([]);
  const [pendingAnim, setPendingAnim] = useState<{ id: number; notation: string } | null>(null);
  const [animId, setAnimId] = useState(0);

  // Regenerate when cubeSize changes
  useEffect(() => {
    const sc = generateScramble(cubeSize);
    setCurrentScramble(sc);
    setAnimQueue([]);
    setPendingAnim(null);
    setPreviewState(
      sc.reduce((s, m) => applyMove(s, m, cubeSize), createSolvedState(cubeSize))
    );
  }, [cubeSize]);

  // Step through animation preview queue
  useEffect(() => {
    if (animQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      const [nextMove, ...rest] = animQueue;
      setPreviewState((prev) => applyMove(prev, nextMove, cubeSize));
      const nextId = animId + 1;
      setAnimId(nextId);
      setPendingAnim({ id: nextId, notation: nextMove });
      setAnimQueue(rest);
    }, Math.max(180, 420 / settings.animationSpeed));
    return () => window.clearTimeout(timer);
  }, [animQueue, cubeSize, animId, settings.animationSpeed]);

  const handleGenerateOne = () => {
    const sc = generateScramble(cubeSize);
    setCurrentScramble(sc);
    setAnimQueue([]);
    setPendingAnim(null);
    setPreviewState(
      sc.reduce((s, m) => applyMove(s, m, cubeSize), createSolvedState(cubeSize))
    );
  };

  const handleAnimateScramble = () => {
    setPreviewState(createSolvedState(cubeSize));
    setPendingAnim(null);
    setAnimQueue([...currentScramble]);
  };

  const handleReset = () => {
    setAnimQueue([]);
    setPendingAnim(null);
    setPreviewState(createSolvedState(cubeSize));
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleOpenInSolver = (sc: string[]) => {
    const scrambled = sc.reduce((s, m) => applyMove(s, m, cubeSize), createSolvedState(cubeSize));
    applyFullState(scrambled);
    setActiveTab('solver');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div
        className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
          <Dices className="w-6 h-6 text-emerald-400" />
          <span>{t.scramble.title}</span>
        </h1>

        <div className="flex items-center gap-1.5">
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

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div
          className={`lg:col-span-6 h-[340px] sm:h-[400px] rounded-2xl border overflow-hidden ${
            isDark
              ? 'bg-[#0b1120] border-[#253659]'
              : 'bg-slate-100 border-slate-200 shadow-sm'
          }`}
        >
          <Cube3DViewer
            size={cubeSize}
            state={previewState}
            pendingAnimation={pendingAnim}
            animationSpeed={Math.max(1.5, settings.animationSpeed)}
          />
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div
            className={`rounded-2xl border p-5 space-y-4 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="p-4 rounded-2xl bg-[#0f172a]/75 border border-[#253659] font-mono text-sm sm:text-base font-bold leading-relaxed text-emerald-300">
              {currentScramble.join(' ')}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleGenerateOne}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 transition flex items-center gap-1.5"
              >
                <Dices className="w-4 h-4" />
                <span>{t.scramble.generateOne}</span>
              </button>

              <button
                type="button"
                onClick={handleAnimateScramble}
                className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-500 transition flex items-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{t.scramble.animatePreview}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy(currentScramble.join(' '))}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 ${
                  isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                }`}
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? t.scramble.copied : t.scramble.copy}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 ${
                  isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.scramble.reset}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#253659]">
              <button
                type="button"
                onClick={() => handleOpenInSolver(currentScramble)}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold hover:brightness-110 transition flex items-center gap-1.5"
              >
                <Wand2 className="w-4 h-4" />
                <span>{t.scramble.openInSolver}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setBatch(Array.from({ length: 5 }, () => generateScramble(cubeSize)))
                }
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 ${
                  isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                }`}
              >
                <ListChecks className="w-4 h-4 text-amber-400" />
                <span>{t.scramble.generateBatch}</span>
              </button>
            </div>
          </div>

          {batch.length > 0 && (
            <div
              className={`rounded-2xl border p-5 space-y-3 ${
                isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
              }`}
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t.scramble.batchTitle}
              </h2>
              <div className="space-y-2">
                {batch.map((sc, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <span className="font-mono text-xs break-all">
                      <strong className="text-slate-300 mr-2">#{i + 1}</strong>
                      {sc.join(' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenInSolver(sc)}
                      className="px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-400 text-[11px] font-bold shrink-0 hover:bg-blue-600/30"
                    >
                      Solve
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
