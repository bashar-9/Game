// Pure Web Audio API 8-Bit NES / GameBoy Chiptune Synthesizer

export type SfxName =
    | 'shoot'
    | 'crit'
    | 'hit'
    | 'explosion'
    | 'collect'
    | 'damage'
    | 'dash'
    | 'powerup'
    | 'level_up'
    | 'evolution'
    | 'boss_warning'
    | 'wave_start'
    | 'boost'
    | 'upgrade_select'
    | 'upgrade_reroll'
    | 'menu_open'
    | 'game_over';

const PENTATONIC_COMBO_FREQS = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.0,  // A5
    1046.5, // C6
    1174.66,// D6
    1318.51,// E6
    1567.98,// G6
    1760.0, // A6
    2093.0, // C7
] as const;

const MIN_COOLDOWN_MS: Partial<Record<SfxName, number>> = {
    shoot: 48,
    crit: 45,
    hit: 38,
    explosion: 45,
    collect: 32,
    damage: 90,
    dash: 100,
    boost: 250,
};

/**
 * Generates an authentic NES-style duty-cycle PeriodicWave via Fourier series.
 */
export function createPulseWave(ctx: AudioContext, duty: number): PeriodicWave {
    const harmonics = 32;
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    for (let n = 1; n <= harmonics; n++) {
        real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

export class ChiptuneSynth {
    private ctx: AudioContext;
    private sfxDest: AudioNode;
    private uiDest: AudioNode;
    private fallbackCompressor: DynamicsCompressorNode | null = null;

    public readonly pulse25Wave: PeriodicWave;
    public readonly pulse125Wave: PeriodicWave;
    public readonly whiteNoiseBuffer: AudioBuffer;
    public readonly metallicNoiseBuffer: AudioBuffer;

    private lastPlayedMs: Partial<Record<SfxName, number>> = {};
    private lastComboMs = 0;
    private comboStep = 0;

    constructor(ctx: AudioContext, sfxDestination?: AudioNode, uiDestination?: AudioNode) {
        this.ctx = ctx;

        if (sfxDestination && uiDestination) {
            this.sfxDest = sfxDestination;
            this.uiDest = uiDestination;
        } else {
            const compressor = ctx.createDynamicsCompressor();
            compressor.threshold.value = -14;
            compressor.knee.value = 12;
            compressor.ratio.value = 6;
            compressor.attack.value = 0.003;
            compressor.release.value = 0.12;
            compressor.connect(ctx.destination);
            this.fallbackCompressor = compressor;
            this.sfxDest = compressor;
            this.uiDest = compressor;
        }

        this.pulse25Wave = createPulseWave(ctx, 0.25);
        this.pulse125Wave = createPulseWave(ctx, 0.125);
        this.whiteNoiseBuffer = this.buildLfsrNoiseBuffer(1.0, false);
        this.metallicNoiseBuffer = this.buildLfsrNoiseBuffer(1.0, true);
    }

    /**
     * Pre-generates a 1-second 8-bit LFSR-style stepped white or metallic noise buffer.
     */
    private buildLfsrNoiseBuffer(durationSec: number, shortMode: boolean): AudioBuffer {
        const sampleRate = this.ctx.sampleRate;
        const length = Math.max(1, Math.floor(sampleRate * durationSec));
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);

        let reg = 0x7fff;
        const stepSamples = shortMode ? 3 : 2;
        const tapShift = shortMode ? 6 : 1;
        let heldValue = 1.0;

        for (let i = 0; i < length; i++) {
            if (i % stepSamples === 0) {
                const feedback = (reg ^ (reg >> tapShift)) & 1;
                reg = (reg >> 1) | (feedback << 14);
                heldValue = (reg & 1) === 1 ? 1.0 : -1.0;
            }
            data[i] = heldValue;
        }

        return buffer;
    }

    private canTrigger(name: SfxName): boolean {
        const minCooldown = MIN_COOLDOWN_MS[name];
        if (!minCooldown) return true;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const prev = this.lastPlayedMs[name] ?? 0;
        if (now - prev < minCooldown) {
            return false;
        }
        this.lastPlayedMs[name] = now;
        return true;
    }

    private getDest(category: 'sfx' | 'ui'): AudioNode {
        return category === 'ui' ? this.uiDest : this.sfxDest;
    }

    private scaleVolume(volumeScale: number): number {
        if (volumeScale <= 0) return 0;
        return Math.pow(Math.min(1.5, volumeScale), 0.55);
    }

    private pitchFactor(pitchVariance: number): number {
        if (pitchVariance <= 0) return 1;
        return Math.max(0.5, 1 + (Math.random() * 2 - 1) * pitchVariance);
    }

    private spawnTone(
        dest: AudioNode,
        type: OscillatorType | 'pulse25' | 'pulse125',
        startFreq: number,
        endFreq: number,
        startTime: number,
        duration: number,
        peakGain: number,
        curve: 'exp' | 'linear' = 'exp'
    ): void {
        if (peakGain <= 0.0001 || duration <= 0) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        if (type === 'pulse25') {
            osc.setPeriodicWave(this.pulse25Wave);
        } else if (type === 'pulse125') {
            osc.setPeriodicWave(this.pulse125Wave);
        } else {
            osc.type = type;
        }

        const f0 = Math.max(20, Math.min(20000, startFreq));
        const f1 = Math.max(20, Math.min(20000, endFreq));

        osc.frequency.setValueAtTime(f0, startTime);
        if (Math.abs(f1 - f0) > 0.5) {
            if (curve === 'exp') {
                osc.frequency.exponentialRampToValueAtTime(f1, startTime + duration);
            } else {
                osc.frequency.linearRampToValueAtTime(f1, startTime + duration);
            }
        }

        const attack = Math.min(0.004, duration * 0.15);
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        osc.connect(gain);
        gain.connect(dest);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };

        osc.start(startTime);
        osc.stop(startTime + duration + 0.005);
    }

    private spawnNoise(
        dest: AudioNode,
        startTime: number,
        duration: number,
        peakGain: number,
        playbackRate: number,
        filterType: BiquadFilterType,
        startCutoff: number,
        endCutoff: number,
        metallic: boolean = false
    ): void {
        if (peakGain <= 0.0001 || duration <= 0) return;

        const src = this.ctx.createBufferSource();
        src.buffer = metallic ? this.metallicNoiseBuffer : this.whiteNoiseBuffer;
        src.loop = true;
        src.playbackRate.setValueAtTime(Math.max(0.08, playbackRate), startTime);

        const filter = this.ctx.createBiquadFilter();
        filter.type = filterType;
        filter.Q.value = filterType === 'bandpass' ? 2.2 : 1.0;
        filter.frequency.setValueAtTime(Math.max(40, startCutoff), startTime);
        if (Math.abs(endCutoff - startCutoff) > 5) {
            filter.frequency.exponentialRampToValueAtTime(Math.max(40, endCutoff), startTime + duration);
        }

        const gain = this.ctx.createGain();
        const attack = Math.min(0.003, duration * 0.12);
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        src.onended = () => {
            src.disconnect();
            filter.disconnect();
            gain.disconnect();
        };

        src.start(startTime);
        src.stop(startTime + duration + 0.005);
    }

    public play(
        name: SfxName,
        category: 'sfx' | 'ui' = 'sfx',
        volumeScale: number = 1.0,
        pitchVariance: number = 0
    ): void {
        const gainMult = this.scaleVolume(volumeScale);
        if (gainMult <= 0) return;
        if (!this.canTrigger(name)) return;

        const dest = this.getDest(category);
        const t = this.ctx.currentTime;
        const p = this.pitchFactor(pitchVariance);

        switch (name) {
            case 'shoot': {
                this.spawnTone(dest, 'pulse25', 920 * p, 210 * p, t, 0.065, 0.28 * gainMult, 'exp');
                this.spawnNoise(dest, t, 0.024, 0.08 * gainMult, 1.35, 'highpass', 1800, 900);
                break;
            }
            case 'crit': {
                this.spawnTone(dest, 'pulse125', 1320 * p, 520 * p, t, 0.085, 0.34 * gainMult, 'exp');
                this.spawnTone(dest, 'triangle', 1760 * p, 880 * p, t + 0.012, 0.08, 0.25 * gainMult, 'exp');
                this.spawnNoise(dest, t, 0.04, 0.14 * gainMult, 1.5, 'bandpass', 2600, 1200);
                break;
            }
            case 'hit': {
                this.spawnTone(dest, 'triangle', 240 * p, 85 * p, t, 0.045, 0.26 * gainMult, 'exp');
                this.spawnNoise(dest, t, 0.035, 0.14 * gainMult, 1.1, 'bandpass', 1500, 600);
                break;
            }
            case 'explosion': {
                this.playExplosionInternal(1.0, dest, gainMult, p);
                break;
            }
            case 'collect': {
                this.spawnTone(dest, 'pulse25', 987.77 * p, 987.77 * p, t, 0.04, 0.22 * gainMult, 'linear');
                this.spawnTone(dest, 'pulse25', 1318.51 * p, 1318.51 * p, t + 0.036, 0.065, 0.24 * gainMult, 'linear');
                break;
            }
            case 'damage': {
                this.spawnTone(dest, 'sawtooth', 230 * p, 62 * p, t, 0.15, 0.36 * gainMult, 'exp');
                this.spawnNoise(dest, t, 0.12, 0.22 * gainMult, 0.45, 'lowpass', 1200, 220, true);
                break;
            }
            case 'dash': {
                this.spawnTone(dest, 'triangle', 760 * p, 170 * p, t, 0.12, 0.32 * gainMult, 'exp');
                this.spawnTone(dest, 'pulse125', 540 * p, 140 * p, t, 0.10, 0.18 * gainMult, 'exp');
                this.spawnNoise(dest, t, 0.13, 0.24 * gainMult, 0.9, 'bandpass', 2400, 420);
                break;
            }
            case 'powerup': {
                const notes = [523.25, 659.25, 783.99, 1046.5];
                notes.forEach((freq, idx) => {
                    this.spawnTone(dest, 'pulse25', freq * p, freq * p, t + idx * 0.045, 0.075, 0.28 * gainMult, 'linear');
                });
                this.spawnTone(dest, 'triangle', 523.25, 1046.5, t, 0.22, 0.20 * gainMult, 'exp');
                break;
            }
            case 'level_up': {
                const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
                notes.forEach((freq, idx) => {
                    const dur = idx === notes.length - 1 ? 0.19 : 0.07;
                    this.spawnTone(dest, 'pulse25', freq, freq, t + idx * 0.065, dur, 0.30 * gainMult, 'linear');
                });
                this.spawnTone(dest, 'triangle', 261.63, 523.25, t + 0.195, 0.24, 0.26 * gainMult, 'linear');
                break;
            }
            case 'evolution': {
                const arpeggio = [440, 523.25, 659.25, 880, 1046.5, 1318.51, 1760];
                arpeggio.forEach((freq, idx) => {
                    const isLast = idx === arpeggio.length - 1;
                    this.spawnTone(dest, 'pulse25', freq, freq, t + idx * 0.055, isLast ? 0.28 : 0.08, 0.30 * gainMult, 'linear');
                    this.spawnTone(dest, 'pulse125', freq * 0.5, freq * 0.5, t + idx * 0.055, isLast ? 0.26 : 0.07, 0.16 * gainMult, 'linear');
                });
                this.spawnTone(dest, 'triangle', 220, 440, t, 0.55, 0.28 * gainMult, 'exp');
                break;
            }
            case 'boss_warning': {
                for (let cycle = 0; cycle < 3; cycle++) {
                    const offset = cycle * 0.22;
                    this.spawnTone(dest, 'sawtooth', 165, 310, t + offset, 0.11, 0.32 * gainMult, 'linear');
                    this.spawnTone(dest, 'sawtooth', 310, 150, t + offset + 0.11, 0.10, 0.30 * gainMult, 'linear');
                    this.spawnTone(dest, 'pulse125', 82.5, 155, t + offset, 0.19, 0.18 * gainMult, 'linear');
                }
                break;
            }
            case 'wave_start': {
                const fanfare: readonly [number, number, number][] = [
                    [659.25, 0, 0.075],
                    [783.99, 0.08, 0.075],
                    [987.77, 0.16, 0.19],
                ];
                for (const [freq, delay, dur] of fanfare) {
                    this.spawnTone(dest, 'pulse25', freq, freq, t + delay, dur, 0.30 * gainMult, 'linear');
                    this.spawnTone(dest, 'triangle', freq * 0.5, freq * 0.5, t + delay, dur, 0.22 * gainMult, 'linear');
                }
                break;
            }
            case 'boost': {
                const zipNotes = [659.25, 830.61, 987.77, 1318.51];
                zipNotes.forEach((freq, idx) => {
                    this.spawnTone(dest, 'pulse125', freq * p, freq * 1.06 * p, t + idx * 0.028, 0.055, 0.25 * gainMult, 'linear');
                });
                this.spawnNoise(dest, t, 0.12, 0.14 * gainMult, 1.4, 'highpass', 1400, 3200);
                break;
            }
            case 'upgrade_select': {
                this.spawnTone(dest, 'pulse25', 783.99, 783.99, t, 0.055, 0.28 * gainMult, 'linear');
                this.spawnTone(dest, 'pulse25', 1046.5, 1046.5, t + 0.05, 0.10, 0.30 * gainMult, 'linear');
                break;
            }
            case 'upgrade_reroll': {
                const chirps = [440, 659.25, 523.25, 880];
                chirps.forEach((freq, idx) => {
                    this.spawnTone(dest, 'pulse125', freq, freq * 1.1, t + idx * 0.032, 0.04, 0.25 * gainMult, 'linear');
                });
                break;
            }
            case 'menu_open': {
                this.spawnTone(dest, 'triangle', 523.25, 523.25, t, 0.05, 0.25 * gainMult, 'linear');
                this.spawnTone(dest, 'pulse25', 783.99, 783.99, t + 0.04, 0.075, 0.22 * gainMult, 'linear');
                break;
            }
            case 'game_over': {
                const cadence = [659.25, 622.25, 587.33, 554.37, 493.88];
                cadence.forEach((freq, idx) => {
                    const isLast = idx === cadence.length - 1;
                    const start = t + idx * 0.125;
                    const dur = isLast ? 0.34 : 0.115;
                    const endF = isLast ? freq * 0.85 : freq;
                    this.spawnTone(dest, 'sawtooth', freq, endF, start, dur, 0.28 * gainMult, 'linear');
                    this.spawnTone(dest, 'triangle', freq * 0.5, endF * 0.5, start, dur, 0.26 * gainMult, 'linear');
                });
                break;
            }
        }
    }

    private playExplosionInternal(
        scale: number,
        dest: AudioNode,
        gainMult: number,
        pitchMult: number
    ): void {
        const clampedScale = Math.max(0.4, Math.min(2.2, scale));
        const duration = 0.15 + clampedScale * 0.11;
        const rate = Math.max(0.18, 0.68 / Math.sqrt(clampedScale));
        const t = this.ctx.currentTime;

        this.spawnNoise(
            dest,
            t,
            duration,
            Math.min(0.42, 0.28 * Math.sqrt(clampedScale)) * gainMult,
            rate,
            'lowpass',
            1500 * pitchMult,
            110,
            clampedScale > 1.25
        );
        this.spawnTone(
            dest,
            'triangle',
            Math.max(45, (145 / Math.sqrt(clampedScale)) * pitchMult),
            34,
            t,
            duration * 0.9,
            Math.min(0.38, 0.28 * Math.sqrt(clampedScale)) * gainMult,
            'exp'
        );
    }

    public playExplosion(scale: number = 1.0, volumeScale: number = 1.0): void {
        const gainMult = this.scaleVolume(volumeScale);
        if (gainMult <= 0) return;
        if (!this.canTrigger('explosion')) return;
        this.playExplosionInternal(scale, this.sfxDest, gainMult, this.pitchFactor(0.12));
    }

    /**
     * Ascending pentatonic 8-bit chime that escalates with rapid pickups and resets after 400ms idle.
     */
    public playCollectCombo(volumeScale: number = 1.0): void {
        const gainMult = this.scaleVolume(volumeScale);
        if (gainMult <= 0) return;

        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (!this.canTrigger('collect')) return;

        if (now - this.lastComboMs > 400) {
            this.comboStep = 0;
        } else {
            this.comboStep = Math.min(this.comboStep + 1, PENTATONIC_COMBO_FREQS.length - 1);
        }
        this.lastComboMs = now;

        const freq = PENTATONIC_COMBO_FREQS[this.comboStep];
        const t = this.ctx.currentTime;

        this.spawnTone(this.sfxDest, 'pulse25', freq, freq, t, 0.075, 0.22 * gainMult, 'linear');
        this.spawnTone(this.sfxDest, 'triangle', freq * 1.5, freq * 1.5, t + 0.025, 0.07, 0.14 * gainMult, 'linear');
    }

    public dispose(): void {
        if (this.fallbackCompressor) {
            this.fallbackCompressor.disconnect();
            this.fallbackCompressor = null;
        }
    }
}
