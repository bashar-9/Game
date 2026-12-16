'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import GameCanvas from '@/components/game/GameCanvas';
import HUD from '@/components/ui/HUD';
import PowerupsHUD from '@/components/ui/PowerupsHUD';
import StartScreen from '@/components/ui/StartScreen';
import GameOverScreen from '@/components/ui/GameOverScreen';
import UpgradeMenu from '@/components/ui/UpgradeMenu';
import PauseMenu from '@/components/ui/PauseMenu';
import DevMenu from '@/components/ui/DevMenu';
import BalanceTester from '@/components/ui/BalanceTester';
import { useGameStore } from '@/store/useGameStore';
import { Engine } from '@/lib/game/Engine';
import { resetUpgrades } from '@/lib/config';
import type { DevConfig } from '@/lib/game/types';

export default function Home() {
  const [gameState, setGameState] = useState<'start' | 'playing' | 'balanceTester'>('start');
  const [diffMode, setDiffMode] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [initialConfig, setInitialConfig] = useState<DevConfig | null>(null);
  const [showDevMenu, setShowDevMenu] = useState(false);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [engineInstance, setEngineInstance] = useState<Engine | null>(null);

  const devClicksRef = useRef(0);
  const engineRef = useRef<Engine | null>(null);

  const handleEngineInit = useCallback((engine: Engine | null) => {
    engineRef.current = engine;
    setEngineInstance(engine);
  }, []);

  const isGameOver = useGameStore((s) => s.isGameOver);
  const isUpgradeMenuOpen = useGameStore((s) => s.isUpgradeMenuOpen);
  const isPaused = useGameStore((s) => s.isPaused);
  const resetStore = useGameStore((s) => s.reset);

  const startGame = useCallback(
    (difficulty: 'easy' | 'medium' | 'hard', devCfg?: DevConfig | null) => {
      resetUpgrades();
      resetStore();
      setDiffMode(difficulty);
      setInitialConfig(devCfg ?? null);
      setGameState('playing');
    },
    [resetStore]
  );

  const handleRestart = useCallback(() => {
    setInitialConfig(null);
    setEngineInstance(null);
    setGameState('start');
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleQuit = useCallback(() => {
    setInitialConfig(null);
    setEngineInstance(null);
    setGameState('start');
  }, []);

  const handleUpgradeSelect = useCallback((id: string) => {
    engineRef.current?.selectUpgrade(id);
  }, []);

  const handleDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleTitleClick = useCallback(() => {
    devClicksRef.current += 1;
    if (devClicksRef.current >= 5) {
      devClicksRef.current = 0;
      setShowDevMenu(true);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const store = useGameStore.getState();
      if (
        e.key === 'Escape' &&
        gameState === 'playing' &&
        !store.isGameOver &&
        !store.isUpgradeMenuOpen
      ) {
        if (store.isPaused) {
          engineRef.current?.resumeGame();
        } else {
          engineRef.current?.pauseGame();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#0b0e14] touch-none select-none overscroll-none"
      onTouchMove={(e) => e.preventDefault()}
    >
      {gameState === 'start' && (
        <>
          <StartScreen
            onStart={(diff) => startGame(diff)}
            onTitleClick={handleTitleClick}
            disableHotkeys={showDevMenu}
          />
          {showDevMenu && (
            <DevMenu
              onStart={(cfg) => {
                startGame(cfg.difficulty ?? 'easy', cfg);
                setShowDevMenu(false);
              }}
              onClose={() => setShowDevMenu(false)}
              onOpenBalanceTester={() => {
                setShowDevMenu(false);
                setGameState('balanceTester');
              }}
            />
          )}
        </>
      )}

      {gameState === 'balanceTester' && (
        <BalanceTester onBack={() => setGameState('start')} />
      )}

      {gameState === 'playing' && (
        <>
          <GameCanvas
            diffMode={diffMode}
            gameRunning={true}
            initialConfig={initialConfig}
            onEngineInit={handleEngineInit}
          />
          <HUD onDash={handleDash} onPause={handlePause} />
          <PowerupsHUD />

          {isGameOver && <GameOverScreen onRestart={handleRestart} />}
          {isUpgradeMenuOpen && (
            <UpgradeMenu
              onSelect={handleUpgradeSelect}
              player={engineInstance?.player}
            />
          )}
          {isPaused && !isUpgradeMenuOpen && !isGameOver && (
            <PauseMenu
              onResume={handleResume}
              onQuit={handleQuit}
              crtEnabled={crtEnabled}
              onToggleCrt={() => setCrtEnabled((v) => !v)}
            />
          )}
        </>
      )}

      {crtEnabled && <div className="crt-overlay" aria-hidden="true" />}
    </main>
  );
}
