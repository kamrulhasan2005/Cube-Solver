import React, { useEffect, useState } from 'react';
import {
  Box,
  Camera,
  Check,
  Dices,
  Download,
  Gamepad2,
  GraduationCap,
  History,
  Home,
  Languages,
  Moon,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { AppTab, CubeSize } from '../types/cube';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const SIZES: CubeSize[] = [2, 3, 4, 5];

export const Header: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    cubeSize,
    setCubeSize,
    settings,
    updateSettings,
    setSettingsOpen,
  } = useAppStore();

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  const t = translations[settings.language];
  const isDark = settings.theme === 'dark';

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (standalone) {
      setIsInstalled(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowInstallHelp(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    setShowInstallHelp(true);
  };

  const navItems: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t.nav.home, icon: <Home className="w-3.5 h-3.5" /> },
    { id: 'solver', label: t.nav.solver, icon: <Box className="w-3.5 h-3.5" /> },
    { id: 'play', label: t.nav.play, icon: <Gamepad2 className="w-3.5 h-3.5" /> },
    { id: 'scanner', label: t.nav.scanner, icon: <Camera className="w-3.5 h-3.5" /> },
    { id: 'scramble', label: t.nav.scramble, icon: <Dices className="w-3.5 h-3.5" /> },
    { id: 'timer', label: t.nav.timer, icon: <Timer className="w-3.5 h-3.5" /> },
    { id: 'practice', label: t.nav.practice, icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: 'tutorial', label: t.nav.tutorial, icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { id: 'history', label: t.nav.history, icon: <History className="w-3.5 h-3.5" /> },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
          isDark
            ? 'bg-[#0b1120]/95 border-[#1e2d4a] text-slate-100'
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-6">
          <div className="h-12 sm:h-14 flex items-center justify-between gap-1.5 sm:gap-3">
            {/* Brand Logo */}
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 group min-w-0"
            >
              <img
                src="/logo.svg"
                alt="Cube Solver logo"
                className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl shadow-sm ring-1 ring-white/10 group-hover:scale-105 transition-transform shrink-0"
              />
              <div className="text-left">
                <div className="font-display font-bold tracking-tight text-sm sm:text-lg leading-none flex items-center gap-1">
                  <span className={isDark ? 'text-white' : 'text-slate-900'}>Cube</span>
                  <span className="text-blue-500">Solver</span>
                </div>
                <p
                  className={`text-[10px] font-mono mt-0.5 hidden sm:block ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  2×2 • 3×3 • 4×4 • 5×5
                </p>
              </div>
            </button>

            {/* Segmented Cube Size Selector */}
            <div
              className={`flex items-center p-0.5 rounded-lg sm:rounded-xl border shrink-0 ${
                isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-slate-100 border-slate-200'
              }`}
            >
              {SIZES.map((sz) => {
                const active = cubeSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCubeSize(sz)}
                    className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg font-mono text-[11px] sm:text-xs font-semibold transition ${
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : isDark
                        ? 'text-slate-300 hover:text-white hover:bg-[#192847]'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                );
              })}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {!isInstalled ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center gap-1.5 transition"
                  title={t.pwa.installBtn}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{t.pwa.installBtn}</span>
                </button>
              ) : (
                <span
                  className={`hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                    isDark
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {t.pwa.installedBadge}
                </span>
              )}

              <button
                type="button"
                onClick={() =>
                  updateSettings({ language: settings.language === 'en' ? 'bn' : 'en' })
                }
                className={`px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold border flex items-center gap-1 sm:gap-1.5 transition ${
                  isDark
                    ? 'bg-[#111c33] border-[#253659] text-slate-200 hover:border-blue-400/50'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                title="Toggle English / বাংলা"
              >
                <Languages className="w-3.5 h-3.5 text-blue-400 hidden sm:inline" />
                <span>{settings.language === 'en' ? 'বাং' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
                className={`p-1.5 rounded-lg border transition ${
                  isDark
                    ? 'bg-[#111c33] border-[#253659] text-amber-300 hover:border-blue-400/50'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                aria-label="Toggle theme"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className={`p-1.5 rounded-lg border transition ${
                  isDark
                    ? 'bg-[#111c33] border-[#253659] text-slate-200 hover:border-blue-400/50'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                aria-label="Settings"
              >
                <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>

          {/* Navigation Bar */}
          <nav className="flex items-center gap-1 pb-1.5 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : isDark
                      ? 'text-slate-300 hover:text-white hover:bg-[#16223b]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* PWA Install Guide Modal */}
      {showInstallHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setShowInstallHelp(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
              isDark
                ? 'bg-[#111c33] border-[#253659] text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <img src="/logo.svg" alt="Cube Solver" className="w-11 h-11 rounded-xl shrink-0" />
                <div>
                  <h3 className="font-display font-bold text-base">{t.pwa.modalTitle}</h3>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {t.pwa.modalDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallHelp(false)}
                className={`p-1 rounded-lg ${isDark ? 'hover:bg-[#192847] text-slate-300' : 'hover:bg-slate-100 text-slate-500'}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs mt-4">
              <div
                className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                  isDark ? 'bg-[#0b1120] border-[#1e2d4a] text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{t.pwa.androidSteps}</span>
              </div>
              <div
                className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                  isDark ? 'bg-[#0b1120] border-[#1e2d4a] text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <Smartphone className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>{t.pwa.iosSteps}</span>
              </div>
              <div
                className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                  isDark ? 'bg-[#0b1120] border-[#1e2d4a] text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <Download className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{t.pwa.desktopSteps}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowInstallHelp(false)}
              className="mt-4 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
            >
              {t.pwa.gotIt}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
