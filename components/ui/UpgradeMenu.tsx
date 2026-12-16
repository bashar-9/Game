'use client';

import { useState, useEffect, useCallback } from 'react';
import { UPGRADES_LIST, Upgrade } from '@/lib/config';
import { GameIcon } from './GameIcons';
import type { IPlayer } from '@/lib/game/types';
import { useGameStore } from '@/store/useGameStore';
import { soundManager } from '@/lib/game/SoundManager';
import { cn } from '@/lib/utils';

interface UpgradeMenuProps {
  onSelect: (id: string) => void;
  player?: IPlayer;
}

interface DisplayWeaponChip {
  id: string;
  icon: string;
  name: string;
  desc?: string;
}

const MAIN_GUN_STATS = [
  'multishot',
  'haste',
  'damage',
  'pierce',
  'size',
  'critChance',
  'critDamage',
];

function generateOptions(player?: IPlayer, excludeIds: string[] = []): Upgrade[] {
  const available = UPGRADES_LIST.filter((u) => {
    if (excludeIds.includes(u.id)) return false;
    if (u.isMaxed && player) {
      return !u.isMaxed(player);
    }
    return true;
  });

  const pool = available.length > 0
    ? available
    : UPGRADES_LIST.filter((u) => !(u.isMaxed && player && u.isMaxed(player)));

  const shuffled = [...pool].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, 3);
}

export default function UpgradeMenu({ onSelect, player }: UpgradeMenuProps) {
  const rerolls = useGameStore((s) => s.rerolls);
  const rerollPoints = useGameStore((s) => s.rerollPoints);
  const paidRerollCount = useGameStore((s) => s.paidRerollCount);
  const consumeReroll = useGameStore((s) => s.consumeReroll);

  const [options, setOptions] = useState<Upgrade[]>(() => generateOptions(player, []));
  const [rerollKey, setRerollKey] = useState(0);

  const handleReroll = useCallback(() => {
    if (consumeReroll()) {
      const currentIds = options.map((o) => o.id);
      setOptions(generateOptions(player, currentIds));
      setRerollKey((k) => k + 1);
      soundManager.play('upgrade_reroll', 'sfx', 0.8);
    }
  }, [consumeReroll, options, player]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const idx = Number(e.key) - 1;
        const chosen = options[idx];
        if (chosen) {
          e.preventDefault();
          onSelect(chosen.id);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReroll();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [options, onSelect, handleReroll]);

  const currentCost = 75 * (paidRerollCount + 1);
  const canAfford = rerolls > 0 || rerollPoints >= currentCost;

  const isEvoReady = (u: Upgrade) => {
    if (!u.evoName) return false;
    const nextLevel = u.count + 1;
    if (u.id === 'repulsion') return nextLevel === 5;
    if (u.id === 'critChance') return nextLevel === 3;
    return nextLevel > 0 && nextLevel % 5 === 0;
  };

  const getEvoProgress = (u: Upgrade) => {
    if (!u.evoName) return { current: 0, next: 0, percent: 0 };

    let nextEvo = (Math.floor(u.count / 5) + 1) * 5;
    let prevEvo = Math.floor(u.count / 5) * 5;

    if (u.id === 'repulsion') {
      nextEvo = 5;
      prevEvo = 0;
    } else if (u.id === 'critChance') {
      nextEvo = 3;
      prevEvo = 0;
    }

    const progress = u.count - prevEvo;
    const needed = Math.max(1, nextEvo - prevEvo);

    return {
      current: u.count,
      next: nextEvo,
      percent: Math.min(100, (progress / needed) * 100),
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#0b0e14]/92 px-3 py-4 sm:p-6 safe-pt safe-pb safe-px overflow-y-auto custom-scrollbar">
      <div className="w-full max-w-5xl flex flex-col my-auto">
        {/* Header */}
        <div className="shrink-0 mb-3 sm:mb-5 text-center">
          <h2 className="font-pixel text-lg sm:text-3xl md:text-4xl text-[#00f5d4] pixel-title-shadow tracking-wide">
            PATCH DETECTED
          </h2>
          <p className="text-slate-400 text-[10px] sm:text-xs mt-1.5 sm:mt-2 tracking-[0.2em] uppercase font-bold">
            INJECT CODE MODULE // KEYS [1] [2] [3]
          </p>
          <div className="flex justify-center items-center gap-3 mt-2 sm:mt-3">
            <div className="pixel-panel-sm px-3 py-1 bg-[#0f141e] border-[#ffb703] text-xs font-mono">
              <span className="text-slate-400">REROLL PTS: </span>
              <span className="text-[#ffb703] font-bold">{rerollPoints}</span>
            </div>
          </div>
        </div>

        {/* Cards */}
        {options.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
            {options.map((u, index) => {
              const evo = isEvoReady(u);
              const evoProgress = getEvoProgress(u);
              const isWeapon = u.type === 'weapon';

              const affectedWeapons: DisplayWeaponChip[] = !isWeapon
                ? UPGRADES_LIST.filter(
                    (w) => w.type === 'weapon' && w.scalesWith?.includes(u.id)
                  ).map((w) => ({
                    id: w.id,
                    icon: w.icon,
                    name: w.name,
                    desc: w.desc,
                  }))
                : [];

              if (!isWeapon && MAIN_GUN_STATS.includes(u.id)) {
                affectedWeapons.unshift({
                  id: 'main_gun',
                  icon: 'crosshair',
                  name: 'MAIN GUN',
                  desc: 'Primary Blaster',
                });
              }

              const scalingStats =
                isWeapon && u.scalesWith
                  ? UPGRADES_LIST.filter((s) => u.scalesWith?.includes(s.id))
                  : [];

              return (
                <button
                  key={`${u.id}-${rerollKey}`}
                  id={`btn-upgrade-${u.id}`}
                  type="button"
                  aria-label={`Select ${u.name} upgrade (shortcut ${index + 1})`}
                  onClick={() => onSelect(u.id)}
                  style={{ animationDelay: `${index * 45}ms` }}
                  className={cn(
                    'pixel-panel animate-pixel-in relative p-3 sm:p-4 h-full min-h-[44px] flex flex-col items-center justify-between text-center gap-2 sm:gap-2.5 w-full cursor-pointer transition-transform duration-100 hover:-translate-y-1',
                    evo
                      ? 'border-[#ffb703] bg-[#1a1508]'
                      : isWeapon
                        ? 'border-[#ff2a6d] bg-[#180c12] hover:bg-[#1f0f17]'
                        : 'border-[#00f5d4]/75 bg-[#0f141e] hover:border-[#00f5d4] hover:bg-[#121722]'
                  )}
                >
                  {/* Top Badges */}
                  <div className="w-full flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border',
                        evo
                          ? 'bg-[#ffb703]/20 border-[#ffb703] text-[#ffb703]'
                          : isWeapon
                            ? 'bg-[#ff2a6d]/20 border-[#ff2a6d] text-[#ff2a6d]'
                            : 'bg-[#00f5d4]/10 border-[#00f5d4]/50 text-[#00f5d4]'
                      )}
                    >
                      {isWeapon ? 'WEAPON' : 'MODULE'}
                    </span>

                    <span className="px-2 py-0.5 bg-[#0b0e14] border border-[#334155] font-pixel text-[10px] text-[#ffb703]">
                      [{index + 1}]
                    </span>
                  </div>

                  {/* Icon */}
                  <div
                    className={cn(
                      'w-14 h-14 sm:w-16 sm:h-16 bg-[#0b0e14] border-2 flex items-center justify-center p-2',
                      evo
                        ? 'border-[#ffb703]'
                        : isWeapon
                          ? 'border-[#ff2a6d]'
                          : 'border-[#334155]'
                    )}
                  >
                    <GameIcon id={u.icon} size={undefined} className="w-full h-full" />
                  </div>

                  {/* Title & Level */}
                  <div className="flex flex-col gap-1.5 w-full items-center">
                    <h3
                      className={cn(
                        'font-pixel text-xs sm:text-sm leading-snug',
                        evo
                          ? 'text-[#ffb703]'
                          : isWeapon
                            ? 'text-[#ff2a6d]'
                            : 'text-white'
                      )}
                    >
                      {u.name}
                    </h3>

                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 text-[10px] font-bold uppercase',
                          evo
                            ? 'bg-[#ffb703] text-[#0b0e14]'
                            : 'bg-[#121722] border border-[#334155] text-slate-200'
                        )}
                      >
                        {evo ? '★ EVOLUTION ★' : `LVL ${u.count} → ${u.count + 1}`}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 text-[10px] font-bold uppercase border',
                          evo
                            ? 'bg-[#ffb703]/15 border-[#ffb703]/50 text-[#ffb703]'
                            : isWeapon
                              ? 'bg-[#ff2a6d]/15 border-[#ff2a6d]/40 text-[#ff2a6d]'
                              : 'bg-[#00f5d4]/15 border-[#00f5d4]/40 text-[#00f5d4]'
                        )}
                      >
                        {u.stat}
                      </span>
                    </div>

                    <p
                      className={cn(
                        'text-xs leading-relaxed mt-1 min-h-[2.5rem]',
                        evo ? 'text-[#ffd166]' : 'text-slate-300'
                      )}
                    >
                      {evo ? u.evoDesc : u.desc}
                    </p>

                    {/* Synergies: Weapon */}
                    {isWeapon && scalingStats.length > 0 && (
                      <div className="w-full pt-2 border-t border-[#1e293b] flex flex-col items-center gap-1.5">
                        <span className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">
                          Scales With
                        </span>
                        <div className="flex flex-wrap justify-center gap-1">
                          {scalingStats.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center gap-1 bg-[#0b0e14] px-1.5 py-0.5 border border-[#334155]"
                              title={s.desc}
                            >
                              <div className="w-3 h-3">
                                <GameIcon id={s.icon} size={undefined} className="w-full h-full" />
                              </div>
                              <span className="text-[9px] font-bold text-slate-300 uppercase">
                                {s.name}
                              </span>
                            </div>
                          ))}
                          <div className="flex items-center bg-[#0b0e14] px-1.5 py-0.5 border border-[#334155]">
                            <span className="text-[9px] font-bold text-slate-300 uppercase">
                              LEVEL
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Synergies: Stat */}
                    {!isWeapon && affectedWeapons.length > 0 && (
                      <div className="w-full pt-2 border-t border-[#1e293b] flex flex-col items-center gap-1.5">
                        <span className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">
                          Improves
                        </span>
                        <div className="flex flex-wrap justify-center gap-1">
                          {affectedWeapons.map((w) => (
                            <div
                              key={w.id}
                              className="flex items-center gap-1 bg-[#ff2a6d]/10 px-1.5 py-0.5 border border-[#ff2a6d]/40"
                              title={w.desc}
                            >
                              <div className="w-3 h-3">
                                <GameIcon id={w.icon} size={undefined} className="w-full h-full" />
                              </div>
                              <span className="text-[9px] font-bold text-[#ff2a6d] uppercase">
                                {w.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Evolution Progress */}
                    {u.evoName && !evo && evoProgress.next > u.count && (
                      <div className="w-full pt-2 border-t border-[#1e293b] flex flex-col gap-1 mt-auto">
                        <div className="flex items-center justify-between text-[9px] font-bold uppercase">
                          <span className="text-slate-400">Evo Target</span>
                          <span className="text-[#ffb703]">Lv.{evoProgress.next}</span>
                        </div>
                        <div className="relative w-full h-2 bg-[#0b0e14] border border-[#334155] overflow-hidden">
                          <div
                            className="h-full bg-[#ffb703]"
                            style={{ width: `${evoProgress.percent}%` }}
                          />
                          <div className="absolute inset-0 pixel-segments pointer-events-none" />
                        </div>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="pixel-panel p-6 text-center max-w-md mx-auto">
            <p className="font-pixel text-xs text-[#ffb703] mb-4">ALL MODULES MAXED OUT</p>
            <button
              id="btn-upgrade-continue"
              type="button"
              onClick={() => onSelect('')}
              className="pixel-btn px-6 py-3 bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14] font-pixel text-xs uppercase"
            >
              RESUME COMBAT
            </button>
          </div>
        )}

        {/* Reroll Button */}
        {options.length > 0 && (
          <div className="shrink-0 pt-5 flex justify-center">
            <button
              id="btn-reroll"
              type="button"
              aria-label="Reroll Upgrade Options (shortcut R)"
              onClick={handleReroll}
              disabled={!canAfford}
              className={cn(
                'pixel-btn px-5 py-2.5 flex items-center gap-3',
                canAfford
                  ? 'bg-[#121722] border-[#00f5d4] text-white hover:bg-[#1a2234]'
                  : 'bg-[#0f141e] border-[#334155] text-slate-500'
              )}
            >
              <GameIcon id="sector_rebuild" size={20} />
              <div className="flex flex-col items-start text-left">
                <span className="font-pixel text-[10px] text-white flex items-center gap-2">
                  REROLL <span className="text-[#ffb703]">[R]</span>
                </span>
                <span
                  className={cn(
                    'text-[11px] font-mono font-bold',
                    rerolls > 0
                      ? 'text-[#00f5d4]'
                      : rerollPoints >= currentCost
                        ? 'text-[#ffb703]'
                        : 'text-[#ff2a6d]'
                  )}
                >
                  {rerolls > 0 ? `${rerolls} FREE` : `${currentCost} PTS`}
                </span>
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
