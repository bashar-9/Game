'use client';

import { useState, useEffect, useCallback, memo } from 'react';
import {
  Heart,
  Skull,
  Volume2,
  VolumeX,
  Pause,
  Maximize,
  Minimize,
  Activity,
  Zap,
} from 'lucide-react';
import { useGameStore } from '@/store/useGameStore';
import { formatTime, cn } from '@/lib/utils';
import { soundManager } from '@/lib/game/SoundManager';

interface HUDProps {
  onDash?: () => void;
  onPause?: () => void;
}

const HpAndDashPanel = memo(function HpAndDashPanel({ onDash }: { onDash?: () => void }) {
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const level = useGameStore((s) => s.level);
  const dashCooldownPct = useGameStore((s) => s.dashCooldownPct);
  const isMobileViewport = useGameStore((s) => s.isMobileViewport);

  const safeMaxHp = Math.max(1, maxHp);
  const hpRatio = Math.max(0, Math.min(1, hp / safeMaxHp));
  const hpPercent = hpRatio * 100;
  const isCritical = hpRatio < 0.25 && hp > 0;

  const dashPct = Math.max(0, Math.min(1, dashCooldownPct));
  const dashReady = dashPct >= 0.999;

  return (
    <div className="flex flex-col gap-1.5 w-36 sm:w-64 pointer-events-auto">
      {/* HP Bar */}
      <div
        className={cn(
          'pixel-panel-sm p-1.5 sm:p-2 bg-[#0f141e]/95',
          isCritical ? 'border-[#ff2a6d]' : 'border-[#334155]'
        )}
      >
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <div
            className={cn(
              'flex items-center gap-1 font-bold text-[11px] sm:text-sm tabular-nums',
              isCritical ? 'text-[#ff2a6d] animate-pixel-blink' : 'text-[#00f5d4]'
            )}
          >
            <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
            <span>
              {Math.ceil(hp)}/{Math.ceil(maxHp)}
            </span>
          </div>
          <span className="px-1.5 py-0.5 bg-[#ffb703] text-[#0b0e14] font-pixel text-[8px] sm:text-[9px] leading-none shrink-0">
            V.{level}
          </span>
        </div>

        <div
          className={cn(
            'relative h-2.5 sm:h-3.5 bg-[#0b0e14] border-2 overflow-hidden',
            isCritical ? 'border-[#ff2a6d]' : 'border-[#334155]'
          )}
        >
          <div
            className={cn(
              'h-full transition-[width] duration-100',
              isCritical ? 'bg-[#ff2a6d] animate-pixel-blink' : 'bg-[#00f5d4]'
            )}
            style={{ width: `${hpPercent}%` }}
          />
          <div className="absolute inset-0 pixel-segments pointer-events-none" />
        </div>
      </div>

      {/* Phase Dash Meter (Desktop Only) */}
      {!isMobileViewport && (
        <div className="pixel-panel-sm p-1.5 sm:p-2 bg-[#0f141e]/95 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold mb-1">
              <span className="text-slate-300 tracking-wider truncate">
                <span className="sm:hidden">DASH</span>
                <span className="hidden sm:inline">DASH [SPACE]</span>
              </span>
              <span className={dashReady ? 'text-[#00f5d4]' : 'text-[#ffb703]'}>
                {dashReady ? 'READY' : `${Math.round(dashPct * 100)}%`}
              </span>
            </div>
            <div className="relative h-2 bg-[#0b0e14] border border-[#334155] overflow-hidden">
              <div
                className={cn(
                  'h-full transition-[width] duration-75',
                  dashReady ? 'bg-[#00f5d4]' : 'bg-[#ffb703]'
                )}
                style={{ width: `${dashPct * 100}%` }}
              />
              <div className="absolute inset-0 pixel-segments pointer-events-none" />
            </div>
          </div>

          <button
            id="btn-dash"
            type="button"
            aria-label="Trigger Phase Dash"
            onClick={onDash}
            disabled={!dashReady}
            className={cn(
              'pixel-btn px-2 py-1.5 text-[10px] font-bold uppercase hidden sm:flex items-center gap-1 shrink-0',
              dashReady
                ? 'bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14]'
                : 'bg-[#121722] border-[#334155] text-slate-500'
            )}
          >
            <Zap className="w-3 h-3 fill-current" />
            <span>DASH</span>
          </button>
        </div>
      )}
    </div>
  );
});

const MobileDashButton = memo(function MobileDashButton({ onDash }: { onDash?: () => void }) {
  const dashCooldownPct = useGameStore((s) => s.dashCooldownPct);
  const isMobileViewport = useGameStore((s) => s.isMobileViewport);

  const dashPct = Math.max(0, Math.min(1, dashCooldownPct));
  const dashReady = dashPct >= 0.999;

  return (
    <button
      id="btn-dash-mobile"
      type="button"
      aria-label="Phase Dash"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (dashReady) {
          onDash?.();
        }
      }}
      onTouchStart={(e) => {
        e.stopPropagation();
      }}
      className={cn(
        'fixed right-4 bottom-12 safe-pb z-20 pointer-events-auto w-[68px] h-[68px] [@media(max-height:460px)]:w-[60px] [@media(max-height:460px)]:h-[60px] flex-col items-center justify-center border-2 select-none touch-none overflow-hidden transition-transform active:scale-95',
        isMobileViewport ? 'flex' : 'flex sm:hidden',
        dashReady
          ? 'bg-[#091c1a]/95 border-[#00f5d4] text-[#00f5d4] shadow-[0_0_0_2px_#05070e,4px_4px_0_0_#05070e]'
          : 'bg-[#0f141e]/90 border-[#334155] text-slate-400 shadow-[0_0_0_2px_#05070e,3px_3px_0_0_#05070e]'
      )}
      style={{
        clipPath:
          'polygon(14% 0%, 86% 0%, 100% 14%, 100% 86%, 86% 100%, 14% 100%, 0% 86%, 0% 14%)',
      }}
    >
      {/* Live fill gauge from bottom */}
      <div
        className={cn(
          'absolute inset-x-0 bottom-0 pointer-events-none transition-[height] duration-75',
          dashReady ? 'bg-[#00f5d4]/25' : 'bg-[#ffb703]/20'
        )}
        style={{ height: `${dashPct * 100}%` }}
      />

      <Zap
        className={cn(
          'relative z-10 w-5 h-5 mb-0.5',
          dashReady ? 'text-[#00f5d4] fill-current animate-pixel-blink' : 'text-[#ffb703]'
        )}
      />
      <span
        className={cn(
          'relative z-10 font-pixel text-[8px] leading-none tracking-tight',
          dashReady ? 'text-white' : 'text-[#ffb703]'
        )}
      >
        {dashReady ? 'READY' : `${Math.round(dashPct * 100)}%`}
      </span>
      <span className="relative z-10 font-mono text-[8px] font-bold text-slate-300 mt-0.5 leading-none">
        DASH
      </span>
    </button>
  );
});

const ComboStreakBadge = memo(function ComboStreakBadge() {
  const comboCount = useGameStore((s) => s.comboCount);
  const comboMultiplier = useGameStore((s) => s.comboMultiplier);
  const comboTimerPct = useGameStore((s) => s.comboTimerPct);

  if (comboCount < 3) return null;

  const isOverdrive = comboMultiplier >= 5;
  const isHot = comboMultiplier >= 3 && !isOverdrive;
  const timerWidth = Math.max(0, Math.min(100, comboTimerPct * 100));

  const accentBorder = isOverdrive
    ? 'border-[#ff2a6d]'
    : isHot
      ? 'border-[#ff5e3a]'
      : 'border-[#ffb703]';
  const accentText = isOverdrive
    ? 'text-[#ff2a6d]'
    : isHot
      ? 'text-[#ff5e3a]'
      : 'text-[#ffb703]';
  const accentBar = isOverdrive
    ? 'bg-[#ff2a6d]'
    : isHot
      ? 'bg-[#ff5e3a]'
      : 'bg-[#ffb703]';

  return (
    <div
      id="combo-streak-widget"
      className={cn(
        'pixel-panel-sm px-2.5 py-1 bg-[#0f141e]/95 flex flex-col gap-1 min-w-[140px] sm:min-w-[172px]',
        accentBorder
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'font-pixel text-[9px] sm:text-[10px] tracking-wider leading-none',
            accentText,
            isOverdrive && 'animate-pixel-blink'
          )}
        >
          x{comboMultiplier} {isOverdrive ? 'OVERDRIVE!' : 'COMBO'}
        </span>
        <span className="font-mono text-[10px] font-bold text-slate-200 tabular-nums leading-none">
          {comboCount} HIT
        </span>
      </div>
      <div className="relative h-1.5 bg-[#0b0e14] border border-[#334155] overflow-hidden">
        <div
          className={cn('h-full transition-[width] duration-75', accentBar)}
          style={{ width: `${timerWidth}%` }}
        />
        <div className="absolute inset-0 pixel-segments pointer-events-none" />
      </div>
    </div>
  );
});

const CenterWaveBossHud = memo(function CenterWaveBossHud() {
  const time = useGameStore((s) => s.time);
  const wave = useGameStore((s) => s.wave);
  const waveName = useGameStore((s) => s.waveName);
  const bossActive = useGameStore((s) => s.bossActive);
  const bossName = useGameStore((s) => s.bossName);
  const bossHp = useGameStore((s) => s.bossHp);
  const bossMaxHp = useGameStore((s) => s.bossMaxHp);

  const bossPct = Math.max(0, Math.min(100, (bossHp / Math.max(1, bossMaxHp)) * 100));

  return (
    <div className="flex flex-col items-center gap-1.5 pointer-events-none">
      <div className="pixel-panel-sm px-3 py-1 bg-[#0f141e]/95 text-center">
        <div className="font-pixel text-sm sm:text-xl md:text-2xl text-white pixel-text-shadow tabular-nums">
          {formatTime(time)}
        </div>
        <div className="text-[10px] sm:text-xs font-bold text-[#ffb703] tracking-wider uppercase mt-0.5">
          WAVE {wave} {'//'} {waveName}
        </div>
      </div>

      <ComboStreakBadge />

      {bossActive && (
        <div className="pixel-panel border-[#ff2a6d] bg-[#160b10]/95 px-3 py-1.5 w-56 sm:w-80 md:w-96">
          <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs font-bold mb-1">
            <span className="text-[#ff2a6d] font-pixel text-[9px] truncate">
              {bossName || 'KERNEL GUARDIAN'}
            </span>
            <span className="text-slate-200 tabular-nums shrink-0">
              {Math.ceil(bossHp)} / {Math.ceil(bossMaxHp)}
            </span>
          </div>
          <div className="relative h-3 bg-[#0b0e14] border-2 border-[#ff2a6d] overflow-hidden">
            <div
              className="h-full bg-[#ff2a6d] transition-[width] duration-100"
              style={{ width: `${bossPct}%` }}
            />
            <div className="absolute inset-0 pixel-segments pointer-events-none" />
          </div>
        </div>
      )}
    </div>
  );
});

const AlertBanner = memo(function AlertBanner() {
  const bannerText = useGameStore((s) => s.bannerText);
  const bannerType = useGameStore((s) => s.bannerType);

  if (!bannerText) return null;

  const toneMap = {
    boss: {
      border: 'border-[#ff2a6d]',
      bg: 'bg-[#1a0910]/95',
      tagBg: 'bg-[#ff2a6d] text-[#0b0e14]',
      text: 'text-[#ff2a6d]',
      tag: 'BOSS ALERT',
    },
    elite: {
      border: 'border-[#ffb703]',
      bg: 'bg-[#1a1407]/95',
      tagBg: 'bg-[#ffb703] text-[#0b0e14]',
      text: 'text-[#ffb703]',
      tag: 'ELITE SIGNAL',
    },
    wave: {
      border: 'border-[#00f5d4]',
      bg: 'bg-[#091817]/95',
      tagBg: 'bg-[#00f5d4] text-[#0b0e14]',
      text: 'text-[#00f5d4]',
      tag: 'WAVE SHIFT',
    },
    info: {
      border: 'border-[#64748b]',
      bg: 'bg-[#0f141e]/95',
      tagBg: 'bg-slate-200 text-[#0b0e14]',
      text: 'text-slate-100',
      tag: 'SYSTEM',
    },
  }[bannerType || 'info'];

  return (
    <div className="fixed left-1/2 -translate-x-1/2 top-36 sm:top-40 z-20 pointer-events-none animate-pixel-in max-w-[90vw]">
      <div
        className={cn(
          'pixel-panel px-3 py-2 flex items-center gap-2.5',
          toneMap.border,
          toneMap.bg
        )}
      >
        <span className={cn('px-1.5 py-0.5 text-[9px] font-pixel shrink-0', toneMap.tagBg)}>
          {toneMap.tag}
        </span>
        <span className={cn('font-bold text-xs sm:text-sm uppercase tracking-wider', toneMap.text)}>
          {bannerText}
        </span>
      </div>
    </div>
  );
});

const PerfTelemetryOverlay = memo(function PerfTelemetryOverlay() {
  const perfStats = useGameStore((s) => s.perfStats);

  return (
    <div
      id="perf-hud-panel"
      className="pixel-panel-sm bg-[#0b0e14]/95 border-[#00f5d4] px-3 py-2 text-[11px] font-mono text-slate-200 w-40 sm:w-44 pointer-events-auto"
    >
      <div className="text-[9px] font-pixel text-[#00f5d4] mb-1.5 border-b border-[#1e293b] pb-1">
        PERF TELEMETRY
      </div>
      <div className="grid grid-cols-2 gap-y-0.5 tabular-nums">
        <span className="text-slate-400">FPS</span>
        <span className="text-right font-bold text-[#00f5d4]">
          {Math.round(perfStats.fps)}
        </span>
        <span className="text-slate-400">FRAME</span>
        <span className="text-right">{perfStats.frameMs.toFixed(1)} ms</span>
        <span className="text-slate-400">SIM</span>
        <span className="text-right">{perfStats.simMs.toFixed(2)} ms</span>
        <span className="text-slate-400">ENTITIES</span>
        <span className="text-right text-[#ffb703]">{perfStats.entities}</span>
        <span className="text-slate-400">PARTICLES</span>
        <span className="text-right">{perfStats.particles}</span>
      </div>
    </div>
  );
});

interface TopRightHudProps {
  onPause?: () => void;
  showPerf: boolean;
  onTogglePerf: () => void;
}

const TopRightHud = memo(function TopRightHud({
  onPause,
  showPerf,
  onTogglePerf,
}: TopRightHudProps) {
  const killCount = useGameStore((s) => s.killCount);

  const [muted, setMuted] = useState(() => soundManager.getChannelState('master').muted);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const handleAudioSync = () => {
      setMuted(soundManager.getChannelState('master').muted);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('audio-channel-change', handleAudioSync);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('audio-channel-change', handleAudioSync);
    };
  }, []);

  const handleToggleMute = () => {
    const isMuted = soundManager.toggleMute('master');
    setMuted(isMuted);
    window.dispatchEvent(new Event('audio-channel-change'));
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection in headless/restricted contexts
    }
  };

  const handlePause = () => {
    if (onPause) {
      onPause();
    } else {
      useGameStore.getState().setPaused(true);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2 pointer-events-auto">
      <div className="flex items-center gap-1 sm:gap-2">
        <div className="pixel-panel-sm px-2 sm:px-2.5 py-2 sm:py-1.5 bg-[#0f141e]/95 flex items-center gap-1 text-[#ff2a6d] font-bold text-xs sm:text-sm tabular-nums">
          <Skull className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>{killCount.toLocaleString()}</span>
        </div>

        <button
          id="btn-mute"
          type="button"
          aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          aria-pressed={muted}
          onClick={handleToggleMute}
          className="pixel-btn w-11 h-11 sm:w-auto sm:h-auto sm:p-2 flex items-center justify-center bg-[#0f141e] border-[#334155] hover:border-[#00f5d4]"
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#64748b]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#00f5d4]" />
          )}
        </button>

        <button
          id="btn-perf-hud"
          type="button"
          aria-label="Toggle Performance HUD"
          aria-pressed={showPerf}
          onClick={onTogglePerf}
          className={cn(
            'pixel-btn w-11 h-11 sm:w-auto sm:h-auto sm:p-2 flex items-center justify-center bg-[#0f141e]',
            showPerf
              ? 'border-[#00f5d4] text-[#00f5d4]'
              : 'border-[#334155] text-slate-300 hover:border-[#00f5d4]'
          )}
          title="Performance HUD (F3)"
        >
          <Activity className="w-4 h-4" />
        </button>

        <button
          id="btn-fullscreen"
          type="button"
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          onClick={handleToggleFullscreen}
          className="hidden sm:flex pixel-btn p-2 bg-[#0f141e] border-[#334155] text-slate-200 hover:border-[#00f5d4]"
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
        >
          {isFullscreen ? (
            <Minimize className="w-4 h-4" />
          ) : (
            <Maximize className="w-4 h-4" />
          )}
        </button>

        <button
          id="btn-pause"
          type="button"
          aria-label="Pause Game"
          onClick={handlePause}
          className="pixel-btn w-11 h-11 sm:w-auto sm:h-auto sm:p-2 flex items-center justify-center bg-[#0f141e] border-[#ffb703] text-[#ffb703] hover:bg-[#1a2234]"
          title="Pause (ESC)"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});

const BottomXpBar = memo(function BottomXpBar() {
  const xp = useGameStore((s) => s.xp);
  const xpToNext = useGameStore((s) => s.xpToNext);
  const level = useGameStore((s) => s.level);
  const activeTerminalProgress = useGameStore((s) => s.activeTerminalProgress);

  const xpPercent = Math.max(0, Math.min(100, (xp / Math.max(1, xpToNext)) * 100));
  const terminalPct = Math.round(Math.max(0, Math.min(1, activeTerminalProgress)) * 100);

  return (
    <div className="fixed bottom-0 left-0 w-full z-10 pointer-events-none safe-pb">
      {activeTerminalProgress > 0 && (
        <div className="px-2 sm:px-4 pb-1.5 flex justify-center">
          <div className="pixel-panel-sm bg-[#091817]/95 border-[#00f5d4] px-2.5 py-1 w-56 sm:w-80">
            <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px] font-bold mb-1">
              <span className="font-pixel text-[8px] sm:text-[9px] text-[#00f5d4] tracking-wider">
                OVERCHARGING TERMINAL
              </span>
              <span className="font-mono text-white tabular-nums">{terminalPct}%</span>
            </div>
            <div className="relative h-2 bg-[#0b0e14] border border-[#00f5d4]/60 overflow-hidden">
              <div
                className="h-full bg-[#00f5d4] transition-[width] duration-75"
                style={{ width: `${terminalPct}%` }}
              />
              <div className="absolute inset-0 pixel-segments pointer-events-none" />
            </div>
          </div>
        </div>
      )}

      <div className="px-2 sm:px-4 pb-1.5 safe-px flex items-center justify-between text-[10px] sm:text-xs font-mono">
        <div className="pixel-panel-sm px-2 py-1 bg-[#0f141e]/95 border-[#ffb703] flex items-center gap-2">
          <span className="font-pixel text-[10px] text-[#ffb703]">VER.{level}</span>
          <span className="text-slate-300 tabular-nums">
            XP {Math.floor(xp)}/{xpToNext}
          </span>
        </div>
      </div>

      <div className="relative w-full h-3 sm:h-3.5 bg-[#0b0e14] border-t-2 border-[#334155]">
        <div
          className="h-full bg-[#ffb703] transition-[width] duration-100"
          style={{ width: `${xpPercent}%` }}
        />
        <div className="absolute inset-0 pixel-segments pointer-events-none" />
      </div>
    </div>
  );
});

export default function HUD({ onDash, onPause }: HUDProps) {
  const [showPerf, setShowPerf] = useState(false);

  const handleTogglePerf = useCallback(() => {
    setShowPerf((v) => !v);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F3' && !e.repeat) {
        e.preventDefault();
        setShowPerf((v) => !v);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-10">
      <div className="w-full p-2 sm:p-4 safe-pt safe-px flex items-start justify-between gap-2">
        <div className="flex flex-col items-start gap-2">
          <HpAndDashPanel onDash={onDash} />
          {showPerf && <PerfTelemetryOverlay />}
        </div>

        <div className="hidden sm:block absolute left-1/2 -translate-x-1/2 top-2 sm:top-4 safe-pt">
          <CenterWaveBossHud />
        </div>

        <TopRightHud
          onPause={onPause}
          showPerf={showPerf}
          onTogglePerf={handleTogglePerf}
        />
      </div>

      {/* Mobile top-center stack */}
      <div className="sm:hidden w-full flex justify-start pl-2 pr-[104px] mt-1 safe-px">
        <div className="max-w-[260px]">
          <CenterWaveBossHud />
        </div>
      </div>

      <MobileDashButton onDash={onDash} />
      <AlertBanner />
      <BottomXpBar />
    </div>
  );
}
