import React, { useMemo, useState } from 'react';
import { History, Trash2, Trophy } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { CubeSize } from '../types/cube';
import { formatTimeMs } from './TimerView';

export const HistoryView: React.FC = () => {
  const { solveHistory, removeSolveRecord, wipeSolveHistory, settings } = useAppStore();
  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const [filterSize, setFilterSize] = useState<'all' | CubeSize>('all');

  const filtered = useMemo(() => {
    if (filterSize === 'all') return solveHistory;
    return solveHistory.filter((r) => r.size === filterSize);
  }, [solveHistory, filterSize]);

  const timerFiltered = filtered.filter((r) => r.source === 'timer');
  const bestTimer =
    timerFiltered.length > 0 ? Math.min(...timerFiltered.map((r) => r.solveTimeMs)) : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div
        className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
          <History className="w-6 h-6 text-indigo-400" />
          <span>{t.history.title}</span>
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 2, 3, 4, 5] as const).map((sz) => (
            <button
              key={String(sz)}
              type="button"
              onClick={() => setFilterSize(sz)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                filterSize === sz
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : isDark
                  ? 'bg-[#0f172a] border-[#253659] text-slate-200'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {sz === 'all' ? t.history.filterAll : `${sz}×${sz}`}
            </button>
          ))}

          {solveHistory.length > 0 && (
            <button
              type="button"
              onClick={() => void wipeSolveHistory()}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 transition flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.history.clearAll}</span>
            </button>
          )}
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'}`}>
          <div className="text-xs text-slate-300 font-semibold">Total Records</div>
          <div className="text-2xl font-extrabold mt-1">{filtered.length}</div>
        </div>
        <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'}`}>
          <div className="text-xs text-slate-300 font-semibold flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Personal Best (Timer)</span>
          </div>
          <div className="text-2xl font-extrabold font-mono text-amber-400 mt-1">
            {bestTimer !== null ? formatTimeMs(bestTimer) : '--'}
          </div>
        </div>
        <div className={`p-4 rounded-2xl border col-span-2 sm:col-span-1 ${isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'}`}>
          <div className="text-xs text-slate-300 font-semibold">Solver Runs</div>
          <div className="text-2xl font-extrabold text-blue-400 mt-1">
            {filtered.filter((r) => r.source === 'solver').length}
          </div>
        </div>
      </div>

      {/* Records List */}
      {filtered.length === 0 ? (
        <div
          className={`rounded-2xl border p-12 text-center text-sm text-slate-300 ${
            isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'
          }`}
        >
          {t.history.empty}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((rec) => (
            <div
              key={rec.id}
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
              }`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-blue-500/15 text-blue-400 text-xs font-extrabold">
                    {rec.size}×{rec.size}
                  </span>
                  <span className="font-mono font-extrabold text-sm">
                    {rec.source === 'timer'
                      ? formatTimeMs(rec.solveTimeMs)
                      : `${rec.solveTimeMs} ms`}
                  </span>
                  {rec.isPersonalBest && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-400 text-[10px] font-bold">
                      {t.history.pbBadge}
                    </span>
                  )}
                  {rec.moveCount !== undefined && (
                    <span className="text-xs text-emerald-400 font-semibold">
                      {rec.moveCount} {t.history.moves}
                    </span>
                  )}
                  <span className="text-xs text-slate-300">· {rec.method}</span>
                </div>
                <div className="text-xs font-mono text-slate-300 truncate">
                  {rec.scramble}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-500">
                  {new Date(rec.timestamp).toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => void removeSolveRecord(rec.id)}
                  className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 transition"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
