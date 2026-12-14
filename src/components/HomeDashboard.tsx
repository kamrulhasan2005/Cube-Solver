import React from 'react';
import {
  ArrowUpRight,
  Camera,
  Dices,
  Gamepad2,
  GraduationCap,
  History,
  Palette,
  Play,
  Settings,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import { CubeSize } from '../types/cube';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { createSolvedState, isEditableComplete } from '../engine/cubeState';
import { Cube3DViewer } from './Cube3DViewer';

const CUBE_DESCRIPTIONS: Record<CubeSize, { name: string; nameBn: string; sub: string }> = {
  2: { name: 'Pocket Cube', nameBn: 'পকেট কিউব', sub: 'Optimal ≤11 HTM' },
  3: { name: 'Standard Cube', nameBn: 'স্ট্যান্ডার্ড কিউব', sub: 'Kociemba + LBL' },
  4: { name: "Rubik's Revenge", nameBn: 'রুবিক্স রিভেঞ্জ', sub: 'Reduction + Parity' },
  5: { name: "Professor's Cube", nameBn: 'প্রফেসরস কিউব', sub: 'Reduction Engine' },
};

export const HomeDashboard: React.FC = () => {
  const {
    cubeSize,
    setCubeSize,
    cubeState,
    setActiveTab,
    setSettingsOpen,
    scrambleCube,
    settings,
  } = useAppStore();

  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const featureCards = [
    {
      title: t.home.cards.manualTitle,
      desc: t.home.cards.manualDesc,
      icon: <Palette className="w-4 h-4" />,
      badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      badgeLight: 'bg-blue-50 text-blue-600 border-blue-200',
      bar: 'bg-blue-500',
      action: () => setActiveTab('solver'),
    },
    {
      title: t.nav.play,
      desc: t.play.subtitle,
      icon: <Gamepad2 className="w-4 h-4" />,
      badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      badgeLight: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      bar: 'bg-emerald-500',
      action: () => setActiveTab('play'),
    },
    {
      title: t.home.cards.scanTitle,
      desc: t.home.cards.scanDesc,
      icon: <Camera className="w-4 h-4" />,
      badge: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
      badgeLight: 'bg-orange-50 text-orange-600 border-orange-200',
      bar: 'bg-orange-500',
      action: () => setActiveTab('scanner'),
    },
    {
      title: t.home.cards.scrambleTitle,
      desc: t.home.cards.scrambleDesc,
      icon: <Dices className="w-4 h-4" />,
      badge: 'bg-red-500/15 text-red-400 border-red-500/30',
      badgeLight: 'bg-red-50 text-red-600 border-red-200',
      bar: 'bg-red-500',
      action: () => setActiveTab('scramble'),
    },
    {
      title: t.home.cards.timerTitle,
      desc: t.home.cards.timerDesc,
      icon: <Timer className="w-4 h-4" />,
      badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      badgeLight: 'bg-amber-50 text-amber-600 border-amber-200',
      bar: 'bg-amber-500',
      action: () => setActiveTab('timer'),
    },
    {
      title: t.home.cards.practiceTitle,
      desc: t.home.cards.practiceDesc,
      icon: <SlidersHorizontal className="w-4 h-4" />,
      badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      badgeLight: 'bg-cyan-50 text-cyan-600 border-cyan-200',
      bar: 'bg-cyan-500',
      action: () => setActiveTab('practice'),
    },
    {
      title: t.home.cards.tutorialTitle,
      desc: t.home.cards.tutorialDesc,
      icon: <GraduationCap className="w-4 h-4" />,
      badge: 'bg-green-500/15 text-green-400 border-green-500/30',
      badgeLight: 'bg-green-50 text-green-600 border-green-200',
      bar: 'bg-green-500',
      action: () => setActiveTab('tutorial'),
    },
    {
      title: t.home.cards.historyTitle,
      desc: t.home.cards.historyDesc,
      icon: <History className="w-4 h-4" />,
      badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      badgeLight: 'bg-sky-50 text-sky-600 border-sky-200',
      bar: 'bg-sky-500',
      action: () => setActiveTab('history'),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-10">
      {/* Midnight Navy & Rubik-Inspired Hero */}
      <section
        className={`relative overflow-hidden rounded-2xl border p-6 sm:p-10 ${
          isDark
            ? 'bg-[#111c33] border-[#253659] studio-grid-dark shadow-xl'
            : 'bg-white border-slate-200 shadow-sm studio-grid-light'
        }`}
      >
        {/* Top 6-face Rubik color strip */}
        <div className="absolute top-0 inset-x-0 h-1 grid grid-cols-6">
          <span className="bg-[#ef4444]" />
          <span className="bg-[#f97316]" />
          <span className="bg-[#facc15]" />
          <span className="bg-[#16a34a]" />
          <span className="bg-[#2563eb]" />
          <span className={isDark ? 'bg-slate-200' : 'bg-slate-700'} />
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider border border-blue-500/30 bg-blue-500/15 text-blue-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>{t.home.heroBadge}</span>
            </div>

            <h1
              className={`font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {t.home.heroTitle}
            </h1>

            <p className={`text-sm sm:text-base max-w-xl leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {t.home.heroSubtitle}
            </p>

            {/* Cube Size Selector */}
            <div className="space-y-2">
              <p className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {t.home.selectSize}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {([2, 3, 4, 5] as CubeSize[]).map((sz) => {
                  const active = cubeSize === sz;
                  const meta = CUBE_DESCRIPTIONS[sz];
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setCubeSize(sz)}
                      className={`p-3 rounded-xl border text-left transition ${
                        active
                          ? isDark
                            ? 'bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-950/50'
                            : 'bg-blue-600 text-white border-blue-600 shadow-md'
                          : isDark
                          ? 'bg-[#0b1120]/90 border-[#253659] text-slate-100 hover:border-blue-400/50'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-blue-300'
                      }`}
                    >
                      <div className="font-mono text-base font-bold">
                        {sz}×{sz}
                      </div>
                      <div className={`text-xs font-semibold mt-0.5 ${active ? 'text-blue-50' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        {lang === 'bn' ? meta.nameBn : meta.name}
                      </div>
                      <div className={`text-[10px] font-mono mt-0.5 ${active ? 'text-blue-100' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {meta.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('solver')}
                className="px-5 py-3 rounded-xl font-semibold text-sm bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-950/30 active:scale-[0.99] transition flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{t.home.startSolving}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('play')}
                className={`px-4 py-3 rounded-xl font-semibold text-sm border transition flex items-center gap-2 ${
                  isDark
                    ? 'bg-[#0b1120] border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                <Gamepad2 className="w-4 h-4" />
                <span>{t.nav.play}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('scanner')}
                className={`px-4 py-3 rounded-xl font-semibold text-sm border transition flex items-center gap-2 ${
                  isDark
                    ? 'bg-[#0b1120] border-[#253659] text-slate-200 hover:border-orange-400/50'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Camera className="w-4 h-4 text-orange-400" />
                <span>{t.home.cameraScan}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  scrambleCube();
                  setActiveTab('solver');
                }}
                className={`px-4 py-3 rounded-xl font-semibold text-sm border transition flex items-center gap-2 ${
                  isDark
                    ? 'bg-[#0b1120] border-[#253659] text-slate-200 hover:border-amber-400/50'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Dices className="w-4 h-4 text-amber-400" />
                <span>{t.solver.scrambleNow}</span>
              </button>
            </div>
          </div>

          {/* Interactive 3D Cube Showcase */}
          <div className="lg:col-span-5">
            <div
              className={`relative h-[300px] sm:h-[360px] rounded-2xl border overflow-hidden ${
                isDark
                  ? 'bg-[#0b1120] border-[#253659]'
                  : 'bg-slate-100 border-slate-200'
              }`}
            >
              <div
                className={`absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border ${
                  isDark
                    ? 'bg-[#111c33]/90 text-slate-200 border-[#253659]'
                    : 'bg-white/90 text-slate-700 border-slate-200'
                }`}
              >
                {cubeSize}×{cubeSize} • 360° Interactive
              </div>
              <Cube3DViewer
                size={cubeSize}
                state={isEditableComplete(cubeState) ? cubeState : createSolvedState(cubeSize)}
                autoRotate
              />
            </div>
          </div>
        </div>
      </section>

      {/* Feature Suite Grid — Clean Colorful Rubik Accents */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className={`font-display text-lg sm:text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {t.home.featuresTitle}
          </h2>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className={`text-xs font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
              isDark
                ? 'border-[#253659] bg-[#111c33] text-slate-200 hover:border-blue-400/50'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t.home.cards.settingsTitle}</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {featureCards.map((card, i) => (
            <button
              key={i}
              type="button"
              onClick={card.action}
              className={`group relative overflow-hidden text-left p-4 rounded-xl border transition ${
                isDark
                  ? 'bg-[#111c33] border-[#253659] hover:border-blue-400/60'
                  : 'bg-white border-slate-200 hover:border-blue-400 shadow-xs'
              }`}
            >
              <span className={`absolute top-0 inset-x-0 h-[3px] ${card.bar}`} />
              <div className="flex items-center justify-between mb-3 pt-1">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
                    isDark ? card.badge : card.badgeLight
                  }`}
                >
                  {card.icon}
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition" />
              </div>
              <h3 className={`font-display font-bold text-sm mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {card.title}
              </h3>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {card.desc}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
