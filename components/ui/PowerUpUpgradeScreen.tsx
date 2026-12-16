'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Zap, Skull } from 'lucide-react';
import { GameIcon } from './GameIcons';
import { usePowerUpProgressionStore, PowerupType } from '@/store/PowerUpProgressionStore';
import {
  POWERUP_INFO,
  UPGRADEABLE_POWERUP_KEYS,
  MAX_POWERUP_LEVEL,
  POWERUP_DURATION_PER_LEVEL,
  BASE_POWERUP_DURATIONS,
  KILLS_PER_POINT,
} from '@/lib/config';
import { soundManager } from '@/lib/game/SoundManager';
import { cn } from '@/lib/utils';

interface PowerUpUpgradeScreenProps {
  onClose: () => void;
}

export default function PowerUpUpgradeScreen({ onClose }: PowerUpUpgradeScreenProps) {
  const powerUpLevels = usePowerUpProgressionStore((s) => s.powerUpLevels);
  const getPowerUpCost = usePowerUpProgressionStore((s) => s.getPowerUpCost);
  const upgradePowerUp = usePowerUpProgressionStore((s) => s.upgradePowerUp);
  const totalLifetimeKills = usePowerUpProgressionStore((s) => s.totalLifetimeKills);
  const spentPoints = usePowerUpProgressionStore((s) => s.spentPoints);

  const points = Math.max(
    0,
    Math.floor(totalLifetimeKills / KILLS_PER_POINT) - spentPoints
  );

  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const handleUpgrade = (id: PowerupType) => {
    const success = upgradePowerUp(id);
    if (success) {
      soundManager.play('evolution', 'sfx', 0.8);
      setFlashMessage(`${POWERUP_INFO[id].name.toUpperCase()} ENHANCED`);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setFlashMessage(null), 2000);
    } else {
      soundManager.play('explosion', 'sfx', 0.4);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[#0b0e14]/94 p-3 sm:p-4 safe-pt safe-pb safe-px">
      <div className="pixel-panel w-full max-w-md sm:max-w-3xl lg:max-w-6xl max-h-[94dvh] overflow-y-auto custom-scrollbar p-3.5 sm:p-5 bg-[#0f141e]">
        {/* Header */}
        <div className="mb-3 sm:mb-4 text-center border-b-2 border-[#1e293b] pb-3">
          <h2 className="font-pixel text-base sm:text-xl md:text-2xl text-[#ffb703] pixel-title-shadow tracking-wide">
            FIRMWARE MODS
          </h2>
          <p className="text-slate-400 text-[10px] sm:text-xs mt-1.5 tracking-[0.2em] uppercase font-bold">
            PERMANENT HARDWARE ENHANCEMENTS
          </p>

          <div className="flex justify-center items-center gap-3 mt-2.5">
            <div className="pixel-panel-sm px-2.5 py-1 bg-[#0b0e14] border-[#334155] text-xs font-mono flex items-center gap-1.5">
              <Skull className="w-3.5 h-3.5 text-[#ff2a6d]" />
              <span className="text-white font-bold tabular-nums">
                {totalLifetimeKills.toLocaleString()}
              </span>
              <span className="text-slate-400">KILLS</span>
            </div>

            <div className="pixel-panel-sm px-2.5 py-1 bg-[#0b0e14] border-[#ffb703] text-xs font-mono flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#ffb703]" />
              <span className="text-[#ffb703] font-bold tabular-nums">{points}</span>
              <span className="text-slate-300">PTS</span>
            </div>
          </div>
        </div>

        {/* Flash Message */}
        {flashMessage && (
          <div className="mb-3 p-2 bg-[#0a1b19] border-2 border-[#00f5d4] text-[#00f5d4] font-pixel text-[10px] sm:text-xs text-center">
            {flashMessage}
          </div>
        )}

        {/* Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 items-stretch">
          {UPGRADEABLE_POWERUP_KEYS.map((key) => {
            const info = POWERUP_INFO[key];
            const level = powerUpLevels[key] ?? 1;
            const cost = getPowerUpCost(key);
            const isMaxed = level >= MAX_POWERUP_LEVEL;
            const canAfford = !isMaxed && points >= cost;

            const isDropRate = key === 'drop_rate';
            const currentDuration = isDropRate
              ? 0
              : Math.round(
                  (BASE_POWERUP_DURATIONS[key] +
                    (level - 1) * POWERUP_DURATION_PER_LEVEL) /
                    60
                );
            const nextDuration = isDropRate
              ? 0
              : Math.round(
                  (BASE_POWERUP_DURATIONS[key] + level * POWERUP_DURATION_PER_LEVEL) /
                    60
                );
            const currentDropBonus = (level - 1) * 15;
            const nextDropBonus = level * 15;

            return (
              <button
                key={key}
                id={`btn-firmware-${key}`}
                type="button"
                disabled={!canAfford}
                aria-label={`Upgrade ${info.name} level ${level}`}
                onClick={() => canAfford && handleUpgrade(key)}
                className={cn(
                  'pixel-panel-sm p-2.5 sm:p-3 h-full flex flex-col items-center justify-between text-center gap-2 w-full transition-transform duration-100',
                  isMaxed
                    ? 'border-[#ffb703] bg-[#1a1508]'
                    : canAfford
                      ? 'border-[#00f5d4] bg-[#121722] hover:-translate-y-0.5 cursor-pointer'
                      : 'border-[#334155] bg-[#0b0e14] opacity-75 cursor-not-allowed'
                )}
              >
                <div className="flex flex-col items-center gap-2 w-full">
                  {/* Icon */}
                  <div
                    className={cn(
                      'w-11 h-11 sm:w-12 sm:h-12 bg-[#0b0e14] border-2 flex items-center justify-center p-1.5',
                      isMaxed
                        ? 'border-[#ffb703]'
                        : canAfford
                          ? 'border-[#00f5d4]'
                          : 'border-[#334155]'
                    )}
                  >
                    <GameIcon id={info.icon} size={undefined} className="w-full h-full" />
                  </div>

                  {/* Title */}
                  <h3
                    className={cn(
                      'font-pixel text-[10px] sm:text-[11px] leading-snug',
                      isMaxed
                        ? 'text-[#ffb703]'
                        : canAfford
                          ? 'text-white'
                          : 'text-slate-300'
                    )}
                  >
                    {info.name.toUpperCase()}
                  </h3>

                  {/* Stacked Level & Description */}
                  <div className="flex flex-col items-center gap-1 w-full">
                    <span
                      className={cn(
                        'px-2 py-0.5 text-[10px] font-bold uppercase',
                        isMaxed
                          ? 'bg-[#ffb703] text-[#0b0e14]'
                          : 'bg-[#0b0e14] border border-[#334155] text-slate-200'
                      )}
                    >
                      {isMaxed ? '★ MAX ★' : `LVL ${level} → ${level + 1}`}
                    </span>
                    <span className="px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold bg-[#0b0e14] border border-[#334155] text-[#00f5d4] leading-tight">
                      {info.description}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-2 w-full mt-auto">
                  {/* Duration / Bonus */}
                  {isDropRate ? (
                    <div className="flex items-center gap-1 text-[11px] font-mono">
                      <span className="text-slate-400">Bonus:</span>
                      <span className="text-white font-bold">+{currentDropBonus}%</span>
                      {!isMaxed && (
                        <>
                          <span className="text-slate-500">→</span>
                          <span className="text-[#00f5d4] font-bold">+{nextDropBonus}%</span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-[11px] font-mono">
                      <span className="text-slate-400">Dur:</span>
                      <span className="text-white font-bold">{currentDuration}s</span>
                      {!isMaxed && (
                        <>
                          <span className="text-slate-500">→</span>
                          <span className="text-[#00f5d4] font-bold">{nextDuration}s</span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Segmented Progress Bar */}
                  <div className="relative w-full h-2 bg-[#0b0e14] border border-[#334155] overflow-hidden">
                    <div
                      className={cn(
                        'h-full',
                        isMaxed ? 'bg-[#ffb703]' : 'bg-[#00f5d4]'
                      )}
                      style={{ width: `${(level / MAX_POWERUP_LEVEL) * 100}%` }}
                    />
                    <div className="absolute inset-0 pixel-segments pointer-events-none" />
                  </div>

                  {/* Action Tag */}
                  {!isMaxed ? (
                    <div
                      className={cn(
                        'w-full py-1.5 px-2 font-pixel text-[9px] uppercase flex items-center justify-center gap-1 border',
                        canAfford
                          ? 'bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14]'
                          : 'bg-[#0b0e14] border-[#334155] text-slate-400'
                      )}
                    >
                      <Zap className="w-3 h-3 shrink-0" />
                      <span>{canAfford ? `UPGRADE ${cost}` : `NEED ${cost} PTS`}</span>
                    </div>
                  ) : (
                    <div className="w-full py-1.5 text-[9px] font-pixel text-[#ffb703] uppercase">
                      MAXIMUM OUTPUT
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Info Banner */}
        <div className="mt-3 p-2.5 border-2 border-[#ffb703]/40 bg-[#1a1508] flex items-center justify-between gap-2 text-xs text-slate-200">
          <span>
            <strong className="text-[#ffb703]">{KILLS_PER_POINT} KILLS = 1 PT.</strong>{' '}
            Firmware upgrades persist across all runs.
          </span>
        </div>

        {/* Close Button */}
        <div className="pt-3 flex justify-center">
          <button
            id="btn-close-firmware"
            type="button"
            aria-label="Close Firmware Mods"
            onClick={onClose}
            className="pixel-btn px-5 py-2 bg-[#121722] border-[#ff2a6d] text-[#ff2a6d] hover:bg-[#ff2a6d] hover:text-white flex items-center gap-2 font-pixel text-[10px] uppercase"
          >
            <X className="w-4 h-4" />
            <span>CLOSE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
