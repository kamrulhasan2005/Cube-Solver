import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { applyMove, createSolvedState, getMoveDescription } from '../engine/cubeState';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { Cube3DViewer } from './Cube3DViewer';

interface Exercise {
  id: string;
  title: string;
  titleBn: string;
  desc: string;
  descBn: string;
  moves: string[];
}

const EXERCISES: Exercise[] = [
  {
    id: 'sexy-move',
    title: 'Right Trigger ("Sexy Move")',
    titleBn: 'রাইট ট্রিগার (R U R\' U\')',
    desc: 'The most essential 4-move trigger used in beginner corners, F2L, and OLL.',
    descBn: 'সবচেয়ে গুরুত্বপূর্ণ ৪-চালের ট্রিগার — কর্নার ও F2L মেলানোর ভিত্তি।',
    moves: ['R', 'U', "R'", "U'"],
  },
  {
    id: 'left-trigger',
    title: 'Left Trigger (L\' U\' L U)',
    titleBn: 'লেফট ট্রিগার (L\' U\' L U)',
    desc: 'Mirror trigger for inserting left-hand corners and middle edges.',
    descBn: 'বাম হাতের কর্নার ও মাঝের স্তরের এজ ঢোকানোর মিরর ট্রিগার।',
    moves: ["L'", "U'", 'L', 'U'],
  },
  {
    id: 'sune',
    title: 'Sune Algorithm',
    titleBn: 'সুন (Sune) অ্যালগরিদম',
    desc: 'Classic OLL & Last Layer edge alignment algorithm.',
    descBn: 'শেষ স্তরের এজ ও কর্নার ওরিয়েন্টেশনের জনপ্রিয় অ্যালগরিদম।',
    moves: ['R', 'U', "R'", 'U', 'R', 'U2', "R'"],
  },
  {
    id: 'oll-cross',
    title: 'Yellow Cross Trigger',
    titleBn: 'হলুদ ক্রস তৈরি (F R U R\' U\' F\')',
    desc: 'Forms the top cross during Last Layer solving.',
    descBn: 'উপরের স্তরে হলুদ ক্রস তৈরির সহজ অ্যালগরিদম।',
    moves: ['F', 'R', 'U', "R'", "U'", "F'"],
  },
];

const BASIC_MOVES = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"];

export const PracticeView: React.FC = () => {
  const {
    cubeSize,
    practiceProgress,
    recordPracticeMove,
    markExerciseCompleted,
    settings,
  } = useAppStore();

  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const [practiceState, setPracticeState] = useState(() => createSolvedState(cubeSize));
  const [pendingAnim, setPendingAnim] = useState<{ id: number; notation: string } | null>(null);
  const [animSeq, setAnimSeq] = useState(0);
  const [lastMove, setLastMove] = useState<string>('R');

  const [activeExercise, setActiveExercise] = useState<Exercise>(EXERCISES[0]);
  const [exProgressIdx, setExProgressIdx] = useState(0);
  const [demoQueue, setDemoQueue] = useState<string[]>([]);

  useEffect(() => {
    setPracticeState(createSolvedState(cubeSize));
    setDemoQueue([]);
    setPendingAnim(null);
  }, [cubeSize]);

  useEffect(() => {
    if (demoQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      const [m, ...rest] = demoQueue;
      setPracticeState((s) => applyMove(s, m, cubeSize));
      const nextId = animSeq + 1;
      setAnimSeq(nextId);
      setPendingAnim({ id: nextId, notation: m });
      setLastMove(m);
      setDemoQueue(rest);
    }, Math.max(380, 900 / Math.max(0.25, settings.animationSpeed)));
    return () => window.clearTimeout(timer);
  }, [demoQueue, cubeSize, animSeq, settings.animationSpeed]);

  const execMove = (notation: string) => {
    setPracticeState((s) => applyMove(s, notation, cubeSize));
    const nextId = animSeq + 1;
    setAnimSeq(nextId);
    setPendingAnim({ id: nextId, notation });
    setLastMove(notation);
    recordPracticeMove(notation);

    // Check guided exercise progress
    const expected = activeExercise.moves[exProgressIdx];
    if (notation === expected) {
      const nextStep = exProgressIdx + 1;
      if (nextStep >= activeExercise.moves.length) {
        markExerciseCompleted(activeExercise.id);
        setExProgressIdx(0);
      } else {
        setExProgressIdx(nextStep);
      }
    }
  };

  const resetPractice = () => {
    setDemoQueue([]);
    setPendingAnim(null);
    setExProgressIdx(0);
    setPracticeState(createSolvedState(cubeSize));
  };

  const totalCompleted = practiceProgress.completedExercises.length;
  const totalPracticedMoves = Object.values(practiceProgress.practicedMoves).reduce(
    (a, b) => a + b,
    0
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div
        className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <SlidersHorizontal className="w-6 h-6 text-violet-400" />
            <span>{t.practice.title}</span>
          </h1>
          <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {t.practice.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold">
          <div className="px-3 py-1.5 rounded-xl bg-violet-500/15 text-violet-300 border border-violet-500/30">
            {t.practice.progressLabel}: {totalCompleted}/{EXERCISES.length}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-blue-500/15 text-blue-300 border border-blue-500/30">
            Moves: {totalPracticedMoves}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* 3D Practice Cube */}
        <div className="contents lg:block lg:col-span-6 lg:space-y-4">
          <div
            className={`relative mobile-cube-sticky h-[230px] sm:h-[340px] lg:h-[400px] rounded-2xl border overflow-hidden shadow-md lg:shadow-none ${
              isDark
                ? 'bg-[#0b1120] border-[#253659]'
                : 'bg-slate-100 border-slate-200 shadow-sm'
            }`}
          >
            <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-xl bg-[#111c33] border border-white/10 text-xs text-slate-100">
              <strong className="font-mono text-violet-400 mr-2">{lastMove}</strong>
              <span>{getMoveDescription(lastMove, lang)}</span>
            </div>
            <Cube3DViewer
              size={cubeSize}
              state={practiceState}
              pendingAnimation={pendingAnim}
              animationSpeed={settings.animationSpeed}
            />
          </div>

          {/* Interactive Move Pad */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t.practice.freeMoves}
              </span>
              <button
                type="button"
                onClick={resetPractice}
                className="text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.practice.resetCube}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {BASIC_MOVES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => execMove(m)}
                  className={`py-2.5 rounded-xl font-mono font-bold text-sm border transition active:scale-95 ${
                    isDark
                      ? 'bg-[#0f172a] border-[#253659] hover:border-violet-500 text-slate-100'
                      : 'bg-slate-50 border-slate-200 hover:border-violet-400 text-slate-800'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Guided Exercises */}
        <div className="lg:col-span-6 space-y-4">
          <div
            className={`rounded-2xl border p-5 space-y-4 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>{lang === 'bn' ? activeExercise.titleBn : activeExercise.title}</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetPractice();
                  setDemoQueue([...activeExercise.moves]);
                }}
                className="px-3 py-1.5 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-500 transition flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t.practice.demonstrate}</span>
              </button>
            </div>

            <p className={`text-xs ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
              {lang === 'bn' ? activeExercise.descBn : activeExercise.desc}
            </p>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">{t.practice.targetPrompt}</div>
              <div className="flex flex-wrap gap-2">
                {activeExercise.moves.map((m, idx) => {
                  const done = idx < exProgressIdx;
                  const active = idx === exProgressIdx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => execMove(m)}
                      className={`px-4 py-2 rounded-xl font-mono font-bold text-base border transition ${
                        active
                          ? 'bg-violet-600 text-white border-violet-400 ring-2 ring-violet-400/40'
                          : done
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                          : isDark
                          ? 'bg-[#0f172a] border-[#253659] text-slate-200'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t.practice.exercisesTitle}
            </h3>
            {EXERCISES.map((ex) => {
              const completed = practiceProgress.completedExercises.includes(ex.id);
              const selected = activeExercise.id === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setActiveExercise(ex);
                    setExProgressIdx(0);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    selected
                      ? 'border-violet-500 bg-violet-500/10'
                      : isDark
                      ? 'border-[#253659] bg-[#111c33] hover:bg-[#0f172a]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">{lang === 'bn' ? ex.titleBn : ex.title}</div>
                    <div className="text-xs text-slate-300 font-mono mt-0.5">{ex.moves.join(' ')}</div>
                  </div>
                  {completed && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.practice.completed}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
