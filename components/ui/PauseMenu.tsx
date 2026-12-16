'use client';

import { useState, useEffect } from 'react';
import { Volume2, VolumeX, Music, Speaker, Monitor, Sparkles } from 'lucide-react';
import { StatsDisplay } from './StatsDisplay';
import { soundManager, AudioCategory } from '@/lib/game/SoundManager';
import type { QualityMode } from '@/lib/game/types';
import { cn } from '@/lib/utils';

interface PauseMenuProps {
  onResume: () => void;
  onQuit: () => void;
  crtEnabled: boolean;
  onToggleCrt: () => void;
  qualityMode?: QualityMode;
  onChangeQuality?: (mode: QualityMode) => void;
}

const QUALITY_MODES: Array<{ id: QualityMode; label: string }> = [
  { id: 'auto', label: 'AUTO' },
  { id: 'high', label: 'HIGH' },
  { id: 'lite', label: 'LITE' },
];

const MIXER_CHANNELS: Array<{
  cat: AudioCategory;
  label: string;
  icon: typeof Volume2;
}> = [
  { cat: 'master', label: 'MASTER', icon: Volume2 },
  { cat: 'music', label: 'MUSIC', icon: Music },
  { cat: 'sfx', label: 'SFX', icon: Speaker },
];

export default function PauseMenu({
  onResume,
  onQuit,
  crtEnabled,
  onToggleCrt,
  qualityMode = 'auto',
  onChangeQuality,
}: PauseMenuProps) {
  const [volumes, setVolumes] = useState<Record<AudioCategory, number>>(() => ({
    master: soundManager.getChannelState('master').volume,
    music: soundManager.getChannelState('music').volume,
    sfx: soundManager.getChannelState('sfx').volume,
    ui: soundManager.getChannelState('ui').volume,
  }));

  const [mutes, setMutes] = useState<Record<AudioCategory, boolean>>(() => ({
    master: soundManager.getChannelState('master').muted,
    music: soundManager.getChannelState('music').muted,
    sfx: soundManager.getChannelState('sfx').muted,
    ui: soundManager.getChannelState('ui').muted,
  }));

  useEffect(() => {
    soundManager.play('menu_open', 'ui');
  }, []);

  const handleVolumeChange = (cat: AudioCategory, val: number) => {
    const clamped = Math.max(0, Math.min(1, Number(val.toFixed(2))));
    setVolumes((prev) => ({ ...prev, [cat]: clamped }));
    soundManager.setVolume(cat, clamped);
  };

  const handleMuteToggle = (cat: AudioCategory) => {
    const isMuted = soundManager.toggleMute(cat);
    setMutes((prev) => ({ ...prev, [cat]: isMuted }));
    window.dispatchEvent(new Event('audio-channel-change'));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0e14]/90 p-3 sm:p-5 safe-pt safe-pb safe-px">
      <div className="pixel-panel w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden bg-[#0f141e]">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 shrink-0 border-b-2 border-[#334155] bg-[#121722] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-pixel text-sm sm:text-xl text-[#ffb703] pixel-text-shadow">
              PROCESS HALTED
            </h2>
            <p className="text-slate-400 text-[10px] sm:text-xs mt-1 uppercase tracking-widest">
              System Snapshot &amp; Audio Controls
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Graphics Quality Selector */}
            <div
              className="flex items-center gap-1 bg-[#0b0e14] border-2 border-[#334155] p-1"
              role="group"
              aria-label="Graphics Quality"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#ffb703] mx-1 shrink-0 hidden sm:block" />
              {QUALITY_MODES.map((mode) => {
                const isActive = qualityMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    id={`btn-quality-${mode.id}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onChangeQuality?.(mode.id)}
                    className={cn(
                      'px-2 py-1.5 min-h-[36px] text-[10px] font-bold uppercase cursor-pointer transition-colors',
                      isActive
                        ? 'bg-[#00f5d4] text-[#0b0e14]'
                        : 'text-slate-400 hover:text-white'
                    )}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            {/* CRT Toggle */}
            <button
              id="btn-toggle-crt"
              type="button"
              aria-label="Toggle CRT Scanlines"
              aria-pressed={crtEnabled}
              onClick={onToggleCrt}
              className={cn(
                'pixel-btn px-3 py-2 min-h-[44px] flex items-center gap-2 text-xs font-bold uppercase',
                crtEnabled
                  ? 'bg-[#0f141e] border-[#00f5d4] text-[#00f5d4]'
                  : 'bg-[#0b0e14] border-[#334155] text-slate-400'
              )}
            >
              <Monitor className="w-4 h-4 shrink-0" />
              <span>CRT</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 text-[10px] font-black',
                  crtEnabled
                    ? 'bg-[#00f5d4] text-[#0b0e14]'
                    : 'bg-[#1e293b] text-slate-400'
                )}
              >
                {crtEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5 custom-scrollbar">
          {/* Inline Audio Mixer */}
          <section className="pixel-panel-sm p-3.5 bg-[#0b0e14] border-[#334155]">
            <h3 className="font-pixel text-[10px] text-[#00f5d4] mb-3 uppercase">
              AUDIO MIXER
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {MIXER_CHANNELS.map(({ cat, label, icon: Icon }) => {
                const isMuted = mutes[cat];
                const vol = volumes[cat];
                return (
                  <div
                    key={cat}
                    className="bg-[#0f141e] border border-[#1e293b] p-2.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`slider-audio-${cat}`}
                        className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 uppercase"
                      >
                        <Icon className="w-3.5 h-3.5 text-[#00f5d4]" />
                        <span>{label}</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-[#ffb703] tabular-nums">
                          {isMuted ? 'MUTE' : `${Math.round(vol * 100)}%`}
                        </span>
                        <button
                          id={`btn-mute-${cat}`}
                          type="button"
                          aria-label={isMuted ? `Unmute ${label}` : `Mute ${label}`}
                          aria-pressed={isMuted}
                          onClick={() => handleMuteToggle(cat)}
                          className={cn(
                            'p-1 border text-xs cursor-pointer',
                            isMuted
                              ? 'bg-[#ff2a6d]/20 border-[#ff2a6d] text-[#ff2a6d]'
                              : 'bg-[#121722] border-[#334155] text-[#00f5d4]'
                          )}
                        >
                          {isMuted ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <input
                      id={`slider-audio-${cat}`}
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={vol}
                      aria-label={`${label} Volume`}
                      onChange={(e) =>
                        handleVolumeChange(cat, parseFloat(e.target.value))
                      }
                      className="pixel-slider w-full"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          <StatsDisplay />
        </div>

        {/* Footer Actions */}
        <div className="p-4 shrink-0 border-t-2 border-[#334155] bg-[#121722] flex flex-row gap-3">
          <button
            id="btn-abort"
            type="button"
            aria-label="Abort Run and Return to Menu"
            onClick={onQuit}
            className="pixel-btn px-5 py-3 bg-[#1a0c12] border-[#ff2a6d] text-[#ff2a6d] hover:bg-[#ff2a6d] hover:text-white font-pixel text-[10px] sm:text-xs uppercase"
          >
            ✕ ABORT
          </button>

          <button
            id="btn-resume"
            type="button"
            aria-label="Resume Game"
            onClick={onResume}
            className="pixel-btn flex-1 py-3 px-5 bg-[#00f5d4] border-[#00f5d4] text-[#0b0e14] hover:bg-[#47ffea] font-pixel text-xs sm:text-sm uppercase flex items-center justify-center gap-2"
          >
            <span>▶</span>
            <span>RESUME [ESC]</span>
          </button>
        </div>
      </div>
    </div>
  );
}
