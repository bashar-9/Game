// --- Game Constants & Configuration ---

export const CONFIG = {
    CANVAS_ID: 'gameCanvas',
    COLORS: {
        primary: '#00f5d4',
        danger: '#ff2a6d',
        xp: '#ffb703',
        bg: '#0b0e14',
        glass: 'rgba(15, 20, 30, 0.95)',
        gold: '#ffb703',
        swarmForEnemy: '#ffb703',
        tankEnemy: '#ff5e3a',
        standardEnemy: '#ff2a6d',
        bullet: '#ccffff',
        bulletShadow: '#00f5d4'
    },
    IS_MOBILE: false, // Will be set on mount
};

export const POWERUP_DURATIONS = {
    double_stats: 900, // 15 seconds
    invulnerability: 900, // 15 seconds
    magnet: 900, // 15 seconds
    drop_rate: 0 // No duration - passive upgrade
};

export const BASE_POWERUP_DURATIONS = { ...POWERUP_DURATIONS };

export const MAX_POWERUP_LEVEL = 10;
export const KILLS_PER_POINT = 125;
export const POWERUP_DURATION_PER_LEVEL = 180; // +3 seconds per level

// Upgrade costs (scaled for 125 kills = 1 point)
export const POWERUP_UPGRADE_COSTS = [
    0,     // Level 1 (starting level, free)
    100,   // Level 1->2 (12,500 kills)
    250,   // Level 2->3
    500,   // Level 3->4
    1000,  // Level 4->5
    2500,  // Level 5->6
    5000,  // Level 6->7
    10000, // Level 7->8
    25000, // Level 8->9
    50000, // Level 9->10
    75000  // Level 10 is max
];

export const POWERUP_INFO = {
    double_stats: {
        id: 'double_stats',
        name: 'OVERCLOCK',
        description: '3x Damage & Speed',
        color: '#ff9500',
        icon: 'overclock',
        emoji: 'overclock'
    },
    invulnerability: {
        id: 'invulnerability',
        name: 'PRIVILEGE_ESC',
        description: 'Damage Immune',
        color: '#ffb703',
        icon: 'privilege_esc',
        emoji: 'privilege_esc'
    },
    magnet: {
        id: 'magnet',
        name: 'DATA_SIPHON',
        description: 'Max Pickup Range',
        color: '#00f5d4',
        icon: 'data_siphon',
        emoji: 'data_siphon'
    },
    drop_rate: {
        id: 'drop_rate',
        name: 'RNG_EXPLOIT',
        description: '+10% Drop Rate / Lvl',
        color: '#70e000',
        icon: 'rng_exploit',
        emoji: 'rng_exploit'
    }
};

export const DIFFICULTY_SETTINGS = {
    easy: { hpMult: 0.9, dmgMult: 0.85, spawnMult: 0.9, speedMult: 0.92, xpMult: 1.15, playerHpBonus: 50 },
    medium: { hpMult: 1.4, dmgMult: 1.3, spawnMult: 1.25, speedMult: 1.0, xpMult: 1.0, playerHpBonus: 0 },
    hard: { hpMult: 2.2, dmgMult: 1.9, spawnMult: 1.7, speedMult: 1.1, xpMult: 1.0, playerHpBonus: 0 }
} as const;

export const BASE_STATS = {
    player: {
        radius: 12,
        radiusMobile: 9,
        baseSpeed: 4,
        baseHp: 400,
        xpToNext: 50,
        attackSpeed: 16,
        damage: 35,
        projectileCount: 1,
        pierce: 1,
        bulletSpeed: 16,
        bulletSize: 5,
        bulletSizeMobile: 3,
        pickupRange: 220,
        regen: 4,
        repulsionBaseRange: 90,
        repulsionBaseRangeMobile: 70,
        repulsionForce: 0.15,
        critChance: 0.25,
        critMultiplier: 2.0
    },
    enemies: {
        basic: {
            radius: 13,
            radiusMobile: 10,
            speedBase: 1.55,
            hpBase: 32,
            xpValue: 5,
            damageBase: 10,
            mass: 1.2
        },
        swarm: {
            radius: 9,
            radiusMobile: 7,
            speedBase: 2.05,
            hpBase: 16,
            xpValue: 2,
            damageBase: 6,
            mass: 0.7
        },
        tank: {
            radius: 22,
            radiusMobile: 16,
            speedBase: 0.9,
            hpBase: 85,
            xpValue: 18,
            damageBase: 24,
            mass: 4.5
        },
        dasher: {
            radius: 13,
            radiusMobile: 10,
            speedBase: 1.85,
            hpBase: 42,
            xpValue: 10,
            damageBase: 16,
            mass: 1.3
        },
        shooter: {
            radius: 14,
            radiusMobile: 11,
            speedBase: 1.25,
            hpBase: 38,
            xpValue: 12,
            damageBase: 14,
            mass: 1.4
        },
        splitter: {
            radius: 17,
            radiusMobile: 13,
            speedBase: 1.35,
            hpBase: 60,
            xpValue: 14,
            damageBase: 15,
            mass: 2.2
        },
        boss: {
            radius: 42,
            radiusMobile: 34,
            speedBase: 1.35,
            hpBase: 1600,
            xpValue: 200,
            damageBase: 32,
            mass: 18.0
        }
    }
};

// Re-export upgrades from UpgradeManager for backward compatibility
import { UpgradeManager } from './game/upgrades/UpgradeManager';
export type { Upgrade, UpgradeType } from './game/upgrades/types';

export const UPGRADES_LIST = UpgradeManager.getAll();

export const resetUpgrades = () => {
    UpgradeManager.reset();
};
