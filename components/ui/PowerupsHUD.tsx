'use client';

import { useSyncExternalStore } from 'react';
import { useGameStore } from '@/store/useGameStore';
import { POWERUP_INFO, POWERUP_DURATIONS } from '@/lib/config';
import { GameIcon } from './GameIcons';
import { cn } from '@/lib/utils';

function subscribeShortLandscape(cb: () => void): () => void {
  const mql = window.matchMedia('(max-height: 460px)');
  mql.addEventListener('change', cb);
  return () => mql.removeEventListener('change', cb);
}

function getShortLandscapeSnapshot(): boolean {
  return window.matchMedia('(max-height: 460px)').matches;
}

interface PowerupSlotProps {
  type: 'double_stats' | 'invulnerability' | 'magnet' | 'time_freeze';
  duration: number;
  maxDuration: number;
  compact: boolean;
}

function PowerupSlot({ type, duration, maxDuration, compact }: PowerupSlotProps) {
  const info = POWERUP_INFO[type];
  if (!info) return null;

  const progress = Math.min(1, Math.max(0, duration / Math.max(1, maxDuration)));
  const secondsLeft = Math.ceil(duration / 60);
  const isLow = duration < 180;

  return (
    <div
      className={cn(
        'pixel-panel-sm bg-[#0f141e]/95 p-1.5 sm:p-2 flex items-center gap-2',
        compact ? 'min-w-[44px]' : 'min-w-[144px]',
        isLow && 'animate-pixel-blink'
      )}
      style={{ borderColor: info.color }}
    >
      <div
        className={cn(
          'bg-[#0b0e14] border border-[#334155] flex items-center justify-center shrink-0',
          compact ? 'w-7 h-7' : 'w-9 h-9'
        )}
        style={{ borderColor: info.color }}
      >
        <GameIcon id={info.emoji} size={compact ? 18 : 20} />
      </div>

      {!compact && (
        <div className="flex-1 min-w-0 flex flex-col gap-1">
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
      )}

      {compact && (
        <span
          className="text-[9px] font-mono font-bold px-1 py-0.5 text-[#0b0e14] tabular-nums"
          style={{ backgroundColor: info.color }}
        >
          {secondsLeft}s
        </span>
      )}
    </div>
  );
}

const POWERUP_TYPES = [
  'double_stats',
  'invulnerability',
  'magnet',
  'time_freeze',
] as const;

export default function PowerupsHUD() {
  const activePowerups = useGameStore((s) => s.activePowerups);
  const activeMaxDurations = useGameStore((s) => s.activePowerupMaxDurations);
  const isMobileViewport = useGameStore((s) => s.isMobileViewport);
  const isShortLandscape = useSyncExternalStore(
    subscribeShortLandscape,
    getShortLandscapeSnapshot,
    () => false
  );

  const activeList = POWERUP_TYPES.filter((t) => (activePowerups?.[t] ?? 0) > 0);
  if (activeList.length === 0) return null;

  const isCompact = isMobileViewport || isShortLandscape;

  return (
    <div
      className={cn(
        'fixed z-20 pointer-events-none',
        isShortLandscape
          ? 'bottom-12 left-3 safe-pb safe-px'
          : isMobileViewport
            ? 'right-3 bottom-32 safe-pb safe-px'
            : 'right-4 top-1/2 -translate-y-1/2'
      )}
    >
      <div className={cn('flex gap-2', isShortLandscape ? 'flex-row flex-wrap' : 'flex-col')}>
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
              compact={isCompact}
            />
          );
        })}
      </div>
    </div>
  );
}
