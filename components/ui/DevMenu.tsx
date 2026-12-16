'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { UPGRADES_LIST } from '@/lib/config';
import { Shield, Zap, Skull, Volume2, Music, Speaker, X } from 'lucide-react';
import { soundManager, AudioCategory } from '@/lib/game/SoundManager';
import type { DevConfig } from '@/lib/game/types';
import { GameIcon } from './GameIcons';
import { cn } from '@/lib/utils';

interface DevMenuProps {
  onStart: (config: DevConfig) => void;
  onClose: () => void;
  onOpenBalanceTester: () => void;
}

export default function DevMenu({
  onStart,
  onClose,
  onOpenBalanceTester,
}: DevMenuProps) {
  const [level, setLevel] = useState(1);
  const [startTime, setStartTime] = useState(0);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [upgrades, setUpgrades] = useState<Record<string, number>>({});
  const [volumes, setVolumes] = useState<Record<AudioCategory, number>>(() => ({
    master: soundManager.getChannelState('master').volume,
    music: soundManager.getChannelState('music').volume,
    sfx: soundManager.getChannelState('sfx').volume,
    ui: soundManager.getChannelState('ui').volume,
  }));
  const [powerups, setPowerups] = useState<Record<string, boolean>>({
    double_stats: false,
    invulnerability: false,
    magnet: false,
    time_freeze: false,
  });

  const handleVolumeChange = (cat: AudioCategory, val: number) => {
    const newVol = parseFloat(val.toFixed(2));
    setVolumes((prev) => ({ ...prev, [cat]: newVol }));
    soundManager.setVolume(cat, newVol);
  };

  const difficulties: Array<{
    id: 'easy' | 'medium' | 'hard';
    label: string;
    color: string;
    borderColor: string;
    icon: typeof Shield;
  }> = [
    {
      id: 'easy',
      label: 'SANDBOX',
      color: 'text-[#00f5d4]',
      borderColor: 'border-[#00f5d4]',
      icon: Shield,
    },
    {
      id: 'medium',
      label: 'PRODUCTION',
      color: 'text-[#ffb703]',
      borderColor: 'border-[#ffb703]',
      icon: Zap,
    },
    {
      id: 'hard',
      label: 'KERNEL_PANIC',
      color: 'text-[#ff2a6d]',
      borderColor: 'border-[#ff2a6d]',
      icon: Skull,
    },
  ];

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopLongPress = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timeoutRef.current = null;
    intervalRef.current = null;
  }, []);

  const startLongPress = useCallback(
    (action: () => void) => {
      stopLongPress();
      action();
      timeoutRef.current = setTimeout(() => {
        intervalRef.current = setInterval(action, 80);
      }, 400);
    },
    [stopLongPress]
  );

  useEffect(() => {
    return () => stopLongPress();
  }, [stopLongPress]);

  const handleUpgradeChange = (id: string, delta: number) => {
    const upgrade = UPGRADES_LIST.find((u) => u.id === id);
    if (!upgrade) return;

    setUpgrades((prev) => {
      const current = prev[id] || 0;
      const next = Math.max(0, Math.min(upgrade.maxLevel, current + delta));
      if (next === 0) {
        const rest = { ...prev };
        delete rest[id];
        return rest;
      }
      return { ...prev, [id]: next };
    });
  };

  const handleStart = () => {
    soundManager.unlock();
    const activePowerups = Object.entries(powerups)
      .filter(([, active]) => active)
      .reduce<Record<string, boolean>>((acc, [key]) => {
        acc[key] = true;
        return acc;
      }, {});

    onStart({
      level,
      upgrades,
      startTime,
      difficulty,
      powerups: Object.keys(activePowerups).length > 0 ? activePowerups : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0b0e14]/94 p-3 sm:p-5">
      <div className="pixel-panel w-full max-w-2xl bg-[#0f141e] flex flex-col max-h-[92vh] overflow-hidden animate-pixel-in">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-2 border-[#334155] flex justify-between items-center shrink-0 bg-[#121722]">
          <div>
            <h2 className="font-pixel text-sm sm:text-lg text-[#00f5d4] pixel-text-shadow">
              DEV // OVERRIDE
            </h2>
            <p className="text-[10px] sm:text-xs text-slate-400 font-mono mt-1 tracking-wider uppercase">
              Configure Simulation Seed State
            </p>
          </div>
          <button
            id="btn-dev-close"
            type="button"
            aria-label="Close Dev Override Menu"
            onClick={onClose}
            className="pixel-btn w-9 h-9 flex items-center justify-center bg-[#0f141e] border-[#ff2a6d] text-[#ff2a6d] hover:bg-[#ff2a6d] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-5">
          {/* Difficulty Selector */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              Sector / Difficulty
            </span>
            <div className="grid grid-cols-3 gap-2">
              {difficulties.map((mode) => {
                const Icon = mode.icon;
                const isSelected = difficulty === mode.id;
                return (
                  <button
                    key={mode.id}
                    id={`btn-dev-diff-${mode.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setDifficulty(mode.id)}
                    className={cn(
                      'pixel-panel-sm p-2.5 flex flex-col items-center gap-1.5 cursor-pointer',
                      isSelected
                        ? `${mode.borderColor} bg-[#121722]`
                        : 'border-[#334155] bg-[#0b0e14] hover:border-[#64748b]'
                    )}
                  >
                    <Icon
                      className={cn(
                        'w-4 h-4',
                        isSelected ? mode.color : 'text-slate-400'
                      )}
                    />
                    <span
                      className={cn(
                        'font-bold text-[10px] tracking-wider',
                        isSelected ? 'text-white' : 'text-slate-400'
                      )}
                    >
                      {mode.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio Mixer */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              Audio Mixer
            </span>
            <div className="grid grid-cols-1 gap-2 bg-[#0b0e14] p-3 border-2 border-[#334155]">
              {(['master', 'music', 'sfx'] as AudioCategory[]).map((cat) => (
                <div key={cat} className="flex items-center gap-3">
                  <div className="w-5 text-slate-400">
                    {cat === 'master' ? (
                      <Volume2 size={14} />
                    ) : cat === 'music' ? (
                      <Music size={14} />
                    ) : (
                      <Speaker size={14} />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col">
                    <div className="flex justify-between text-[10px] uppercase font-bold text-slate-300 mb-1">
                      <label htmlFor={`slider-dev-${cat}`}>{cat}</label>
                      <span className="text-[#00f5d4] tabular-nums">
                        {Math.round(volumes[cat] * 100)}%
                      </span>
                    </div>
                    <input
                      id={`slider-dev-${cat}`}
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={volumes[cat]}
                      onChange={(e) =>
                        handleVolumeChange(cat, parseFloat(e.target.value))
                      }
                      className="pixel-slider w-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Level & Time Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                Starting Level
              </span>
              <div className="flex items-center gap-2 bg-[#0b0e14] p-2.5 border-2 border-[#334155]">
                <button
                  id="btn-dev-lvl-dec"
                  type="button"
                  aria-label="Decrease starting level"
                  onMouseDown={() =>
                    startLongPress(() => setLevel((l) => Math.max(1, l - 1)))
                  }
                  onMouseUp={stopLongPress}
                  onMouseLeave={stopLongPress}
                  onTouchStart={() =>
                    startLongPress(() => setLevel((l) => Math.max(1, l - 1)))
                  }
                  onTouchEnd={stopLongPress}
                  className="pixel-btn w-9 h-9 bg-[#121722] border-[#334155] text-white font-mono text-lg"
                >
                  -
                </button>
                <span className="text-xl font-pixel text-[#00f5d4] flex-1 text-center tabular-nums">
                  {level}
                </span>
                <button
                  id="btn-dev-lvl-inc"
                  type="button"
                  aria-label="Increase starting level"
                  onMouseDown={() =>
                    startLongPress(() => setLevel((l) => Math.min(100, l + 1)))
                  }
                  onMouseUp={stopLongPress}
                  onMouseLeave={stopLongPress}
                  onTouchStart={() =>
                    startLongPress(() => setLevel((l) => Math.min(100, l + 1)))
                  }
                  onTouchEnd={stopLongPress}
                  className="pixel-btn w-9 h-9 bg-[#121722] border-[#334155] text-white font-mono text-lg"
                >
                  +
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                Start Time (Min)
              </span>
              <div className="flex items-center gap-2 bg-[#0b0e14] p-2.5 border-2 border-[#334155]">
                <button
                  id="btn-dev-time-dec"
                  type="button"
                  aria-label="Decrease start time"
                  onMouseDown={() =>
                    startLongPress(() => setStartTime((t) => Math.max(0, t - 1)))
                  }
                  onMouseUp={stopLongPress}
                  onMouseLeave={stopLongPress}
                  onTouchStart={() =>
                    startLongPress(() => setStartTime((t) => Math.max(0, t - 1)))
                  }
                  onTouchEnd={stopLongPress}
                  className="pixel-btn w-9 h-9 bg-[#121722] border-[#334155] text-white font-mono text-lg"
                >
                  -
                </button>
                <span className="text-xl font-pixel text-[#ffb703] flex-1 text-center tabular-nums">
                  {startTime}
                </span>
                <button
                  id="btn-dev-time-inc"
                  type="button"
                  aria-label="Increase start time"
                  onMouseDown={() => startLongPress(() => setStartTime((t) => t + 1))}
                  onMouseUp={stopLongPress}
                  onMouseLeave={stopLongPress}
                  onTouchStart={() => startLongPress(() => setStartTime((t) => t + 1))}
                  onTouchEnd={stopLongPress}
                  className="pixel-btn w-9 h-9 bg-[#121722] border-[#334155] text-white font-mono text-lg"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Active Powerups */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              Initial Powerups
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'double_stats', label: 'OVERCLOCK', color: '#ff2a6d', icon: 'overclock' },
                { id: 'invulnerability', label: 'SHIELD', color: '#ffb703', icon: 'privilege_esc' },
                { id: 'magnet', label: 'SIPHON', color: '#00f5d4', icon: 'data_siphon' },
                { id: 'time_freeze', label: 'CLOCK_HALT', color: '#38bdf8', icon: 'time_freeze' },
              ].map((p) => {
                const isActive = powerups[p.id];
                return (
                  <button
                    key={p.id}
                    id={`btn-dev-powerup-${p.id}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      setPowerups((prev) => ({ ...prev, [p.id]: !prev[p.id] }))
                    }
                    className={cn(
                      'pixel-panel-sm p-2.5 flex flex-col items-center gap-1.5 cursor-pointer',
                      isActive ? 'bg-[#121722]' : 'border-[#334155] bg-[#0b0e14]'
                    )}
                    style={
                      isActive
                        ? { borderColor: p.color, backgroundColor: `${p.color}20` }
                        : undefined
                    }
                  >
                    <GameIcon id={p.icon} size={20} />
                    <span
                      className={cn(
                        'font-bold text-[10px] tracking-wider',
                        isActive ? 'text-white' : 'text-slate-400'
                      )}
                    >
                      {p.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Upgrades Config */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Initial Upgrades
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                Hold +/- for fast adjust
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {UPGRADES_LIST.map((u) => {
                const count = upgrades[u.id] || 0;
                const isMaxed = count >= u.maxLevel;
                const hasUpgrade = count > 0;

                return (
                  <div
                    key={u.id}
                    className={cn(
                      'pixel-panel-sm flex items-center justify-between p-2.5',
                      isMaxed
                        ? 'bg-[#1a1508] border-[#ffb703]'
                        : hasUpgrade
                          ? 'bg-[#091817] border-[#00f5d4]'
                          : 'bg-[#0b0e14] border-[#334155]'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
                      <GameIcon id={u.icon} size={20} className="shrink-0" />
                      <div className="flex flex-col min-w-0 flex-1">
                        <span
                          className={cn(
                            'font-bold text-xs truncate',
                            isMaxed
                              ? 'text-[#ffb703]'
                              : hasUpgrade
                                ? 'text-[#00f5d4]'
                                : 'text-slate-200'
                          )}
                        >
                          {u.name}
                        </span>
                        <span className="text-[9px] text-slate-400 truncate">
                          {u.stat} • MAX {u.maxLevel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        id={`btn-dev-upg-${u.id}-dec`}
                        type="button"
                        aria-label={`Decrease ${u.name}`}
                        onMouseDown={() =>
                          startLongPress(() => handleUpgradeChange(u.id, -1))
                        }
                        onMouseUp={stopLongPress}
                        onMouseLeave={stopLongPress}
                        onTouchStart={() =>
                          startLongPress(() => handleUpgradeChange(u.id, -1))
                        }
                        onTouchEnd={stopLongPress}
                        disabled={count === 0}
                        className="pixel-btn w-7 h-7 bg-[#121722] border-[#334155] text-white text-sm font-bold"
                      >
                        -
                      </button>
                      <span
                        className={cn(
                          'font-mono font-bold w-7 text-center text-xs tabular-nums',
                          isMaxed
                            ? 'text-[#ffb703]'
                            : hasUpgrade
                              ? 'text-[#00f5d4]'
                              : 'text-slate-400'
                        )}
                      >
                        {count}
                      </span>
                      <button
                        id={`btn-dev-upg-${u.id}-inc`}
                        type="button"
                        aria-label={`Increase ${u.name}`}
                        onMouseDown={() =>
                          startLongPress(() => handleUpgradeChange(u.id, 1))
                        }
                        onMouseUp={stopLongPress}
                        onMouseLeave={stopLongPress}
                        onTouchStart={() =>
                          startLongPress(() => handleUpgradeChange(u.id, 1))
                        }
                        onTouchEnd={stopLongPress}
                        disabled={isMaxed}
                        className="pixel-btn w-7 h-7 bg-[#121722] border-[#334155] text-white text-sm font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t-2 border-[#334155] bg-[#121722] shrink-0 flex flex-col sm:flex-row gap-3">
          <button
            id="btn-dev-balance-tester"
            type="button"
            aria-label="Open Balance Tester"
            onClick={onOpenBalanceTester}
            className="pixel-btn flex-1 py-3 px-4 bg-[#0f141e] border-[#ffb703] text-[#ffb703] hover:bg-[#1a2234] font-pixel text-[10px] uppercase"
          >
            BALANCE TESTER
          </button>

          <button
            id="btn-dev-start"
            type="button"
            aria-label="Initialize Dev Simulation"
            onClick={handleStart}
            className="pixel-btn flex-[2] py-3 px-5 bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14] hover:bg-[#47ffea] font-pixel text-xs uppercase flex items-center justify-center gap-2"
          >
            <span>▶</span>
            <span>INIT SIMULATION</span>
          </button>
        </div>
      </div>
    </div>
  );
}
