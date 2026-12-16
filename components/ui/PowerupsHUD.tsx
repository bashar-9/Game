'use client';

import { useGameStore } from '@/store/useGameStore';
import { POWERUP_INFO, POWERUP_DURATIONS } from '@/lib/config';
import { GameIcon } from './GameIcons';
import { cn } from '@/lib/utils';

interface PowerupSlotProps {
  type: 'double_stats' | 'invulnerability' | 'magnet';
  duration: number;
  maxDuration: number;
}

function PowerupSlot({ type, duration, maxDuration }: PowerupSlotProps) {
  const info = POWERUP_INFO[type];
  if (!info) return null;

  const progress = Math.min(1, Math.max(0, duration / Math.max(1, maxDuration)));
  const secondsLeft = Math.ceil(duration / 60);
  const isLow = duration < 180;

  return (
    <div
      className={cn(
        'pixel-panel-sm bg-[#0f141e]/95 p-1.5 sm:p-2 flex items-center gap-2 min-w-[44px] sm:min-w-[144px]',
        isLow && 'animate-pixel-blink'
      )}
      style={{ borderColor: info.color }}
    >
      <div
        className="w-8 h-8 sm:w-9 sm:h-9 bg-[#0b0e14] border border-[#334155] flex items-center justify-center shrink-0"
        style={{ borderColor: info.color }}
      >
        <GameIcon id={info.emoji} size={20} />
      </div>

      <div className="flex-1 min-w-0 hidden sm:flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[10px] font-bold tracking-wider truncate"
            style={{ color: info.color }}
          >
            {info.name}
          </span>
          <span className="text-[10px] font-mono text-slate-200 tabular-nums shrink-0">
            {secondsLeft}s
          </span>
        </div>

        <div className="relative h-1.5 bg-[#0b0e14] border border-[#334155] overflow-hidden">
          <div
            className="h-full transition-[width] duration-75"
            style={{
              width: `${progress * 100}%`,
              backgroundColor: info.color,
            }}
          />
          <div className="absolute inset-0 pixel-segments pointer-events-none" />
        </div>
      </div>

      {/* Mobile countdown pill */}
      <span
        className="sm:hidden text-[9px] font-mono font-bold px-1 py-0.5 text-[#0b0e14]"
        style={{ backgroundColor: info.color }}
      >
        {secondsLeft}s
      </span>
    </div>
  );
}

const POWERUP_TYPES = ['double_stats', 'invulnerability', 'magnet'] as const;

export default function PowerupsHUD() {
  const activePowerups = useGameStore((s) => s.activePowerups);
  const activeMaxDurations = useGameStore((s) => s.activePowerupMaxDurations);

  const activeList = POWERUP_TYPES.filter((t) => (activePowerups?.[t] ?? 0) > 0);
  if (activeList.length === 0) return null;

  return (
    <div className="fixed z-20 pointer-events-none right-2 sm:right-4 bottom-8 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2">
      <div className="flex flex-col gap-2">
        {activeList.map((type) => {
          const duration = activePowerups[type] || 0;
          const maxDuration =
            activeMaxDurations?.[type] || POWERUP_DURATIONS[type] || 900;

          return (
            <PowerupSlot
              key={type}
              type={type}
              duration={duration}
              maxDuration={maxDuration}
            />
          );
        })}
      </div>
    </div>
  );
}
