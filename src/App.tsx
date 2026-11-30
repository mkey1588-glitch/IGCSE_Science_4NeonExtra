import React, { useEffect } from 'react';
import { GameProvider, useGame } from './state/gameStore';
import { IslandViewport } from './components/IslandViewport';
import { TitleOverlay } from './components/TitleOverlay';
import { TopHUD } from './components/TopHUD';
import { DistrictDrawer } from './components/DistrictDrawer';
import { LabModal } from './components/LabModal';
import { NexusModal } from './components/NexusModal';
import { QuestsModal } from './components/QuestsModal';
import { CodexModal } from './components/CodexModal';

const GameShell: React.FC = () => {
  const { progress, viewMode, setViewMode, setSelectedDistrictId } = useGame();

  // Global game shortcuts (Escape returns to island, M = Nexus, Q = Quests, C = Codex)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!progress.started) return;
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        if (viewMode !== 'island') setViewMode('island');
        else setSelectedDistrictId(null);
      } else if (k === 'm') {
        setViewMode(viewMode === 'nexus' ? 'island' : 'nexus');
      } else if (k === 'q') {
        setViewMode(viewMode === 'quests' ? 'island' : 'quests');
      } else if (k === 'c') {
        setViewMode(viewMode === 'codex' ? 'island' : 'codex');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [progress.started, viewMode, setViewMode, setSelectedDistrictId]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      <IslandViewport />

      {!progress.started ? (
        <TitleOverlay />
      ) : (
        <>
          <TopHUD />
          {viewMode === 'island' && <DistrictDrawer />}
          {viewMode === 'lab' && <LabModal />}
          <NexusModal />
          <QuestsModal />
          <CodexModal />
        </>
      )}
    </main>
  );
};

export function App() {
  return (
    <GameProvider>
      <GameShell />
    </GameProvider>
  );
}

export default App;
