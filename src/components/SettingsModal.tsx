import React from 'react';
import { X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { SolverMode } from '../types/cube';

export const SettingsModal: React.FC = () => {
  const { settingsOpen, setSettingsOpen, settings, updateSettings } = useAppStore();
  if (!settingsOpen) return null;

  const t = translations[settings.language];
  const isDark = settings.theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-5 ${
          isDark ? 'bg-[#111c33] border-[#253659] text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">{t.settings.title}</h2>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className={`p-1.5 rounded-lg transition ${
              isDark ? 'hover:bg-[#192847] text-slate-300' : 'hover:bg-slate-100 text-slate-500'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Theme */}
        <div className="space-y-2">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400">
            {t.settings.theme}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['dark', 'light'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateSettings({ theme: mode })}
                className={`py-2.5 rounded-xl text-xs font-semibold border transition ${
                  settings.theme === mode
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDark
                    ? 'bg-[#0b1120] border-[#253659] text-slate-200'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {mode === 'dark' ? t.settings.dark : t.settings.light}
              </button>
            ))}
          </div>
        </div>

        {/* Language */}
        <div className="space-y-2">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400">
            {t.settings.language}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'en' as const, label: 'English' },
              { id: 'bn' as const, label: 'বাংলা (Bengali)' },
            ].map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => updateSettings({ language: l.id })}
                className={`py-2.5 rounded-xl text-xs font-semibold border transition ${
                  settings.language === l.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDark
                    ? 'bg-[#0b1120] border-[#253659] text-slate-200'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {/* Animation Speed */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">{t.settings.animSpeed}</span>
            <span className="font-mono">{settings.animationSpeed.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min="0.25"
            max="3.0"
            step="0.25"
            value={settings.animationSpeed}
            onChange={(e) => updateSettings({ animationSpeed: parseFloat(e.target.value) })}
            className="w-full accent-blue-600"
          />
        </div>

        {/* Default Solver Mode */}
        <div className="space-y-2">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400">
            {t.settings.defaultMode}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['auto', 'beginner', 'advanced'] as SolverMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => updateSettings({ defaultSolverMode: m })}
                className={`py-2 rounded-xl text-xs font-semibold border transition ${
                  settings.defaultSolverMode === m
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDark
                    ? 'bg-[#0b1120] border-[#253659] text-slate-200'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {t.solver.modes[m]}
              </button>
            ))}
          </div>
        </div>

        {/* Inspection Toggle */}
        <label className="flex items-center justify-between cursor-pointer pt-1">
          <span className="text-sm font-medium">{t.settings.inspection}</span>
          <input
            type="checkbox"
            checked={settings.inspectionEnabled}
            onChange={(e) => updateSettings({ inspectionEnabled: e.target.checked })}
            className="w-4 h-4 accent-blue-600"
          />
        </label>

        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          className="w-full py-2.5 rounded-xl font-semibold text-sm bg-blue-600 text-white hover:bg-blue-500 transition"
        >
          {t.settings.close}
        </button>
      </div>
    </div>
  );
};
