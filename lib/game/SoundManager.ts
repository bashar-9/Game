// Pure Web Audio 8-Bit Chiptune Sound Manager (zero external audio files)

import { ChiptuneSynth, type SfxName } from './audio/ChiptuneSynth';
import { ChiptuneMusic } from './audio/ChiptuneMusic';

export type SoundName =
    | 'shoot'
    | 'crit'
    | 'hit'
    | 'explosion'
    | 'collect'
    | 'damage'
    | 'dash'
    | 'game_over'
    | 'background'
    | 'level_up'
    | 'upgrade_select'
    | 'upgrade_reroll'
    | 'evolution'
    | 'menu_open'
    | 'menu_bgm'
    | 'powerup'
    | 'boss_warning'
    | 'wave_start'
    | 'boost'
    | 'emp_nuke'
    | 'medkit'
    | 'time_freeze'
    | 'lightning'
    | 'missile'
    | 'crate_break'
    | 'terminal_tick'
    | 'terminal_capture'
    | 'combo_up';

export type AudioCategory = 'master' | 'music' | 'sfx' | 'ui';

export interface AudioChannel {
    volume: number;
    muted: boolean;
}

interface WindowWithWebkitAudio extends Window {
    webkitAudioContext?: typeof AudioContext;
}

function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

class SoundManager {
    private context: AudioContext | null = null;
    private compressor: DynamicsCompressorNode | null = null;
    private gainNodes: Record<AudioCategory, GainNode | null> = {
        master: null,
        music: null,
        sfx: null,
        ui: null,
    };

    private channels: Record<AudioCategory, AudioChannel> = {
        master: { volume: 1.0, muted: false },
        music: { volume: 0.6, muted: false },
        sfx: { volume: 0.8, muted: false },
        ui: { volume: 1.0, muted: false },
    };

    private synth: ChiptuneSynth | null = null;
    private music: ChiptuneMusic | null = null;

    private unlocked = false;
    private listenersAttached = false;
    private musicVolumeCustomized = false;
    private musicDuckMultiplier = 1.0;
    private bossIntensity = false;
    private desiredTrack: 'menu' | 'combat' | null = null;

    constructor() {
        if (typeof window !== 'undefined') {
            this.attachUnlockListeners();
        }
    }

    private attachUnlockListeners(): void {
        if (this.listenersAttached || typeof window === 'undefined') return;
        this.listenersAttached = true;
        window.addEventListener('pointerdown', this.handleUserUnlock, { passive: true });
        window.addEventListener('keydown', this.handleUserUnlock, { passive: true });
    }

    private detachUnlockListeners(): void {
        if (!this.listenersAttached || typeof window === 'undefined') return;
        this.listenersAttached = false;
        window.removeEventListener('pointerdown', this.handleUserUnlock);
        window.removeEventListener('keydown', this.handleUserUnlock);
    }

    private handleUserUnlock = (): void => {
        this.unlock();
    };

    private ensureAudioGraph(): AudioContext | null {
        if (this.context) return this.context;
        if (typeof window === 'undefined') return null;

        const win = window as WindowWithWebkitAudio;
        const AudioContextClass = window.AudioContext ?? win.webkitAudioContext;
        if (!AudioContextClass) return null;

        const ctx = new AudioContextClass();
        this.context = ctx;

        // DynamicsCompressorNode between master mix and destination prevents clipping at 120Hz+
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 12;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.12;
        compressor.connect(ctx.destination);
        this.compressor = compressor;

        const masterGain = ctx.createGain();
        masterGain.connect(compressor);
        this.gainNodes.master = masterGain;

        const musicGain = ctx.createGain();
        musicGain.connect(masterGain);
        this.gainNodes.music = musicGain;

        const sfxGain = ctx.createGain();
        sfxGain.connect(masterGain);
        this.gainNodes.sfx = sfxGain;

        const uiGain = ctx.createGain();
        uiGain.connect(masterGain);
        this.gainNodes.ui = uiGain;

        this.synth = new ChiptuneSynth(ctx, sfxGain, uiGain);
        this.music = new ChiptuneMusic(ctx, musicGain, this.synth);
        this.music.setBossIntensity(this.bossIntensity);

        this.updateVolumes(false);

        if (ctx.state === 'running') {
            this.unlocked = true;
            this.detachUnlockListeners();
        }

        return ctx;
    }

    public async preload(): Promise<void> {
        // Synthesis is zero-asset; ensure graph is ready if running in browser
        if (typeof window !== 'undefined') {
            this.ensureAudioGraph();
        }
    }

    public unlock(): void {
        const ctx = this.ensureAudioGraph();
        if (!ctx) return;

        this.unlocked = true;

        if (ctx.state === 'suspended') {
            void ctx
                .resume()
                .then(() => {
                    if (ctx.state === 'running') {
                        this.detachUnlockListeners();
                        this.music?.onContextResumed();
                    }
                })
                .catch(() => {
                    // Browser still blocking autoplay; listener stays attached for next gesture
                });
        } else if (ctx.state === 'running') {
            this.detachUnlockListeners();
        }
    }

    public play(
        name: SoundName,
        category: AudioCategory = 'sfx',
        volumeScale: number = 1.0,
        loop: boolean = false,
        pitchVariance: number = 0
    ): void {
        if (name === 'background') {
            this.playBGM(volumeScale);
            return;
        }
        if (name === 'menu_bgm' || (loop && category === 'music')) {
            this.playMenuBGM(volumeScale);
            return;
        }

        if (this.channels.master.muted || this.channels[category].muted) return;

        const ctx = this.ensureAudioGraph();
        if (!ctx || !this.synth) return;

        if (ctx.state === 'suspended' && !this.unlocked) {
            return;
        }
        if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
        }

        const targetCat: 'sfx' | 'ui' = category === 'ui' ? 'ui' : 'sfx';
        this.synth.play(name as SfxName, targetCat, volumeScale, pitchVariance);
    }

    public playCollectCombo(): void {
        if (this.channels.master.muted || this.channels.sfx.muted) return;
        const ctx = this.ensureAudioGraph();
        if (!ctx || !this.synth) return;
        if (ctx.state === 'suspended' && !this.unlocked) return;
        if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
        }
        this.synth.playCollectCombo(1.0);
    }

    public playExplosion(scale: number = 1.0): void {
        if (this.channels.master.muted || this.channels.sfx.muted) return;
        const ctx = this.ensureAudioGraph();
        if (!ctx || !this.synth) return;
        if (ctx.state === 'suspended' && !this.unlocked) return;
        if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
        }
        this.synth.playExplosion(scale, 1.0);
    }

    public playBGM(volume?: number): void {
        if (volume !== undefined && !this.musicVolumeCustomized) {
            this.channels.music.volume = clamp01(volume);
        }
        this.desiredTrack = 'combat';
        this.musicDuckMultiplier = 1.0;

        const ctx = this.ensureAudioGraph();
        if (!ctx || !this.music) return;

        this.updateVolumes(false);
        this.music.setBossIntensity(this.bossIntensity);
        this.music.play('combat');
    }

    public stopBGM(): void {
        if (this.desiredTrack === 'combat') {
            this.desiredTrack = null;
        }
        this.bossIntensity = false;
        this.musicDuckMultiplier = 1.0;
        if (this.music && this.music.getActiveTrack() === 'combat') {
            this.music.setBossIntensity(false);
            this.music.stop();
        }
        this.updateVolumes(true);
    }

    public playMenuBGM(volume?: number): void {
        // Failsafe: never override active combat BGM with menu BGM
        if (this.desiredTrack === 'combat' || this.music?.getActiveTrack() === 'combat') {
            return;
        }
        if (volume !== undefined && !this.musicVolumeCustomized) {
            this.channels.music.volume = clamp01(volume);
        }
        this.desiredTrack = 'menu';
        this.musicDuckMultiplier = 1.0;

        const ctx = this.ensureAudioGraph();
        if (!ctx || !this.music) return;

        this.updateVolumes(false);
        this.music.play('menu');
    }

    public stopMenuBGM(): void {
        if (this.desiredTrack === 'menu') {
            this.desiredTrack = null;
        }
        if (this.music && this.music.getActiveTrack() === 'menu') {
            this.music.stop();
        }
    }

    public setBossIntensity(active: boolean): void {
        this.bossIntensity = active;
        this.music?.setBossIntensity(active);
    }

    public setPausedDuck(paused: boolean): void {
        this.musicDuckMultiplier = paused ? 0.35 : 1.0;
        this.updateVolumes(true);
    }

    public setVolume(category: AudioCategory, volume: number): void {
        if (category === 'music') {
            this.musicVolumeCustomized = true;
        }
        this.channels[category].volume = clamp01(volume);
        this.updateVolumes(true);
    }

    public toggleMute(category: AudioCategory = 'master'): boolean {
        this.channels[category].muted = !this.channels[category].muted;
        this.updateVolumes(true);
        return this.channels[category].muted;
    }

    public getChannelState(category: AudioCategory): AudioChannel {
        return { ...this.channels[category] };
    }

    private updateVolumes(smooth: boolean): void {
        if (!this.context) return;
        const now = this.context.currentTime;

        const setGain = (node: GainNode | null, target: number) => {
            if (!node) return;
            if (smooth) {
                node.gain.setTargetAtTime(target, now, 0.04);
            } else {
                node.gain.cancelScheduledValues(now);
                node.gain.setValueAtTime(target, now);
            }
        };

        const masterTarget = this.channels.master.muted ? 0 : this.channels.master.volume;
        setGain(this.gainNodes.master, masterTarget);

        const musicBase = this.channels.music.muted ? 0 : this.channels.music.volume;
        setGain(this.gainNodes.music, musicBase * this.musicDuckMultiplier);

        const sfxTarget = this.channels.sfx.muted ? 0 : this.channels.sfx.volume;
        setGain(this.gainNodes.sfx, sfxTarget);

        const uiTarget = this.channels.ui.muted ? 0 : this.channels.ui.volume;
        setGain(this.gainNodes.ui, uiTarget);
    }
}

export const soundManager = new SoundManager();
