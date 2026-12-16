import { create } from 'zustand';
import type { BannerType, PerfStats, QualityMode } from '@/lib/game/types';

export interface HudSnapshot {
    hp: number;
    maxHp: number;
    xp: number;
    xpToNext: number;
    level: number;
    damage: number;
    killCount: number;
    time: number;
    wave: number;
    waveName: string;
    difficultyIndex: number;
    bossActive: boolean;
    bossName: string;
    bossHp: number;
    bossMaxHp: number;
    bossesDefeated: number;
    dashCooldownPct: number;
    perfStats: PerfStats;
    pendingRerollPoints?: number;
    comboCount: number;
    comboMultiplier: number;
    comboTimerPct: number;
    timeFreezeActive: boolean;
    activeTerminalProgress: number;
}

interface GameState {
    hp: number;
    maxHp: number;
    xp: number;
    xpToNext: number;
    level: number;
    killCount: number;
    time: number;
    isPaused: boolean;
    isGameOver: boolean;
    isUpgradeMenuOpen: boolean;

    // Wave, Boss, Dash, Banner & Performance HUD
    wave: number;
    waveName: string;
    difficultyIndex: number;
    bossActive: boolean;
    bossName: string;
    bossHp: number;
    bossMaxHp: number;
    bossesDefeated: number;
    dashCooldownPct: number;
    bannerText: string | null;
    bannerType: BannerType;
    perfStats: PerfStats;

    // Combo, Time Freeze, Terminal & Quality / Mobile HUD
    comboCount: number;
    comboMultiplier: number;
    comboTimerPct: number;
    timeFreezeActive: boolean;
    activeTerminalProgress: number;
    qualityMode: QualityMode;
    isMobileViewport: boolean;

    // Reroll System
    rerolls: number;
    rerollPoints: number;
    paidRerollCount: number;

    damage: number;

    setHp: (hp: number, maxHp: number) => void;
    setXp: (xp: number, xpToNext: number, level: number) => void;
    setKillCount: (kills: number) => void;
    setTime: (time: number) => void;
    setPaused: (paused: boolean) => void;
    setGameOver: (over: boolean) => void;
    setUpgradeMenu: (open: boolean) => void;
    setDamage: (damage: number) => void;
    setBanner: (text: string | null, type?: BannerType) => void;
    setQualityMode: (mode: QualityMode) => void;
    setIsMobileViewport: (isMobile: boolean) => void;
    syncHudSnapshot: (snapshot: Partial<HudSnapshot>) => void;

    activePowerups: Record<string, number>;
    activePowerupMaxDurations: Record<string, number>;
    setActivePowerups: (active: Record<string, number>, maxDurations?: Record<string, number>) => void;

    addRerollPoints: (amount: number) => void;
    consumeReroll: () => boolean;
    useReroll: () => boolean;

    reset: () => void;
}

const DEFAULT_PERF_STATS: PerfStats = {
    fps: 60,
    frameMs: 16.7,
    simMs: 0,
    entities: 0,
    particles: 0
};

function tryConsumeReroll(
    getState: () => GameState,
    setState: (partial: Partial<GameState>) => void
): boolean {
    const state = getState();
    if (state.rerolls > 0) {
        setState({ rerolls: state.rerolls - 1 });
        return true;
    }

    const cost = 75 * (state.paidRerollCount + 1);
    if (state.rerollPoints >= cost) {
        setState({
            rerollPoints: state.rerollPoints - cost,
            paidRerollCount: state.paidRerollCount + 1
        });
        return true;
    }

    return false;
}

export const useGameStore = create<GameState>((set, get) => ({
    hp: 400,
    maxHp: 400,
    xp: 0,
    xpToNext: 50,
    level: 1,
    killCount: 0,
    time: 0,
    isPaused: false,
    isGameOver: false,
    isUpgradeMenuOpen: false,

    wave: 1,
    waveName: 'BOOT_SEQUENCE',
    difficultyIndex: 1,
    bossActive: false,
    bossName: '',
    bossHp: 0,
    bossMaxHp: 0,
    bossesDefeated: 0,
    dashCooldownPct: 1,
    bannerText: null,
    bannerType: 'info',
    perfStats: { ...DEFAULT_PERF_STATS },

    comboCount: 0,
    comboMultiplier: 1,
    comboTimerPct: 0,
    timeFreezeActive: false,
    activeTerminalProgress: 0,
    qualityMode: 'auto',
    isMobileViewport: false,

    rerolls: 3,
    rerollPoints: 0,
    paidRerollCount: 0,

    damage: 35,

    setHp: (hp, maxHp) => set({ hp, maxHp }),
    setXp: (xp, xpToNext, level) => set({ xp, xpToNext, level }),
    setKillCount: (killCount) => set({ killCount }),
    setTime: (time) => set({ time }),
    setPaused: (isPaused) => set({ isPaused }),
    setGameOver: (isGameOver) => set({ isGameOver }),
    setUpgradeMenu: (isUpgradeMenuOpen) => set({ isUpgradeMenuOpen }),
    setDamage: (damage) => set({ damage }),
    setBanner: (bannerText, bannerType = 'info') => set({ bannerText, bannerType }),
    setQualityMode: (qualityMode) => set({ qualityMode }),
    setIsMobileViewport: (isMobileViewport) => set({ isMobileViewport }),
    syncHudSnapshot: (snapshot) => set((state) => {
        const { pendingRerollPoints, ...rest } = snapshot;
        return {
            ...rest,
            ...(pendingRerollPoints ? { rerollPoints: state.rerollPoints + pendingRerollPoints } : {})
        };
    }),

    addRerollPoints: (amount: number) => set((state) => ({ rerollPoints: state.rerollPoints + amount })),
    consumeReroll: () => tryConsumeReroll(get, set),
    useReroll: () => tryConsumeReroll(get, set),

    activePowerups: {},
    activePowerupMaxDurations: {},
    setActivePowerups: (active, maxDurations) => set({
        activePowerups: active,
        ...(maxDurations ? { activePowerupMaxDurations: maxDurations } : {})
    }),

    reset: () => set({
        hp: 400,
        maxHp: 400,
        xp: 0,
        xpToNext: 50,
        level: 1,
        damage: 35,
        killCount: 0,
        time: 0,
        isPaused: false,
        isGameOver: false,
        isUpgradeMenuOpen: false,
        wave: 1,
        waveName: 'BOOT_SEQUENCE',
        difficultyIndex: 1,
        bossActive: false,
        bossName: '',
        bossHp: 0,
        bossMaxHp: 0,
        bossesDefeated: 0,
        dashCooldownPct: 1,
        bannerText: null,
        bannerType: 'info',
        perfStats: { ...DEFAULT_PERF_STATS },
        comboCount: 0,
        comboMultiplier: 1,
        comboTimerPct: 0,
        timeFreezeActive: false,
        activeTerminalProgress: 0,
        rerolls: 3,
        rerollPoints: 0,
        paidRerollCount: 0,
        activePowerups: {},
        activePowerupMaxDurations: {}
    })
}));
