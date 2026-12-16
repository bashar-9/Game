import type { EnemyAIState, EnemyType, IEnemy } from './enemies/types';

export type { EnemyAIState, EnemyType, IEnemy };

export type DifficultyMode = 'easy' | 'medium' | 'hard';
export type BannerType = 'wave' | 'elite' | 'boss' | 'info';
export type PowerupKind = 'double_stats' | 'invulnerability' | 'magnet';

export interface DevConfig {
    level: number;
    upgrades: Record<string, number>;
    startTime?: number;
    difficulty?: DifficultyMode;
    powerups?: Record<string, boolean>;
}

export interface EnemyBullet {
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    vx: number;
    vy: number;
    radius: number;
    damage: number;
    life: number;
    color: string;
}

export interface DamageNumber {
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    vy: number;
    amount: number;
    isCrit: boolean;
    life: number;
    maxLife: number;
}

export interface DashAfterimage {
    x: number;
    y: number;
    rotation: number;
    alpha: number;
}

export interface StarPoint {
    x: number;
    y: number;
    size: number;
    alpha: number;
    parallax: number;
    color: string;
}

export interface PerfStats {
    fps: number;
    frameMs: number;
    simMs: number;
    entities: number;
    particles: number;
}

export interface PlayerCallbacks {
    onUpdateStats: (hp: number, maxHp: number, xp: number, xpToNext: number, level: number, damage: number) => void;
    onUpdateActivePowerups: (active: Record<string, number>, maxDurations: Record<string, number>) => void;
    onLevelUp: () => void;
    onGameOver: () => void;
    hasInvulnerabilityShield?: () => boolean;
    onCreateParticles: (x: number, y: number, count: number, color: string) => void;
    onPlayerDamaged?: () => void;
}

export interface IPlayer {
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    rotation: number;
    prevRotation: number;
    radius: number;
    baseSpeed: number;
    speed: number;
    maxHp: number;
    hp: number;
    xp: number;
    xpToNext: number;
    level: number;
    attackSpeed: number;
    damage: number;
    projectileCount: number;
    pierce: number;
    bulletSpeed: number;
    bulletSize: number;
    pickupRange: number;
    regen: number;
    repulsionLevel: number;
    ionOrbsLevel?: number;
    modifiers: { damage: number; attackSpeed: number };
    critChance: number;
    critMultiplier: number;
    dashActiveTimer: number;
    dashTrail: DashAfterimage[];
    speedBoostTimer: number;
    callbacks: PlayerCallbacks;

    recalculateStats: () => void;
    gainXp: (amount: number) => void;
    takeDamage: (amount: number) => void;
    applyPowerup: (type: PowerupKind, durationFrames: number) => void;
    hasInvulnerabilityShield: () => boolean;
    triggerDash: (moveX?: number, moveY?: number) => boolean;
    getDashCooldownPct: () => number;
    findNearestEnemy: (enemies: IEnemy[], width: number, height: number) => IEnemy | null;
}

export interface JoystickState {
    active: boolean;
    originX: number;
    originY: number;
    dx: number;
    dy: number;
    id: number | null;
}
