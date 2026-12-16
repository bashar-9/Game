'use client';

import { useEffect, useRef } from 'react';
import { Engine } from '@/lib/game/Engine';
import type { DevConfig } from '@/lib/game/types';

interface GameCanvasProps {
  diffMode: 'easy' | 'medium' | 'hard';
  gameRunning: boolean;
  initialConfig?: DevConfig | null;
  onEngineInit?: (engine: Engine | null) => void;
}

export default function GameCanvas({
  diffMode,
  gameRunning,
  initialConfig,
  onEngineInit,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !gameRunning) return;

    const engine = new Engine(canvasRef.current, diffMode, initialConfig);
    engineRef.current = engine;
    onEngineInit?.(engine);

    return () => {
      engine.destroy();
      engineRef.current = null;
      onEngineInit?.(null);
    };
  }, [gameRunning, diffMode, initialConfig, onEngineInit]);

  return (
    <canvas
      id="game-canvas"
      ref={canvasRef}
      aria-label="0xSWARM Arcade Canvas"
      className="fixed inset-0 w-full h-full bg-[#0b0e14] touch-none pixel-art"
      style={{ touchAction: 'none' }}
    />
  );
}
