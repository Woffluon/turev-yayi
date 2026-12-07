import { useHotkeys } from './hooks/useHotkeys';
import { MicroscopePanel } from './microscope/MicroscopePanel';
import { StudioScene } from './scene/StudioScene';
import { useAppStore } from './store/useAppStore';
import { AytPanel } from './ui/AytPanel';
import { ExplorePanel } from './ui/ExplorePanel';
import { PredictPanel } from './ui/PredictPanel';
import { TopBar } from './ui/TopBar';
import './ui/ui.css';

export function App() {
  useHotkeys();

  const activeTab = useAppStore((s) => s.activeTab);

  return (
    <div className="app-shell">
      <TopBar />
      <main className="app-workspace">
        <section className="stage-pane" aria-label="3B Aydınlık Stüdyo Sahnesi">
          <StudioScene />
        </section>
        <aside className="inspector-pane" aria-label="2B Mikroskop ve Kontroller">
          <MicroscopePanel />
          {activeTab === 'kesif' && <ExplorePanel />}
          {activeTab === 'ayt' && <AytPanel />}
          {activeTab === 'tahmin' && <PredictPanel />}
        </aside>
      </main>
    </div>
  );
}
