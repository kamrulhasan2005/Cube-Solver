import { useEffect } from 'react';
import { useAppStore } from './store/useAppStore';
import { Header } from './components/Header';
import { HomeDashboard } from './components/HomeDashboard';
import { SolverWorkspace } from './components/SolverWorkspace';
import { PlayView } from './components/PlayView';
import { CameraScanner } from './components/CameraScanner';
import { ScrambleView } from './components/ScrambleView';
import { TimerView } from './components/TimerView';
import { PracticeView } from './components/PracticeView';
import { TutorialView } from './components/TutorialView';
import { HistoryView } from './components/HistoryView';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const { activeTab, settings, initPersistence } = useAppStore();
  const isDark = settings.theme === 'dark';

  useEffect(() => {
    void initPersistence();
  }, [initPersistence]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  return (
    <div
      className={`min-h-screen transition-colors ${
        isDark
          ? 'bg-[#0b1120] text-slate-100'
          : 'bg-[#f4f7fb] text-slate-900'
      }`}
      style={{
        fontFamily:
          settings.language === 'bn'
            ? "'Hind Siliguri', 'Plus Jakarta Sans', system-ui, sans-serif"
            : "'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      <Header />

      <main className="pb-14">
        {activeTab === 'home' && <HomeDashboard />}
        {activeTab === 'solver' && <SolverWorkspace />}
        {activeTab === 'play' && <PlayView />}
        {activeTab === 'scanner' && <CameraScanner />}
        {activeTab === 'scramble' && <ScrambleView />}
        {activeTab === 'timer' && <TimerView />}
        {activeTab === 'practice' && <PracticeView />}
        {activeTab === 'tutorial' && <TutorialView />}
        {activeTab === 'history' && <HistoryView />}
      </main>

      <SettingsModal />
    </div>
  );
}

export default App;
