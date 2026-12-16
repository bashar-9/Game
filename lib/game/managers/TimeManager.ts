import { useGameStore } from '../../../store/useGameStore';

export class TimeManager {
    lastTime: number = 0;
    accumulator: number = 0;
    frames: number = 0;
    gameTime: number = 0; // In seconds
    hitStopTimer: number = 0; // In seconds

    static readonly TARGET_FPS = 60;
    static readonly FIXED_DT_MS = 1000 / 60;
    static readonly FIXED_DT_SEC = 1 / 60;
    static readonly FRAME_TIME = TimeManager.FIXED_DT_MS;
    static readonly MAX_SUBSTEPS = 4;

    constructor() {
        this.reset();
    }

    reset(): void {
        this.lastTime = typeof performance !== 'undefined' ? performance.now() : 0;
        this.accumulator = 0;
        this.frames = 0;
        this.gameTime = 0;
        this.hitStopTimer = 0;
        useGameStore.getState().setTime(0);
    }

    resetClock(): void {
        this.lastTime = typeof performance !== 'undefined' ? performance.now() : 0;
        this.accumulator = 0;
    }

    setTime(seconds: number): void {
        this.gameTime = Math.max(0, seconds);
        this.frames = Math.floor(this.gameTime * TimeManager.TARGET_FPS);
        useGameStore.getState().setTime(this.gameTime);
    }

    triggerHitStop(seconds: number): void {
        if (seconds > this.hitStopTimer) {
            this.hitStopTimer = seconds;
        }
    }

    update(currentTime: number): number {
        let deltaMs = currentTime - this.lastTime;
        if (deltaMs < 0) deltaMs = 0;
        if (deltaMs > 100) deltaMs = 100;

        this.lastTime = currentTime;

        if (this.hitStopTimer > 0) {
            const deltaSec = deltaMs / 1000;
            this.hitStopTimer = Math.max(0, this.hitStopTimer - deltaSec);
            // Keep game timer advancing smoothly during brief impact freeze
            this.gameTime += deltaSec;
            this.accumulator = 0;
            return deltaMs;
        }

        const maxAccum = TimeManager.FIXED_DT_MS * TimeManager.MAX_SUBSTEPS;
        this.accumulator = Math.min(maxAccum, this.accumulator + deltaMs);
        return deltaMs;
    }

    get alpha(): number {
        if (this.hitStopTimer > 0) return 1;
        const a = this.accumulator / TimeManager.FIXED_DT_MS;
        return a < 0 ? 0 : a > 1 ? 1 : a;
    }

    shouldUpdateFixed(): boolean {
        return this.hitStopTimer <= 0 && this.accumulator >= TimeManager.FIXED_DT_MS;
    }

    consumeFixedStep(): void {
        this.accumulator -= TimeManager.FIXED_DT_MS;
        if (this.accumulator < 0) this.accumulator = 0;
    }

    incrementFrame(): void {
        this.frames++;
        this.gameTime += TimeManager.FIXED_DT_SEC;
    }

    isPaused(): boolean {
        return useGameStore.getState().isPaused;
    }

    isGameOver(): boolean {
        return useGameStore.getState().isGameOver;
    }

    pause(): void {
        useGameStore.getState().setPaused(true);
    }

    resume(): void {
        this.resetClock();
        useGameStore.getState().setPaused(false);
    }

    hasElapsed(seconds: number): boolean {
        return this.gameTime >= seconds;
    }
}
