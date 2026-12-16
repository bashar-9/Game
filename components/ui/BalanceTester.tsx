'use client';

import { useState, useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import { UPGRADES_LIST, BASE_STATS } from '@/lib/config';
import {
  getDifficultyCurve,
  getEnemyHpScale,
  getEnemyDamageScale,
  getSpawnRatePerSec,
} from '@/lib/game/managers/DifficultyManager';
import type { EnemyType } from '@/lib/game/enemies/types';

interface BalanceTesterProps {
  onBack: () => void;
}

const ENEMY_OPTIONS: Array<{ id: EnemyType; label: string }> = [
  { id: 'basic', label: 'Basic (Byte-Drone)' },
  { id: 'swarm', label: 'Swarm (Nanite-Bug)' },
  { id: 'tank', label: 'Tank (Siege Mech)' },
  { id: 'dasher', label: 'Dasher (Interceptor)' },
  { id: 'shooter', label: 'Shooter (Plasma Turret)' },
  { id: 'splitter', label: 'Splitter (Twin-Core)' },
  { id: 'boss', label: 'Boss (Kernel Guardian)' },
];

export default function BalanceTester({ onBack }: BalanceTesterProps) {
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('hard');
  const [baseStats, setBaseStats] = useState({ ...BASE_STATS.player });
  const [upgradeLevels, setUpgradeLevels] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const u of UPGRADES_LIST) initial[u.id] = 0;
    return initial;
  });
  const [simTime, setSimTime] = useState(20);
  const [enemyType, setEnemyType] = useState<EnemyType>('basic');

  const simulationData = useMemo(() => {
    const data = [];
    const steps = simTime * 4;

    const totalLevel = Object.values(upgradeLevels).reduce((a, b) => a + b, 0) + 1;
    const getCount = (id: string) => upgradeLevels[id] || 0;

    let dmgMod = getCount('damage') * 0.25;
    if (getCount('damage') >= 15) dmgMod += 0.5;

    let hasteMod = getCount('haste') * 0.3;
    if (getCount('haste') >= 15) hasteMod += 0.6;

    let speedMod = Math.pow(1.15, getCount('speed'));
    if (getCount('speed') >= 10) speedMod *= 1.4;

    let hpAdd = getCount('maxhp') * 150;
    if (getCount('maxhp') >= 15) hpAdd += 75;

    let regenAdd = getCount('regen') * 5;
    if (getCount('regen') >= 10) regenAdd += 5;

    let projAdd = getCount('multishot');
    if (getCount('multishot') >= 15) projAdd += 2;

    let pierceAdd = getCount('pierce');
    if (getCount('pierce') >= 8) pierceAdd += 3;

    const critChanceAdd = getCount('critChance') * 0.25;
    const critMultAdd =
      getCount('critDamage') * 0.15 + Math.floor(getCount('critDamage') / 5) * 0.15;

    const finalDamage = Math.floor((baseStats.damage + (totalLevel - 1)) * (1 + dmgMod));
    const attackDelay = baseStats.attackSpeed / (1 + hasteMod);
    const attacksPerSec = 60 / Math.max(4, attackDelay);

    const projCount = baseStats.projectileCount + projAdd;
    const critChance = Math.min(1.0, baseStats.critChance + critChanceAdd);
    const critMult = baseStats.critMultiplier + critMultAdd;

    const avgHit = finalDamage * (1 - critChance) + finalDamage * critMult * critChance;
    const dps = avgHit * attacksPerSec * projCount;
    const effectiveDps = dps * (1 + baseStats.pierce + pierceAdd);

    const enemyBaseStats = BASE_STATS.enemies[enemyType] ?? BASE_STATS.enemies.basic;

    for (let t = 0; t <= steps; t++) {
      const timeMin = t * 0.25;
      const timeSec = timeMin * 60;

      const diffValue = getDifficultyCurve(timeSec);
      const enemyHp = getEnemyHpScale(
        enemyBaseStats.hpBase,
        timeSec,
        totalLevel,
        difficulty
      );
      const enemyDmg = getEnemyDamageScale(
        enemyBaseStats.damageBase,
        timeSec,
        difficulty
      );
      const spawnsPerSec = getSpawnRatePerSec(timeSec, difficulty);
      const ttk = enemyHp / Math.max(0.01, dps);

      data.push({
        time: timeMin,
        diffValue,
        enemyHp,
        enemyDmg,
        spawnsPerSec,
        playerDps: dps,
        effectiveDps,
        ttk,
      });
    }

    return {
      data,
      stats: {
        totalLevel,
        dps,
        effectiveDps,
        finalDamage,
        attacksPerSec,
        hp: baseStats.baseHp + hpAdd,
        speed: baseStats.baseSpeed * speedMod,
        regen: baseStats.regen + regenAdd,
      },
    };
  }, [baseStats, upgradeLevels, simTime, difficulty, enemyType]);

  const { data, stats } = simulationData;
  const maxVal = Math.max(10, ...data.map((d) => Math.max(d.enemyHp, d.playerDps)));
  const maxDiff = Math.max(1, ...data.map((d) => d.diffValue));
  const maxSpawn = Math.max(1, ...data.map((d) => d.spawnsPerSec));

  const getLogY = (val: number) => {
    const min = 10;
    const max = Math.max(100000, maxVal);
    const logMin = Math.log10(min);
    const logMax = Math.log10(max);
    const logVal = Math.log10(Math.max(min, val));
    return 100 - ((logVal - logMin) / Math.max(0.01, logMax - logMin)) * 100;
  };

  return (
    <div className="fixed inset-0 z-[200] bg-[#0b0e14] text-slate-100 flex flex-col overflow-hidden font-mono">
      {/* Header */}
      <div className="p-3 sm:p-4 border-b-2 border-[#334155] flex flex-wrap justify-between items-center gap-3 bg-[#0f141e]">
        <div className="flex items-center gap-3">
          <button
            id="btn-balance-back"
            type="button"
            aria-label="Back to Start Screen"
            onClick={onBack}
            className="pixel-btn px-3 py-1.5 bg-[#121722] border-[#00f5d4] text-[#00f5d4] text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> BACK
          </button>
          <h1 className="font-pixel text-xs sm:text-sm text-[#00f5d4]">
            BALANCE TESTER // 7-ENEMY TELEMETRY
          </h1>
        </div>

        <div className="flex flex-wrap gap-3 text-xs tabular-nums">
          <span className="text-slate-400">
            LVL <b className="text-white">{stats.totalLevel}</b>
          </span>
          <span className="text-slate-400">
            DPS <b className="text-[#00f5d4]">{Math.round(stats.dps).toLocaleString()}</b>
          </span>
          <span className="text-slate-400">
            EFF <b className="text-[#ffb703]">{Math.round(stats.effectiveDps).toLocaleString()}</b>
          </span>
          <span className="text-slate-400">
            HP <b className="text-[#ff2a6d]">{Math.round(stats.hp)}</b>
          </span>
          <span className="text-slate-400">
            SPD <b className="text-slate-100">{stats.speed.toFixed(1)}</b>
          </span>
          <span className="text-slate-400">
            REGEN <b className="text-[#00f5d4]">{stats.regen.toFixed(0)}/s</b>
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* SETTINGS PANEL */}
        <div className="w-full md:w-80 border-b-2 md:border-b-0 md:border-r-2 border-[#334155] overflow-y-auto custom-scrollbar p-4 space-y-5 bg-[#0f141e]/80 max-h-[42vh] md:max-h-full">
          <section className="space-y-2.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              Simulation Parameters
            </span>

            <div className="space-y-2">
              <div>
                <label
                  htmlFor="select-balance-difficulty"
                  className="text-[10px] text-slate-400 uppercase block mb-1"
                >
                  Sector Difficulty
                </label>
                <select
                  id="select-balance-difficulty"
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
                  }
                  className="w-full bg-[#0b0e14] border-2 border-[#334155] p-2 text-xs text-white"
                >
                  <option value="easy">SANDBOX (Easy)</option>
                  <option value="medium">PRODUCTION (Medium)</option>
                  <option value="hard">KERNEL_PANIC (Hard)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="select-balance-enemy"
                  className="text-[10px] text-slate-400 uppercase block mb-1"
                >
                  Enemy Archetype
                </label>
                <select
                  id="select-balance-enemy"
                  value={enemyType}
                  onChange={(e) => setEnemyType(e.target.value as EnemyType)}
                  className="w-full bg-[#0b0e14] border-2 border-[#334155] p-2 text-xs text-white"
                >
                  {ENEMY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="select-balance-simtime"
                  className="text-[10px] text-slate-400 uppercase block mb-1"
                >
                  Horizon: {simTime} min
                </label>
                <input
                  id="select-balance-simtime"
                  type="range"
                  min="5"
                  max="30"
                  step="5"
                  value={simTime}
                  onChange={(e) => setSimTime(Number(e.target.value))}
                  className="pixel-slider w-full"
                />
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Upgrades
              </span>
              <button
                id="btn-balance-reset-upgrades"
                type="button"
                onClick={() => {
                  const next: Record<string, number> = {};
                  for (const u of UPGRADES_LIST) next[u.id] = 0;
                  setUpgradeLevels(next);
                }}
                className="text-[10px] text-[#ff2a6d] hover:underline font-bold uppercase cursor-pointer"
              >
                RESET
              </button>
            </div>

            <div className="space-y-1.5">
              {UPGRADES_LIST.map((u) => (
                <div
                  key={u.id}
                  className="space-y-1 bg-[#0b0e14] border border-[#1e293b] p-2"
                >
                  <div className="flex justify-between text-xs">
                    <label
                      htmlFor={`range-balance-upgrade-${u.id}`}
                      className={
                        upgradeLevels[u.id] ? 'text-[#00f5d4] font-bold' : 'text-slate-400'
                      }
                    >
                      {u.name}
                    </label>
                    <span className="font-mono tabular-nums">
                      {upgradeLevels[u.id] || 0}/{u.maxLevel}
                    </span>
                  </div>
                  <input
                    id={`range-balance-upgrade-${u.id}`}
                    type="range"
                    min="0"
                    max={u.maxLevel}
                    value={upgradeLevels[u.id] || 0}
                    onChange={(e) =>
                      setUpgradeLevels((p) => ({
                        ...p,
                        [u.id]: parseInt(e.target.value, 10),
                      }))
                    }
                    className="pixel-slider w-full"
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              Base Stats Override
            </span>
            <div className="space-y-1.5">
              {Object.entries(baseStats).map(([key, val]) => {
                if (typeof val !== 'number') return null;
                return (
                  <div
                    key={key}
                    className="flex justify-between items-center text-xs bg-[#0b0e14] border border-[#1e293b] px-2 py-1"
                  >
                    <label
                      htmlFor={`input-balance-stat-${key}`}
                      className="text-slate-300"
                    >
                      {key}
                    </label>
                    <input
                      id={`input-balance-stat-${key}`}
                      type="number"
                      value={val}
                      onChange={(e) => {
                        const parsed = parseFloat(e.target.value);
                        setBaseStats((p) => ({
                          ...p,
                          [key]: Number.isFinite(parsed) ? parsed : 0,
                        }));
                      }}
                      className="w-20 bg-[#0f141e] border border-[#334155] px-1.5 py-0.5 text-right text-white"
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* CHARTS */}
        <div className="flex-1 p-4 sm:p-6 flex flex-col gap-5 overflow-y-auto custom-scrollbar">
          {/* Chart 1: Enemy HP vs Player DPS */}
          <div className="pixel-panel p-4 h-[300px] flex flex-col">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-pixel text-[10px] sm:text-xs text-slate-200">
                ENEMY HP VS PLAYER DPS (LOG10)
              </h2>
              <div className="flex gap-4 text-[10px] font-bold">
                <span className="flex items-center gap-1.5 text-[#00f5d4]">
                  <span className="w-2.5 h-2.5 bg-[#00f5d4]" /> PLAYER DPS
                </span>
                <span className="flex items-center gap-1.5 text-[#ff2a6d]">
                  <span className="w-2.5 h-2.5 bg-[#ff2a6d]" /> ENEMY HP
                </span>
              </div>
            </div>

            <div className="flex-1 relative border-l-2 border-b-2 border-[#334155] ml-9 mb-6">
              {[0, 25, 50, 75, 100].map((y) => (
                <div
                  key={y}
                  className="absolute left-0 right-0 border-t border-[#1e293b]"
                  style={{ top: `${y}%` }}
                >
                  <span className="absolute -left-9 -top-2 text-[9px] text-slate-400 w-8 text-right">
                    10^{Math.round(5 - y / 25)}
                  </span>
                </div>
              ))}

              <svg
                viewBox="0 0 100 100"
                className="absolute inset-0 w-full h-full overflow-visible"
                preserveAspectRatio="none"
              >
                <polyline
                  points={data
                    .map((d, i) => {
                      const x = (i / Math.max(1, data.length - 1)) * 100;
                      const y = getLogY(d.playerDps || 1);
                      return `${x},${y}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#00f5d4"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
                <polyline
                  points={data
                    .map((d, i) => {
                      const x = (i / Math.max(1, data.length - 1)) * 100;
                      const y = getLogY(d.enemyHp || 1);
                      return `${x},${y}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#ff2a6d"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              <div className="absolute top-full left-0 right-0 flex justify-between mt-2 text-[9px] text-slate-400">
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => (
                  <span key={frac}>{Math.round(simTime * frac)}m</span>
                ))}
              </div>
            </div>
          </div>

          {/* Chart 2 & 3 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Difficulty Curve */}
            <div className="pixel-panel p-4 h-[210px] flex flex-col">
              <div className="flex justify-between items-center mb-3">
                <h2 className="font-pixel text-[10px] text-[#ffb703]">
                  DIFFICULTY CURVE
                </h2>
                <span className="text-[10px] text-slate-400">
                  MAX {maxDiff.toFixed(1)}x
                </span>
              </div>
              <div className="flex-1 relative border-l-2 border-b-2 border-[#334155] ml-9 mb-5">
                <svg
                  viewBox="0 0 100 100"
                  className="absolute inset-0 w-full h-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  <path
                    d={`M 0 100 L ${data
                      .map((d, i) => {
                        const x = (i / Math.max(1, data.length - 1)) * 100;
                        const y = 100 - (d.diffValue / maxDiff) * 100;
                        return `${x} ${y}`;
                      })
                      .join(' L ')} L 100 100 Z`}
                    fill="rgba(255, 183, 3, 0.15)"
                    stroke="none"
                  />
                  <polyline
                    points={data
                      .map((d, i) => {
                        const x = (i / Math.max(1, data.length - 1)) * 100;
                        const y = 100 - (d.diffValue / maxDiff) * 100;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#ffb703"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <div className="absolute left-0 top-0 bottom-0 -ml-9 flex flex-col justify-between text-[9px] text-slate-400 py-0.5">
                  <span>{maxDiff.toFixed(0)}x</span>
                  <span>1x</span>
                </div>
              </div>
            </div>

            {/* Time To Kill */}
            <div className="pixel-panel p-4 h-[210px] flex flex-col">
              <h2 className="font-pixel text-[10px] text-slate-200 mb-3">
                TIME TO KILL (SEC)
              </h2>
              <div className="flex-1 relative border-l-2 border-b-2 border-[#334155] ml-9 mb-5 flex items-end px-1 gap-[1px]">
                {data.map((d, i) => {
                  const height = Math.min(100, (d.ttk / 5) * 100);
                  const color =
                    d.ttk > 2 ? '#ff2a6d' : d.ttk > 0.5 ? '#ffb703' : '#00f5d4';
                  return (
                    <div
                      key={i}
                      className="flex-1 relative group"
                      style={{ height: `${height}%`, backgroundColor: color }}
                      title={`${d.time.toFixed(2)}m: ${d.ttk.toFixed(2)}s`}
                    />
                  );
                })}
                <div className="absolute left-0 top-0 bottom-0 -ml-9 flex flex-col justify-between text-[9px] text-slate-400 py-0.5">
                  <span>5s+</span>
                  <span>0s</span>
                </div>
              </div>
            </div>
          </div>

          {/* Chart 4 & 5 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Enemy Damage Trend */}
            <div className="pixel-panel p-4 h-[210px] flex flex-col">
              <div className="flex justify-between items-center mb-3">
                <h2 className="font-pixel text-[10px] text-[#ff2a6d]">
                  ENEMY DAMAGE SCALING
                </h2>
                <span className="text-[10px] text-slate-400">
                  MAX {Math.round(data[data.length - 1]?.enemyDmg ?? 0)}
                </span>
              </div>
              <div className="flex-1 relative border-l-2 border-b-2 border-[#334155] ml-9 mb-5">
                {(() => {
                  const maxDmg = Math.max(1, ...data.map((d) => d.enemyDmg));
                  return (
                    <>
                      <svg
                        viewBox="0 0 100 100"
                        className="absolute inset-0 w-full h-full overflow-visible"
                        preserveAspectRatio="none"
                      >
                        <polyline
                          points={data
                            .map((d, i) => {
                              const x = (i / Math.max(1, data.length - 1)) * 100;
                              const y = 100 - (d.enemyDmg / maxDmg) * 100;
                              return `${x},${y}`;
                            })
                            .join(' ')}
                          fill="none"
                          stroke="#ff2a6d"
                          strokeWidth="2"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                      <div className="absolute left-0 top-0 bottom-0 -ml-9 flex flex-col justify-between text-[9px] text-slate-400 py-0.5">
                        <span>{Math.round(maxDmg)}</span>
                        <span>0</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Spawn Rate / Sec */}
            <div className="pixel-panel p-4 h-[210px] flex flex-col">
              <div className="flex justify-between items-center mb-3">
                <h2 className="font-pixel text-[10px] text-[#00f5d4]">
                  SPAWN RATE / SEC
                </h2>
                <span className="text-[10px] text-slate-400">
                  PEAK {maxSpawn.toFixed(1)}/s
                </span>
              </div>
              <div className="flex-1 relative border-l-2 border-b-2 border-[#334155] ml-9 mb-5">
                <svg
                  viewBox="0 0 100 100"
                  className="absolute inset-0 w-full h-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  <polyline
                    points={data
                      .map((d, i) => {
                        const x = (i / Math.max(1, data.length - 1)) * 100;
                        const y = 100 - (d.spawnsPerSec / maxSpawn) * 100;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#00f5d4"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <div className="absolute left-0 top-0 bottom-0 -ml-9 flex flex-col justify-between text-[9px] text-slate-400 py-0.5">
                  <span>{maxSpawn.toFixed(0)}/s</span>
                  <span>0</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
