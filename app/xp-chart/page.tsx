'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function XPChartPage() {
  const [maxLevel, setMaxLevel] = useState(60);

  const data = useMemo(() => {
    const points = [];
    let cost = 20;
    let totalXp = 0;
    let totalGems = 0;

    for (let i = 1; i <= maxLevel; i++) {
      let avgXp = 1.0;
      if (i >= 8 && i <= 14) avgXp = 1.1;
      if (i >= 15) avgXp = 1.6;

      const gemsNeeded = Math.ceil(cost / avgXp);

      points.push({
        level: i,
        costXp: cost,
        totalXp,
        avgXp,
        gemsNeeded,
        totalGems,
      });

      totalXp += cost;
      totalGems += gemsNeeded;
      cost = Math.floor(cost * 1.15);
    }
    return points;
  }, [maxLevel]);

  const maxGemsNeeded = Math.max(...data.map((d) => d.gemsNeeded));
  const maxTotalGems = data[data.length - 1]?.totalGems || 1;

  const width = 800;
  const height = 400;
  const padding = 60;
  const graphWidth = width - padding * 2;
  const graphHeight = height - padding * 2;

  const getX = (level: number) => padding + ((level - 1) / Math.max(1, maxLevel - 1)) * graphWidth;
  const getYCost = (gems: number) => height - padding - (gems / Math.max(1, maxGemsNeeded)) * graphHeight;
  const getYTotal = (gems: number) => height - padding - (gems / Math.max(1, maxTotalGems)) * graphHeight;

  return (
    <main className="h-screen w-full overflow-y-auto custom-scrollbar bg-[#0b0e14] text-slate-100 p-4 md:p-8 font-mono relative z-50">
      <div className="max-w-5xl mx-auto">
        <Link
          id="link-xp-back-to-game"
          href="/"
          className="pixel-btn inline-flex items-center gap-2 px-4 py-2 bg-[#121722] border-[#00f5d4] text-[#00f5d4] text-xs font-bold uppercase tracking-wider mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Arcade
        </Link>

        <h1 className="font-pixel text-xl md:text-2xl text-[#00f5d4] pixel-title-shadow mb-6 tracking-wide">
          XP CURVE // GEM TELEMETRY
        </h1>

        <div className="pixel-panel p-4 md:p-6 mb-6">
          <div className="flex flex-wrap items-center gap-4 mb-5">
            <label htmlFor="input-xp-max-level" className="text-xs uppercase tracking-wider text-slate-300 font-bold">
              Max Level:
            </label>
            <input
              id="input-xp-max-level"
              type="range"
              min="10"
              max="100"
              value={maxLevel}
              onChange={(e) => setMaxLevel(Number(e.target.value))}
              className="pixel-slider w-48"
            />
            <span className="text-[#00f5d4] font-pixel text-sm">{maxLevel}</span>
          </div>

          <div className="relative w-full overflow-x-auto custom-scrollbar">
            <svg width={width} height={height} className="bg-[#0b0e14] border-2 border-[#334155]">
              {[0, 0.25, 0.5, 0.75, 1].map((p) => {
                const y = height - padding - p * graphHeight;
                return (
                  <g key={p}>
                    <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="#1e293b" strokeDasharray="4" />
                    <text x={padding - 10} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                      {(p * maxGemsNeeded).toFixed(0)}
                    </text>
                    <text x={width - padding + 10} y={y + 4} textAnchor="start" fontSize="10" fill="#64748b">
                      {(p * maxTotalGems).toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {maxLevel >= 8 && (
                <g>
                  <line x1={getX(8)} y1={padding} x2={getX(8)} y2={height - padding} stroke="#ffb703" strokeDasharray="4" strokeOpacity="0.45" />
                  <text x={getX(8)} y={padding - 8} textAnchor="middle" fill="#ffb703" fontSize="10">
                    Tier 2 Gems
                  </text>
                </g>
              )}
              {maxLevel >= 15 && (
                <g>
                  <line x1={getX(15)} y1={padding} x2={getX(15)} y2={height - padding} stroke="#ff2a6d" strokeDasharray="4" strokeOpacity="0.45" />
                  <text x={getX(15)} y={padding - 22} textAnchor="middle" fill="#ff2a6d" fontSize="10">
                    Tier 3 Gems
                  </text>
                </g>
              )}

              <path
                d={`M ${data.map((p) => `${getX(p.level)},${getYCost(p.gemsNeeded)}`).join(' L ')}`}
                fill="none"
                stroke="#00f5d4"
                strokeWidth="3"
              />

              <path
                d={`M ${getX(1)},${height - padding} ${data.map((p) => `L ${getX(p.level)},${getYCost(p.gemsNeeded)}`).join(' ')} L ${getX(maxLevel)},${height - padding} Z`}
                fill="rgba(0, 245, 212, 0.1)"
              />

              <path
                d={`M ${data.map((p) => `${getX(p.level)},${getYTotal(p.totalGems)}`).join(' L ')}`}
                fill="none"
                stroke="#ff2a6d"
                strokeWidth="2"
                strokeDasharray="5,5"
              />

              <g transform={`translate(${padding + 16}, ${padding})`}>
                <rect width="12" height="12" fill="#00f5d4" />
                <text x="20" y="10" fill="#00f5d4" fontSize="12" fontWeight="bold">
                  Gems per Level (Left)
                </text>
              </g>

              <g transform={`translate(${width - padding - 200}, ${padding})`}>
                <line x1="0" y1="6" x2="20" y2="6" stroke="#ff2a6d" strokeWidth="2" strokeDasharray="5,5" />
                <text x="28" y="10" fill="#ff2a6d" fontSize="12" fontWeight="bold">
                  Total Gems (Right)
                </text>
              </g>

              <text x={width / 2} y={height - 18} textAnchor="middle" fill="#94a3b8" fontSize="12">
                Level
              </text>
              <text x={15} y={height / 2} transform={`rotate(-90, 15, ${height / 2})`} textAnchor="middle" fill="#64748b" fontSize="11">
                Gems Required
              </text>
              <text x={width - 15} y={height / 2} transform={`rotate(-90, ${width - 15}, ${height / 2})`} textAnchor="middle" fill="#64748b" fontSize="11">
                Total Cumulative
              </text>
            </svg>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-8">
          <div className="pixel-panel p-5">
            <h2 className="font-pixel text-sm text-[#00f5d4] mb-4">MECHANICS</h2>
            <div className="space-y-4 text-xs text-slate-300">
              <div>
                <strong className="text-white block mb-1 uppercase tracking-wider">XP Growth Formula</strong>
                <code className="bg-[#0b0e14] border border-[#334155] px-2 py-1 text-[#00f5d4] inline-block">
                  floor(prev * 1.15)
                </code>
              </div>
              <div className="space-y-2">
                <strong className="text-white block uppercase tracking-wider">Gem Values (Counter-Scaling)</strong>
                <div className="grid grid-cols-2 gap-2">
                  <span className="text-slate-400">Levels 1-7:</span>
                  <span>1 XP (Avg: 1.0)</span>

                  <span className="text-[#ffb703]">Levels 8-14:</span>
                  <span>90% 1XP, 10% 2XP (Avg: 1.1)</span>

                  <span className="text-[#ff2a6d]">Levels 15+:</span>
                  <span>70% 1XP, 15% 2XP, 15% 4XP (Avg: 1.6)</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pixel-panel p-5 max-h-[400px] overflow-y-auto custom-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0f141e]">
                <tr className="text-slate-400 border-b-2 border-[#334155]">
                  <th className="pb-2">LVL</th>
                  <th className="pb-2">XP NEED</th>
                  <th className="pb-2">TOTAL XP</th>
                  <th className="pb-2">AVG/GEM</th>
                  <th className="pb-2 text-[#00f5d4]">GEMS</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.level} className="border-b border-[#1e293b] hover:bg-[#121722]">
                    <td className="py-2 text-white font-bold">{row.level}</td>
                    <td className="py-2 text-slate-300">{row.costXp.toLocaleString()}</td>
                    <td className="py-2 text-slate-400">{row.totalXp.toLocaleString()}</td>
                    <td className="py-2 text-[#ffb703]">{row.avgXp.toFixed(2)}</td>
                    <td className="py-2 text-[#00f5d4] font-bold">{row.gemsNeeded}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
