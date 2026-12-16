'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { Shield, Skull, Zap, ArrowUpCircle, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DIFFICULTY_SETTINGS } from '@/lib/config';
import { soundManager } from '@/lib/game/SoundManager';
import PowerUpUpgradeScreen from './PowerUpUpgradeScreen';
import { usePowerUpProgressionStore } from '@/store/PowerUpProgressionStore';
import { KILLS_PER_POINT } from '@/lib/config';
import { HERO_BANNER_DATA_URI } from '@/lib/sprites/atlasData';

interface StartScreenProps {
  initialDifficulty?: 'easy' | 'medium' | 'hard';
  onStart: (diff: 'easy' | 'medium' | 'hard') => void;
  onTitleClick?: () => void;
  disableHotkeys?: boolean;
}

const emptySubscribe = () => () => {};
function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const SECTORS: Array<{
  id: 'easy' | 'medium' | 'hard';
  label: string;
  sectorTag: string;
  hazardSummary: string;
  accentText: string;
  accentBorder: string;
  accentBg: string;
  icon: typeof Shield;
}> = [
  {
    id: 'easy',
    label: 'SANDBOX',
    sectorTag: 'SECTOR 01 // FOUNDRY YARD',
    hazardSummary: 'Conveyor Expressways • Supply Crates • Overcharge Terminals',
    accentText: 'text-[#00f5d4]',
    accentBorder: 'border-[#00f5d4]',
    accentBg: 'bg-[#00f5d4]',
    icon: Shield,
  },
  {
    id: 'medium',
    label: 'PRODUCTION',
    sectorTag: 'SECTOR 02 // SERVER CITADEL',
    hazardSummary: 'Glass Core • Fiber Boost Ring • Cryo & HV Traps',
    accentText: 'text-[#ffb703]',
    accentBorder: 'border-[#ffb703]',
    accentBg: 'bg-[#ffb703]',
    icon: Zap,
  },
  {
    id: 'hard',
    label: 'KERNEL_PANIC',
    sectorTag: 'SECTOR 03 // MELTDOWN REACTOR',
    hazardSummary: 'Magma Bridges • Paired Portals A/B • Overclock Rails',
    accentText: 'text-[#ff2a6d]',
    accentBorder: 'border-[#ff2a6d]',
    accentBg: 'bg-[#ff2a6d]',
    icon: Skull,
  },
];

export default function StartScreen({
  initialDifficulty = 'easy',
  onStart,
  onTitleClick,
  disableHotkeys = false,
}: StartScreenProps) {
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>(
    initialDifficulty
  );
  const [showUpgradeScreen, setShowUpgradeScreen] = useState(false);

  const isHydrated = useIsHydrated();
  const totalLifetimeKills = usePowerUpProgressionStore((s) => s.totalLifetimeKills);
  const spentPoints = usePowerUpProgressionStore((s) => s.spentPoints);
  const availablePoints = Math.max(
    0,
    Math.floor(totalLifetimeKills / KILLS_PER_POINT) - spentPoints
  );

  useEffect(() => {
    soundManager.preload().then(() => {
      soundManager.playMenuBGM(0.6);
    });
    return () => {
      soundManager.stopMenuBGM();
    };
  }, []);

  useEffect(() => {
    if (showUpgradeScreen || disableHotkeys) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        soundManager.unlock();
        onStart(difficulty);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [difficulty, showUpgradeScreen, disableHotkeys, onStart]);

  const handlePlay = () => {
    soundManager.unlock();
    onStart(difficulty);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto custom-scrollbar bg-[#0b0e14]">
      {/* Pixel-art hero banner backdrop */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden">
        <Image
          src={HERO_BANNER_DATA_URI}
          alt=""
          fill
          priority
          unoptimized
          className="object-cover pixel-art opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b0e14]/85 via-[#0b0e14]/55 to-[#0b0e14]/95" />
      </div>

      <div className="relative z-10 min-h-full flex items-center justify-center p-3 sm:p-6 safe-pt safe-pb safe-px">
        <div className="pixel-panel w-full max-w-3xl p-4 sm:p-8 text-center bg-[#0f141e]/95">
          {/* Header */}
          <div className="mb-5 sm:mb-7">
            <h1
              id="title-0xswarm"
              onClick={onTitleClick}
              title="0xSWARM"
              className="font-pixel text-3xl sm:text-5xl md:text-6xl text-[#00f5d4] pixel-title-shadow tracking-wider cursor-pointer select-none inline-block hover:text-[#5cffea] transition-colors"
            >
              0xSWARM
            </h1>
            <p className="text-slate-400 text-[11px] sm:text-xs mt-3 uppercase tracking-[0.25em] font-bold">
              8-BIT SURVIVAL LOOP // DUMP_THE_VOID
            </p>
          </div>

          {/* Sector / Difficulty Selection */}
          <div className="mb-5 sm:mb-7 text-left">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-pixel text-[10px] text-slate-400 uppercase tracking-wider">
                SELECT SECTOR
              </span>
              <span className="text-[11px] text-[#64748b] uppercase font-bold">
                3 COMBAT ZONES
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {SECTORS.map((sector) => {
                const Icon = sector.icon;
                const isSelected = difficulty === sector.id;
                const stats = DIFFICULTY_SETTINGS[sector.id];

                return (
                  <button
                    key={sector.id}
                    id={`btn-diff-${sector.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Select ${sector.label} sector difficulty`}
                    onClick={() => {
                      soundManager.unlock();
                      setDifficulty(sector.id);
                    }}
                    className={cn(
                      'pixel-panel-sm p-3.5 text-left transition-transform duration-100 flex flex-col justify-between gap-2.5 cursor-pointer',
                      isSelected
                        ? `${sector.accentBorder} bg-[#121722] -translate-y-0.5`
                        : 'border-[#334155] bg-[#0b0e14]/90 hover:border-[#64748b]'
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <Icon
                            className={cn(
                              'w-4 h-4 shrink-0',
                              isSelected ? sector.accentText : 'text-slate-400'
                            )}
                          />
                          <span
                            className={cn(
                              'font-pixel text-[10px] sm:text-[11px] tracking-wide',
                              isSelected ? sector.accentText : 'text-slate-200'
                            )}
                          >
                            {sector.label}
                          </span>
                        </div>
                        {isSelected && (
                          <span
                            className={cn(
                              'px-1.5 py-0.5 text-[9px] font-bold text-[#0b0e14] uppercase',
                              sector.accentBg
                            )}
                          >
                            ACTIVE
                          </span>
                        )}
                      </div>

                      <p className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">
                        {sector.sectorTag}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                        {sector.hazardSummary}
                      </p>
                    </div>

                    {/* Multipliers from DIFFICULTY_SETTINGS */}
                    <div className="pt-2 border-t border-[#1e293b] flex flex-wrap gap-1 text-[10px] font-mono">
                      <span className="px-1.5 py-0.5 bg-[#0b0e14] border border-[#334155] text-slate-300">
                        HP {stats.hpMult}x
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#0b0e14] border border-[#334155] text-slate-300">
                        DMG {stats.dmgMult}x
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#0b0e14] border border-[#334155] text-slate-300">
                        SPW {stats.spawnMult}x
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#0b0e14] border border-[#334155] text-slate-300">
                        SPD {stats.speedMult}x
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#0b0e14] border border-[#334155] text-[#00f5d4]">
                        XP {stats.xpMult}x
                      </span>
                      {stats.playerHpBonus > 0 && (
                        <span className="px-1.5 py-0.5 bg-[#0b0e14] border border-[#00f5d4]/60 text-[#00f5d4] font-bold">
                          +{stats.playerHpBonus} HP
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 mb-5">
            <button
              id="btn-firmware-mods"
              type="button"
              aria-label="Open Firmware Mods Permanent Upgrades"
              onClick={() => {
                soundManager.unlock();
                setShowUpgradeScreen(true);
              }}
              className="sm:col-span-2 pixel-btn bg-[#121722] border-[#ffb703] text-[#ffb703] hover:bg-[#1a2234] py-3.5 px-4 flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-wider"
            >
              <ArrowUpCircle className="w-4 h-4 shrink-0" />
              <span>FIRMWARE MODS</span>
              {isHydrated && availablePoints > 0 && (
                <span className="px-1.5 py-0.5 bg-[#ffb703] text-[#0b0e14] text-[10px] font-black">
                  {availablePoints} PTS
                </span>
              )}
            </button>

            <button
              id="btn-play-game"
              type="button"
              aria-label="Execute and Play Game"
              onClick={handlePlay}
              className="sm:col-span-3 pixel-btn bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14] hover:bg-[#47ffea] py-3.5 px-5 flex items-center justify-center gap-3 font-pixel text-xs sm:text-sm uppercase tracking-wider"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>EXECUTE // PLAY</span>
              <span className="hidden sm:inline-block px-1.5 py-0.5 bg-[#0b0e14] text-[#00f5d4] font-mono text-[10px]">
                ENTER
              </span>
            </button>
          </div>

          {/* Controls Bar */}
          <div className="pt-3 border-t-2 border-[#1e293b]">
            <div className="flex sm:hidden flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-slate-400 font-mono uppercase tracking-wider">
              <span>TOUCH DRAG: MOVE</span>
              <span className="text-[#334155]">•</span>
              <span>DASH BTN: PHASE DASH</span>
            </div>
            <div className="hidden sm:flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono uppercase tracking-wider">
              <span>WASD / ARROWS: MOVE</span>
              <span className="text-[#334155]">•</span>
              <span>SPACE: PHASE DASH</span>
              <span className="text-[#334155]">•</span>
              <span>ESC: PAUSE</span>
              <span className="text-[#334155]">•</span>
              <span>F3: PERF HUD</span>
            </div>
          </div>
        </div>
      </div>

      {showUpgradeScreen && (
        <PowerUpUpgradeScreen onClose={() => setShowUpgradeScreen(false)} />
      )}
    </div>
  );
}
