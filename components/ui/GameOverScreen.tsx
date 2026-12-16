'use client';

import { useState } from 'react';
import { useGameStore } from '@/store/useGameStore';
import { formatTime } from '@/lib/utils';
import { RotateCw, ArrowUpCircle } from 'lucide-react';
import { GameIcon } from './GameIcons';
import { usePowerUpProgressionStore } from '@/store/PowerUpProgressionStore';
import PowerUpUpgradeScreen from './PowerUpUpgradeScreen';
import { KILLS_PER_POINT } from '@/lib/config';

interface GameOverScreenProps {
  onRestart: () => void;
}

export default function GameOverScreen({ onRestart }: GameOverScreenProps) {
  const time = useGameStore((s) => s.time);
  const killCount = useGameStore((s) => s.killCount);
  const level = useGameStore((s) => s.level);
  const damage = useGameStore((s) => s.damage);
  const wave = useGameStore((s) => s.wave);
  const waveName = useGameStore((s) => s.waveName);
  const bossesDefeated = useGameStore((s) => s.bossesDefeated);

  const [showUpgradeScreen, setShowUpgradeScreen] = useState(false);

  const pointsEarned = Number((killCount / KILLS_PER_POINT).toFixed(2));
  const totalLifetimeKills = usePowerUpProgressionStore((s) => s.totalLifetimeKills);
  const spentPoints = usePowerUpProgressionStore((s) => s.spentPoints);
  const availablePoints = Math.max(
    0,
    Math.floor(totalLifetimeKills / KILLS_PER_POINT) - spentPoints
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0e14]/94 p-3 sm:p-5 overflow-y-auto custom-scrollbar">
      <div className="pixel-panel border-[#ff2a6d] bg-[#0f141e] p-5 sm:p-8 text-center max-w-2xl w-full animate-pixel-in">
        {/* Header */}
        <div className="mb-5 border-b-2 border-[#334155] pb-4">
          <h2 className="font-pixel text-2xl sm:text-4xl text-[#ff2a6d] pixel-title-shadow tracking-wide">
            SYSTEM HALTED
          </h2>
          <p className="text-slate-400 text-[10px] sm:text-xs mt-2 uppercase tracking-[0.25em] font-bold">
            CORE_DUMP_COMPLETE
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 mb-5">
          <StatCard label="TIME SURVIVED" value={formatTime(time)} icon="timer" accent="text-[#00f5d4]" />
          <StatCard
            label="WAVE REACHED"
            value={`W${wave}`}
            subtext={waveName}
            icon="rng_exploit"
            accent="text-[#ffb703]"
          />
          <StatCard
            label="BOSSES DEFEATED"
            value={bossesDefeated.toString()}
            icon="overclock"
            accent="text-[#ff2a6d]"
          />
          <StatCard label="VERSION (LVL)" value={`VER.${level}`} icon="io_accelerator" accent="text-[#ffb703]" />
          <StatCard label="DELETIONS" value={killCount.toLocaleString()} icon="skull" accent="text-[#ff2a6d]" />
          <StatCard label="DAMAGE" value={Math.floor(damage).toLocaleString()} icon="fire" accent="text-slate-100" />
        </div>

        {/* Progression Points */}
        <div className="pixel-panel-sm bg-[#0b0e14] border-[#ffb703] p-3 mb-5">
          <p className="text-slate-400 text-[10px] uppercase tracking-widest font-bold">
            PROGRESSION EARNED
          </p>
          <div className="text-[#ffb703] font-pixel text-xs sm:text-sm mt-1">
            +{pointsEarned} POINTS ({killCount.toLocaleString()} KILLS)
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            id="btn-gameover-upgrades"
            type="button"
            aria-label="Open Firmware Mods Upgrades"
            onClick={() => setShowUpgradeScreen(true)}
            className="pixel-btn flex-1 py-3.5 px-4 bg-[#121722] border-[#ffb703] text-[#ffb703] hover:bg-[#1a2234] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
          >
            <ArrowUpCircle className="w-4 h-4 shrink-0" />
            <span>FIRMWARE MODS</span>
            {availablePoints > 0 && (
              <span className="bg-[#ffb703] text-[#0b0e14] text-[10px] px-1.5 py-0.5 font-black">
                {availablePoints}
              </span>
            )}
          </button>

          <button
            id="btn-reboot"
            type="button"
            aria-label="Reboot System and Return to Title Screen"
            onClick={onRestart}
            className="pixel-btn flex-[1.4] py-3.5 px-5 bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14] hover:bg-[#47ffea] font-pixel text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2"
          >
            <RotateCw className="w-4 h-4 shrink-0" />
            <span>REBOOT SYSTEM</span>
          </button>
        </div>
      </div>

      {showUpgradeScreen && (
        <PowerUpUpgradeScreen onClose={() => setShowUpgradeScreen(false)} />
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  subtext,
  icon,
  accent,
}: {
  label: string;
  value: string;
  subtext?: string;
  icon: string;
  accent: string;
}) {
  return (
    <div className="pixel-panel-sm bg-[#0b0e14] border-[#334155] p-3 flex flex-col items-center justify-center gap-1">
      <GameIcon id={icon} size={20} />
      <span className="text-slate-400 text-[9px] uppercase tracking-wider font-bold mt-0.5">
        {label}
      </span>
      <span className={`${accent} text-lg sm:text-xl font-mono font-bold tabular-nums`}>
        {value}
      </span>
      {subtext && (
        <span className="text-[9px] text-slate-300 uppercase tracking-wider truncate max-w-full">
          {subtext}
        </span>
      )}
    </div>
  );
}
