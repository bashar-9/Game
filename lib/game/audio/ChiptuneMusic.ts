// 4-Channel Lookahead 8-Bit Chiptune Step-Sequencer (25ms interval, 120ms lookahead)

import { ChiptuneSynth } from './ChiptuneSynth';

export type MusicTrack = 'menu' | 'combat';

// Percussion codes: 0=rest, 1=kick, 2=hat, 3=snare, 4=kick+hat, 5=snare+hat
type DrumCode = 0 | 1 | 2 | 3 | 4 | 5;

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const PHRASE_STEPS = 64;

const MENU_BPM = 118;
const COMBAT_BPM = 140;

// --- MENU THEME (118 BPM, A minor moody retro arcade, 64 steps = 4 bars) ---
const MENU_LEAD: readonly number[] = [
    // Bar 1: Am
    76, -1, 0, 72, 69, -1, 0, 71, 72, -1, 76, -1, 74, 0, 72, 0,
    // Bar 2: Fmaj7
    69, -1, -1, 0, 72, -1, 0, 69, 67, -1, 64, -1, 65, 0, 64, 0,
    // Bar 3: Dm
    62, -1, 0, 65, 69, -1, 0, 67, 65, -1, 69, -1, 72, 0, 69, 0,
    // Bar 4: E7
    71, -1, -1, 0, 68, -1, 64, 0, 71, 0, 72, 0, 74, 0, 76, 0,
];

const MENU_ARP: readonly number[] = [
    // Bar 1: Am
    57, 60, 64, 69, 64, 60, 57, 64, 57, 60, 64, 69, 64, 60, 64, 69,
    // Bar 2: Fmaj7
    53, 57, 60, 64, 60, 57, 53, 60, 53, 57, 60, 65, 64, 60, 57, 60,
    // Bar 3: Dm
    50, 53, 57, 62, 57, 53, 50, 57, 50, 53, 57, 62, 60, 57, 53, 57,
    // Bar 4: E7
    52, 56, 59, 64, 59, 56, 52, 59, 52, 56, 59, 62, 59, 56, 59, 64,
];

const MENU_BASS: readonly number[] = [
    // Bar 1: Am
    45, 0, 57, 0, 45, 0, 57, 0, 45, 0, 57, 45, 0, 52, 57, 0,
    // Bar 2: F
    41, 0, 53, 0, 41, 0, 53, 0, 41, 0, 53, 41, 0, 48, 53, 0,
    // Bar 3: Dm
    38, 0, 50, 0, 38, 0, 50, 0, 38, 0, 50, 38, 0, 45, 50, 0,
    // Bar 4: E
    40, 0, 52, 0, 40, 0, 52, 0, 40, 0, 52, 40, 44, 47, 52, 0,
];

const MENU_DRUMS: readonly DrumCode[] = [
    1, 0, 2, 0, 5, 0, 2, 0, 1, 0, 4, 2, 5, 0, 2, 2,
    1, 0, 2, 0, 5, 0, 2, 0, 1, 0, 4, 2, 5, 0, 2, 2,
    1, 0, 2, 0, 5, 0, 2, 0, 1, 0, 4, 2, 5, 0, 2, 2,
    1, 0, 2, 0, 5, 0, 2, 0, 1, 0, 4, 2, 5, 3, 2, 3,
];

// --- COMBAT THEME (140 BPM, E minor driving 8-bit action, 64 steps = 4 bars) ---
const COMBAT_LEAD: readonly number[] = [
    // Bar 1: Em
    64, 0, 71, 0, 67, 69, 71, -1, 76, 0, 74, 0, 71, 0, 67, 0,
    // Bar 2: C
    60, 0, 67, 0, 64, 67, 72, -1, 71, 0, 69, 0, 67, 0, 64, 0,
    // Bar 3: D
    62, 0, 69, 0, 66, 69, 74, -1, 72, 0, 71, 0, 69, 0, 66, 0,
    // Bar 4: B7 turnaround
    63, 0, 66, 0, 71, 0, 75, -1, 78, 0, 75, 0, 71, 72, 74, 75,
];

const COMBAT_ARP_NORMAL: readonly number[] = [
    // Bar 1: Em
    64, 0, 67, 0, 71, 0, 67, 0, 64, 0, 71, 0, 76, 0, 71, 0,
    // Bar 2: C
    60, 0, 64, 0, 67, 0, 64, 0, 60, 0, 67, 0, 72, 0, 67, 0,
    // Bar 3: D
    62, 0, 66, 0, 69, 0, 66, 0, 62, 0, 69, 0, 74, 0, 69, 0,
    // Bar 4: B7
    59, 0, 63, 0, 66, 0, 69, 0, 66, 0, 63, 0, 66, 0, 71, 0,
];

const COMBAT_ARP_BOSS: readonly number[] = [
    // Bar 1: Em 16th-note pulse arps
    64, 67, 71, 76, 71, 67, 64, 71, 64, 67, 71, 76, 79, 76, 71, 67,
    // Bar 2: C 16th-note pulse arps
    60, 64, 67, 72, 67, 64, 60, 67, 60, 64, 67, 72, 76, 72, 67, 64,
    // Bar 3: D 16th-note pulse arps
    62, 66, 69, 74, 69, 66, 62, 69, 62, 66, 69, 74, 78, 74, 69, 66,
    // Bar 4: B7 16th-note pulse arps
    59, 63, 66, 71, 75, 71, 66, 63, 59, 63, 66, 71, 75, 78, 75, 71,
];

const COMBAT_BASS: readonly number[] = [
    // Bar 1: Em
    40, 40, 52, 40, 40, 52, 40, 52, 40, 40, 52, 40, 43, 47, 52, 40,
    // Bar 2: C
    36, 36, 48, 36, 36, 48, 36, 48, 36, 36, 48, 36, 40, 43, 48, 36,
    // Bar 3: D
    38, 38, 50, 38, 38, 50, 38, 50, 38, 38, 50, 38, 42, 45, 50, 38,
    // Bar 4: B7
    35, 35, 47, 35, 35, 47, 35, 47, 35, 35, 47, 39, 42, 45, 47, 35,
];

const COMBAT_DRUMS_NORMAL: readonly DrumCode[] = [
    4, 2, 2, 2, 5, 2, 2, 1, 4, 2, 4, 2, 5, 2, 2, 2,
    4, 2, 2, 2, 5, 2, 2, 1, 4, 2, 4, 2, 5, 2, 2, 2,
    4, 2, 2, 2, 5, 2, 2, 1, 4, 2, 4, 2, 5, 2, 2, 2,
    4, 2, 2, 2, 5, 2, 2, 1, 4, 2, 5, 2, 5, 3, 5, 3,
];

const COMBAT_DRUMS_BOSS: readonly DrumCode[] = [
    4, 2, 4, 2, 5, 3, 2, 4, 4, 2, 4, 3, 5, 3, 2, 3,
    4, 2, 4, 2, 5, 3, 2, 4, 4, 2, 4, 3, 5, 3, 2, 3,
    4, 2, 4, 2, 5, 3, 2, 4, 4, 2, 4, 3, 5, 3, 2, 3,
    4, 2, 4, 2, 5, 3, 4, 3, 5, 3, 5, 3, 5, 3, 5, 3,
];

function midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

export class ChiptuneMusic {
    private ctx: AudioContext;
    private musicDest: AudioNode;
    private synth: ChiptuneSynth;

    private activeTrack: MusicTrack | null = null;
    private bossIntensity = false;
    private intervalId: ReturnType<typeof setInterval> | null = null;
    private currentStep = 0;
    private nextNoteTime = 0;

    private trackMixGain: GainNode | null = null;
    private arpFilter: BiquadFilterNode | null = null;

    constructor(ctx: AudioContext, musicDestination: AudioNode, synth: ChiptuneSynth) {
        this.ctx = ctx;
        this.musicDest = musicDestination;
        this.synth = synth;
    }

    public getActiveTrack(): MusicTrack | null {
        return this.activeTrack;
    }

    public setBossIntensity(active: boolean): void {
        this.bossIntensity = active;
    }

    public play(track: MusicTrack): void {
        if (this.activeTrack === track && this.intervalId !== null) {
            return;
        }

        this.stop();

        const mixGain = this.ctx.createGain();
        mixGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
        mixGain.connect(this.musicDest);

        const arpFilter = this.ctx.createBiquadFilter();
        arpFilter.type = 'lowpass';
        arpFilter.frequency.setValueAtTime(2800, this.ctx.currentTime);
        arpFilter.connect(mixGain);

        this.trackMixGain = mixGain;
        this.arpFilter = arpFilter;
        this.activeTrack = track;
        this.currentStep = 0;
        this.nextNoteTime = this.ctx.currentTime + 0.04;

        this.intervalId = setInterval(this.schedulerTick, LOOKAHEAD_MS);

        if (this.ctx.state === 'running') {
            this.schedulerTick();
        }
    }

    public stop(): void {
        if (this.intervalId !== null) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.activeTrack = null;

        const oldGain = this.trackMixGain;
        const oldFilter = this.arpFilter;
        this.trackMixGain = null;
        this.arpFilter = null;

        if (oldGain) {
            const now = this.ctx.currentTime;
            try {
                oldGain.gain.cancelScheduledValues(now);
                oldGain.gain.setValueAtTime(oldGain.gain.value, now);
                oldGain.gain.linearRampToValueAtTime(0.0001, now + 0.025);
            } catch {
                // Ignore if context is closing
            }
            setTimeout(() => {
                try {
                    oldFilter?.disconnect();
                    oldGain.disconnect();
                } catch {
                    // Ignore already disconnected
                }
            }, 40);
        }
    }

    public onContextResumed(): void {
        if (!this.activeTrack) return;
        this.nextNoteTime = this.ctx.currentTime + 0.02;
        this.schedulerTick();
    }

    private schedulerTick = (): void => {
        if (!this.activeTrack || !this.trackMixGain) return;

        if (this.ctx.state !== 'running') {
            this.nextNoteTime = this.ctx.currentTime + 0.03;
            return;
        }

        const now = this.ctx.currentTime;
        // Guard against long background tab sleep causing massive step catch-up
        if (this.nextNoteTime < now - 0.25) {
            this.nextNoteTime = now + 0.03;
        }

        const bpm = this.activeTrack === 'menu' ? MENU_BPM : COMBAT_BPM;
        const stepDur = 60 / (bpm * 4);

        while (this.nextNoteTime < now + SCHEDULE_AHEAD_SEC) {
            this.scheduleStep(this.activeTrack, this.currentStep, this.nextNoteTime, stepDur);
            this.nextNoteTime += stepDur;
            this.currentStep = (this.currentStep + 1) % PHRASE_STEPS;
        }
    };

    private scheduleStep(track: MusicTrack, step: number, time: number, stepDur: number): void {
        const mixGain = this.trackMixGain;
        const arpDest = this.arpFilter ?? mixGain;
        if (!mixGain || !arpDest) return;

        const isMenu = track === 'menu';
        const isBoss = !isMenu && this.bossIntensity;

        const leadSeq = isMenu ? MENU_LEAD : COMBAT_LEAD;
        const arpSeq = isMenu ? MENU_ARP : isBoss ? COMBAT_ARP_BOSS : COMBAT_ARP_NORMAL;
        const bassSeq = isMenu ? MENU_BASS : COMBAT_BASS;
        const drumSeq = isMenu ? MENU_DRUMS : isBoss ? COMBAT_DRUMS_BOSS : COMBAT_DRUMS_NORMAL;

        // 1. Square Lead (25% NES duty pulse wave)
        const leadNote = leadSeq[step];
        if (leadNote > 0) {
            let sustainSteps = 1;
            while (
                step + sustainSteps < PHRASE_STEPS &&
                leadSeq[step + sustainSteps] === -1
            ) {
                sustainSteps++;
            }
            const octaveBump = isBoss && step >= 48 ? 12 : 0;
            const dur = sustainSteps * stepDur * 0.88;
            const gain = isMenu ? 0.14 : isBoss ? 0.17 : 0.15;
            this.triggerPulseNote(mixGain, midiToFreq(leadNote + octaveBump), time, dur, gain, true);
        }

        // 2. Square Counter-Arp (12.5% NES duty pulse wave)
        const arpNote = arpSeq[step];
        if (arpNote > 0) {
            const dur = stepDur * (isBoss ? 0.72 : isMenu ? 0.82 : 0.9);
            const gain = isMenu ? 0.08 : isBoss ? 0.115 : 0.09;
            this.triggerPulseNote(arpDest, midiToFreq(arpNote), time, dur, gain, false);
        }

        // 3. Triangle Bassline
        const bassNote = bassSeq[step];
        if (bassNote > 0) {
            const dur = stepDur * (isMenu ? 1.35 : 0.82);
            const gain = isMenu ? 0.22 : isBoss ? 0.27 : 0.24;
            this.triggerTriangleNote(mixGain, midiToFreq(bassNote), time, dur, gain);
        }

        // 4. Noise Hi-Hat / Snare + Kick Percussion
        const drum = drumSeq[step];
        if (drum !== 0) {
            if (drum === 1 || drum === 4) {
                this.triggerKick(mixGain, time, isMenu ? 0.18 : 0.24);
            }
            if (drum === 2 || drum === 4 || drum === 5) {
                this.triggerHiHat(mixGain, time, isBoss ? 0.075 : 0.055);
            }
            if (drum === 3 || drum === 5) {
                this.triggerSnare(mixGain, time, isBoss ? 0.15 : 0.12);
            }
        }
    }

    private triggerPulseNote(
        dest: AudioNode,
        freq: number,
        startTime: number,
        duration: number,
        peakGain: number,
        isLead: boolean
    ): void {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.setPeriodicWave(isLead ? this.synth.pulse25Wave : this.synth.pulse125Wave);
        osc.frequency.setValueAtTime(freq, startTime);

        const attack = 0.005;
        const decayEnd = startTime + Math.max(0.02, duration);
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
        gain.gain.exponentialRampToValueAtTime(peakGain * 0.65, startTime + duration * 0.45);
        gain.gain.exponentialRampToValueAtTime(0.0001, decayEnd);

        osc.connect(gain);
        gain.connect(dest);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };

        osc.start(startTime);
        osc.stop(decayEnd + 0.006);
    }

    private triggerTriangleNote(
        dest: AudioNode,
        freq: number,
        startTime: number,
        duration: number,
        peakGain: number
    ): void {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);

        const end = startTime + Math.max(0.025, duration);
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.connect(gain);
        gain.connect(dest);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };

        osc.start(startTime);
        osc.stop(end + 0.006);
    }

    private triggerKick(dest: AudioNode, startTime: number, peakGain: number): void {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(145, startTime);
        osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.075);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.085);

        osc.connect(gain);
        gain.connect(dest);

        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };

        osc.start(startTime);
        osc.stop(startTime + 0.09);
    }

    private triggerSnare(dest: AudioNode, startTime: number, peakGain: number): void {
        const src = this.ctx.createBufferSource();
        src.buffer = this.synth.whiteNoiseBuffer;
        src.loop = true;
        src.playbackRate.setValueAtTime(0.85, startTime);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1750, startTime);
        filter.Q.value = 1.1;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.095);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        src.onended = () => {
            src.disconnect();
            filter.disconnect();
            gain.disconnect();
        };

        src.start(startTime);
        src.stop(startTime + 0.1);
    }

    private triggerHiHat(dest: AudioNode, startTime: number, peakGain: number): void {
        const src = this.ctx.createBufferSource();
        src.buffer = this.synth.whiteNoiseBuffer;
        src.loop = true;
        src.playbackRate.setValueAtTime(1.5, startTime);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(5200, startTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.032);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        src.onended = () => {
            src.disconnect();
            filter.disconnect();
            gain.disconnect();
        };

        src.start(startTime);
        src.stop(startTime + 0.036);
    }
}
