import { useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { SpiderGameEngine } from './game/engine';
import type { CameraMode, HudSnapshot, RunSummary, SuitId, TimeOfDay, UpgradeKey } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  hp: 100,
  maxHp: 100,
  ghostHp: 100,
  zipCharges: 3,
  maxZipCharges: 3,
  zipCooldownPct: 1,
  score: 0,
  bestScore: 0,
  dollars: 0,
  equippedSuit: 'classic',
  unlockedSuits: ['classic'],
  upgrades: { strength: 0, vitality: 0, webTech: 0, agility: 0, nanoRepair: 0, shockwave: 0 },
  timeOfDay: 'christmas',
  combo: 0,
  comboTimerPct: 0,
  maxCombo: 0,
  wave: 1,
  totalWaves: 2,
  enemiesRemaining: 0,
  speedKmh: 0,
  altitudeM: 38,
  isSwinging: false,
  hasSwingTarget: false,
  hasStrikeTarget: false,
  strikeTargetLabel: '',
  spiderSenseActive: false,
  spiderSenseAngleRad: 0,
  elapsedTime: 0,
  bestClearTime: null,
  threatsCleared: 0,
  bossHpPct: null,
  bossName: null,
  muted: false,
  volume: 0.75,
  cameraMode: 'third',
  cameraLockActive: false,
  phoneMode: false,
  actionCallout: '',
  nearbyCitizenName: null,
  citizenDialogue: null,
  tutorial: {
    active: false,
    stepIndex: 0,
    totalSteps: 5,
    stepId: 'done',
    speaker: 'KAREN Suit AI',
    title: '',
    instruction: '',
    aiTip: '',
    completed: false,
  },
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpiderGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new SpiderGameEngine(mount, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onRunEnd: (runSummary) => setSummary(runSummary),
    });
    engineRef.current = engine;
    (window as unknown as { __spiderEngine?: SpiderGameEngine }).__spiderEngine = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame();
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      delete (window as unknown as { __spiderEngine?: SpiderGameEngine }).__spiderEngine;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Enter / Space starts Patrol from Title when focus isn't on an interactive input/button
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hud.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'BUTTON' || target.tagName === 'A')) {
          return;
        }
        e.preventDefault();
        setSummary(null);
        engineRef.current?.startGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase]);

  const handleStartPatrol = () => {
    setSummary(null);
    engineRef.current?.startGame();
  };

  const handleStartTutorial = () => {
    setSummary(null);
    engineRef.current?.startTutorial();
  };

  const handleSkipTutorial = () => {
    setSummary(null);
    engineRef.current?.skipTutorialToPatrol();
  };

  const handlePause = () => {
    engineRef.current?.pauseGame();
  };

  const handleResume = () => {
    engineRef.current?.resumeGame();
  };

  const handleTitle = () => {
    setSummary(null);
    engineRef.current?.returnToTitle();
  };

  const handleOpenWorkshop = () => {
    engineRef.current?.openWorkshop();
  };

  const handleCloseWorkshop = () => {
    engineRef.current?.closeWorkshop();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleToggleCameraLock = () => {
    engineRef.current?.toggleCameraLock();
  };

  const handleTogglePhoneMode = () => {
    engineRef.current?.togglePhoneMode();
  };

  const handleToggleCameraMode = (mode?: CameraMode) => {
    if (mode) engineRef.current?.setCameraMode(mode);
    else engineRef.current?.toggleCameraMode();
  };

  const handleChangeVolume = (vol: number) => {
    engineRef.current?.setVolume(vol);
  };

  const handleChangeTimeOfDay = (tod: TimeOfDay) => {
    engineRef.current?.setTimeOfDay(tod);
  };

  const handlePreviewSuit = (id: SuitId) => {
    engineRef.current?.previewSuit(id);
  };

  const handleSelectSuit = (id: SuitId) => {
    engineRef.current?.buyOrEquipSuit(id);
  };

  const handleBuyUpgrade = (key: UpgradeKey) => {
    engineRef.current?.buyUpgrade(key);
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#07090f]">
      <div
        ref={canvasMountRef}
        data-testid="game-viewport"
        className="w-full h-full touch-none"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          bestClearTime={hud.bestClearTime}
          dollars={hud.dollars}
          equippedSuit={hud.equippedSuit}
          timeOfDay={hud.timeOfDay}
          phoneMode={hud.phoneMode}
          cameraMode={hud.cameraMode}
          volume={hud.volume}
          onChangeTimeOfDay={handleChangeTimeOfDay}
          onTogglePhoneMode={handleTogglePhoneMode}
          onChangeCameraMode={handleToggleCameraMode}
          onChangeVolume={handleChangeVolume}
          onStartPatrol={handleStartPatrol}
          onStartTutorial={handleStartTutorial}
          onOpenArmory={handleOpenWorkshop}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onToggleCameraLock={handleToggleCameraLock}
          onToggleCameraMode={() => handleToggleCameraMode()}
          onTogglePhoneMode={handleTogglePhoneMode}
          onPause={handlePause}
          onRestart={hud.tutorial.active ? handleStartTutorial : handleStartPatrol}
          onSkipTutorial={handleSkipTutorial}
          onTalk={() => engineRef.current?.talkToNearestCitizen()}
          onVirtualMove={(x, y, sprinting) => engineRef.current?.setVirtualMove(x, y, sprinting)}
          onVirtualSwing={(active) => engineRef.current?.setVirtualSwing(active)}
          onVirtualJump={() => engineRef.current?.triggerVirtualJump()}
          onVirtualJumpRelease={() => engineRef.current?.triggerVirtualJumpRelease()}
          onVirtualStrike={() => engineRef.current?.triggerVirtualStrike()}
          onVirtualShot={() => engineRef.current?.triggerVirtualShot()}
          onVirtualDodge={() => engineRef.current?.triggerVirtualDodge()}
          onVirtualSlam={() => engineRef.current?.triggerVirtualSlam()}
        />
      )}

      <StatusModal
        phase={hud.phase}
        summary={summary}
        timeOfDay={hud.timeOfDay}
        phoneMode={hud.phoneMode}
        cameraMode={hud.cameraMode}
        volume={hud.volume}
        onChangeTimeOfDay={handleChangeTimeOfDay}
        onTogglePhoneMode={handleTogglePhoneMode}
        onChangeCameraMode={handleToggleCameraMode}
        onChangeVolume={handleChangeVolume}
        onResume={handleResume}
        onRestart={handleStartPatrol}
        onOpenArmory={handleOpenWorkshop}
        onTitle={handleTitle}
      />

      <ArmoryModal
        open={hud.phase === 'workshop'}
        dollars={hud.dollars}
        equippedSuit={hud.equippedSuit}
        unlockedSuits={hud.unlockedSuits}
        upgrades={hud.upgrades}
        onPreviewSuit={handlePreviewSuit}
        onSelectSuit={handleSelectSuit}
        onBuyUpgrade={handleBuyUpgrade}
        onClose={handleCloseWorkshop}
      />
    </main>
  );
}
