'use client';

import { useGameStore } from '@/store/useGameStore';
import { UPGRADES_LIST } from '@/lib/config';
import { formatTime, cn } from '@/lib/utils';
import { GameIcon } from './GameIcons';

export function StatsDisplay() {
  const level = useGameStore((s) => s.level);
  const xp = useGameStore((s) => s.xp);
  const xpToNext = useGameStore((s) => s.xpToNext);
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const killCount = useGameStore((s) => s.killCount);
  const time = useGameStore((s) => s.time);
  const damage = useGameStore((s) => s.damage);
  const wave = useGameStore((s) => s.wave);
  const waveName = useGameStore((s) => s.waveName);

  const acquiredUpgrades = UPGRADES_LIST.filter((u) => u.count > 0);
  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (xp / Math.max(1, xpToNext)) * 100));

  return (
    <div className="w-full text-sm">
      {/* Core Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
        <StatCard label="VER" value={`v${level}`} color="text-[#ffb703]" />
        <StatCard label="WAVE" value={`W${wave}`} subtext={waveName} color="text-[#00f5d4]" />
        <StatCard label="TIME" value={formatTime(time)} color="text-white" />
        <StatCard label="DMG" value={Math.floor(damage).toLocaleString()} color="text-[#ff2a6d]" />
        <StatCard label="KILLS" value={killCount.toLocaleString()} color="text-[#00f5d4]" />
      </div>

      {/* HP & XP Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        <div className="pixel-panel-sm p-3 bg-[#0b0e14] border-[#334155]">
          <div className="flex justify-between items-center mb-1.5 text-xs">
            <span className="text-slate-300 uppercase tracking-wider font-bold">
              HEALTH
            </span>
            <span className="text-[#00f5d4] font-mono font-bold tabular-nums">
              {Math.ceil(hp)} / {Math.ceil(maxHp)}
            </span>
          </div>
          <div className="relative h-3 bg-[#0f141e] border border-[#334155] overflow-hidden">
            <div className="h-full bg-[#00f5d4]" style={{ width: `${hpPct}%` }} />
            <div className="absolute inset-0 pixel-segments pointer-events-none" />
          </div>
        </div>

        <div className="pixel-panel-sm p-3 bg-[#0b0e14] border-[#334155]">
          <div className="flex justify-between items-center mb-1.5 text-xs">
            <span className="text-slate-300 uppercase tracking-wider font-bold">
              EXPERIENCE
            </span>
            <span className="text-[#ffb703] font-mono font-bold tabular-nums">
              {Math.floor(xp)} / {xpToNext}
            </span>
          </div>
          <div className="relative h-3 bg-[#0f141e] border border-[#334155] overflow-hidden">
            <div className="h-full bg-[#ffb703]" style={{ width: `${xpPct}%` }} />
            <div className="absolute inset-0 pixel-segments pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Acquired Upgrades */}
      {acquiredUpgrades.length > 0 && (
        <div className="border-t-2 border-[#1e293b] pt-4">
          <div className="flex items-center justify-between mb-3">
            <span className="font-pixel text-[10px] text-slate-300 uppercase">
              ACTIVE MODULES
            </span>
            <span className="px-2 py-0.5 bg-[#0b0e14] border border-[#00f5d4] text-[#00f5d4] text-xs font-mono font-bold">
              {acquiredUpgrades.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {acquiredUpgrades.map((u) => (
              <UpgradeCard key={u.id} upgrade={u} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  subtext,
  color,
}: {
  label: string;
  value: string;
  subtext?: string;
  color: string;
}) {
  return (
    <div className="pixel-panel-sm p-2.5 bg-[#0b0e14] border-[#334155] flex flex-col items-center justify-center text-center">
      <span className="text-slate-400 text-[9px] uppercase tracking-wider font-bold">
        {label}
      </span>
      <span className={cn(color, 'text-base sm:text-xl font-mono font-bold tabular-nums')}>
        {value}
      </span>
      {subtext && (
        <span className="text-[9px] text-slate-400 uppercase truncate max-w-full">
          {subtext}
        </span>
      )}
    </div>
  );
}

function UpgradeCard({ upgrade: u }: { upgrade: (typeof UPGRADES_LIST)[0] }) {
  const isMaxed = u.count >= u.maxLevel;
  const progress = Math.min(100, (u.count / Math.max(1, u.maxLevel)) * 100);

  return (
    <div
      className={cn(
        'pixel-panel-sm flex items-center gap-2.5 p-2.5 bg-[#0b0e14]',
        isMaxed ? 'border-[#ffb703]' : 'border-[#334155]'
      )}
    >
      <div className="w-8 h-8 bg-[#0f141e] border border-[#334155] flex items-center justify-center shrink-0">
        <GameIcon id={u.icon} size={22} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span
            className={cn(
              'text-[11px] font-bold truncate',
              isMaxed ? 'text-[#ffb703]' : 'text-white'
            )}
          >
            {u.name}
          </span>
          <span
            className={cn(
              'text-[10px] font-mono font-bold shrink-0',
              isMaxed ? 'text-[#ffb703]' : 'text-[#00f5d4]'
            )}
          >
            {u.count}/{u.maxLevel}
          </span>
        </div>
        <div className="relative h-1.5 bg-[#0f141e] border border-[#334155] overflow-hidden">
          <div
            className={cn('h-full', isMaxed ? 'bg-[#ffb703]' : 'bg-[#00f5d4]')}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
