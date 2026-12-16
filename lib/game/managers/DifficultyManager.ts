import { DIFFICULTY_SETTINGS } from '../../config';
import type { EnemyType } from '../enemies/types';
import type { DifficultyMode } from '../types';

export interface WaveDefinition {
    wave: number;
    name: string;
    startTimeSec: number;
    endTimeSec: number;
    weights: Partial<Record<EnemyType, number>>;
    creditRateMultiplier: number;
    maxActiveMultiplier: number;
}

export const WAVE_DEFINITIONS: WaveDefinition[] = [
    {
        wave: 1,
        name: 'BOOT_SEQUENCE',
        startTimeSec: 0,
        endTimeSec: 45,
        weights: { basic: 0.76, swarm: 0.24 },
        creditRateMultiplier: 1.0,
        maxActiveMultiplier: 0.85
    },
    {
        wave: 2,
        name: 'NANITE_FLOOD',
        startTimeSec: 45,
        endTimeSec: 105,
        weights: { basic: 0.44, swarm: 0.44, dasher: 0.12 },
        creditRateMultiplier: 1.15,
        maxActiveMultiplier: 1.0
    },
    {
        wave: 3,
        name: 'INTERCEPT_VECTOR',
        startTimeSec: 105,
        endTimeSec: 180,
        weights: { basic: 0.34, swarm: 0.30, dasher: 0.24, tank: 0.12 },
        creditRateMultiplier: 1.25,
        maxActiveMultiplier: 1.1
    },
    {
        wave: 4,
        name: 'FIREWALL_BREACH',
        startTimeSec: 180,
        endTimeSec: 255,
        weights: { basic: 0.24, swarm: 0.22, dasher: 0.18, tank: 0.16, shooter: 0.20 },
        creditRateMultiplier: 1.35,
        maxActiveMultiplier: 1.2
    },
    {
        wave: 5,
        name: 'KERNEL_SIEGE',
        startTimeSec: 255,
        endTimeSec: 330,
        weights: { basic: 0.18, swarm: 0.20, dasher: 0.16, tank: 0.16, shooter: 0.16, splitter: 0.14 },
        creditRateMultiplier: 1.45,
        maxActiveMultiplier: 1.28
    },
    {
        wave: 6,
        name: 'MITOSIS_SURGE',
        startTimeSec: 330,
        endTimeSec: 420,
        weights: { swarm: 0.24, dasher: 0.18, tank: 0.16, shooter: 0.18, splitter: 0.24 },
        creditRateMultiplier: 1.6,
        maxActiveMultiplier: 1.38
    },
    {
        wave: 7,
        name: 'DAEMON_STORM',
        startTimeSec: 420,
        endTimeSec: 510,
        weights: { basic: 0.12, swarm: 0.22, dasher: 0.20, tank: 0.16, shooter: 0.16, splitter: 0.14 },
        creditRateMultiplier: 1.8,
        maxActiveMultiplier: 1.48
    },
    {
        wave: 8,
        name: 'STACK_OVERFLOW',
        startTimeSec: 510,
        endTimeSec: 600,
        weights: { swarm: 0.22, dasher: 0.22, tank: 0.18, shooter: 0.18, splitter: 0.20 },
        creditRateMultiplier: 2.0,
        maxActiveMultiplier: 1.6
    },
    {
        wave: 9,
        name: 'ENDLESS_OVERDRIVE',
        startTimeSec: 600,
        endTimeSec: Infinity,
        weights: { swarm: 0.20, dasher: 0.22, tank: 0.18, shooter: 0.20, splitter: 0.20 },
        creditRateMultiplier: 2.25,
        maxActiveMultiplier: 1.75
    }
];

export function getDifficultyCurve(timeSec: number): number {
    const m = Math.max(0, timeSec) / 60;
    return 1 + 0.35 * m + 0.08 * Math.pow(m, 1.55);
}

export function getEnemyHpScale(
    baseHp: number,
    timeSec: number,
    playerLevel: number,
    diffMode: DifficultyMode
): number {
    const curve = getDifficultyCurve(timeSec);
    const levelMult = 1 + Math.pow(Math.max(0, playerLevel - 1), 0.72) * 0.06;
    return baseHp * curve * DIFFICULTY_SETTINGS[diffMode].hpMult * levelMult;
}

export function getEnemyDamageScale(
    baseDmg: number,
    timeSec: number,
    diffMode: DifficultyMode
): number {
    const curve = getDifficultyCurve(timeSec);
    const dmgScale = 1 + (curve - 1) * 0.45;
    return baseDmg * DIFFICULTY_SETTINGS[diffMode].dmgMult * dmgScale;
}

export function getSpawnRatePerSec(timeSec: number, diffMode: DifficultyMode): number {
    const curve = getDifficultyCurve(timeSec);
    const rate = 2.2 * Math.pow(curve, 0.85) * DIFFICULTY_SETTINGS[diffMode].spawnMult;
    return Math.min(28, rate);
}

export interface DirectorTickResult {
    waveChanged: boolean;
    wave: number;
    waveName: string;
    spawnElite: boolean;
    spawnBoss: boolean;
}

export class DifficultyManager {
    difficulty: number = 1;
    diffMode: DifficultyMode = 'easy';
    currentWave: number = 1;
    currentWaveName: string = WAVE_DEFINITIONS[0].name;

    // Director budget & special event timers
    credits: number = 6.0;
    breatherTimer: number = 0;
    nextEliteTime: number = 135; // 2:15 first elite, then every 90s
    nextBossTime: number = 300;  // 5:00, 8:00 (480s), then every 180s in Endless
    bossActive: boolean = false;
    bossesDefeated: number = 0;

    constructor(diffMode: DifficultyMode = 'easy') {
        this.diffMode = diffMode;
    }

    getWaveDefinition(timeSec: number): { wave: number; def: WaveDefinition } {
        if (timeSec >= 600) {
            const endlessDef = WAVE_DEFINITIONS[WAVE_DEFINITIONS.length - 1];
            const endlessWave = 9 + Math.floor((timeSec - 600) / 90);
            return { wave: endlessWave, def: endlessDef };
        }
        for (let i = 0; i < WAVE_DEFINITIONS.length - 1; i++) {
            const def = WAVE_DEFINITIONS[i];
            if (timeSec >= def.startTimeSec && timeSec < def.endTimeSec) {
                return { wave: def.wave, def };
            }
        }
        const first = WAVE_DEFINITIONS[0];
        return { wave: first.wave, def: first };
    }

    syncToStartTime(startTimeSec: number): void {
        this.difficulty = getDifficultyCurve(startTimeSec);
        const { wave, def } = this.getWaveDefinition(startTimeSec);
        this.currentWave = wave;
        this.currentWaveName = def.name;

        while (this.nextEliteTime <= startTimeSec) {
            this.nextEliteTime += 90;
        }
        while (this.nextBossTime <= startTimeSec) {
            this.nextBossTime = this.nextBossTime === 300 ? 480 : this.nextBossTime + 180;
        }
    }

    update(gameTime: number, dtSec: number = 1 / 60): DirectorTickResult {
        this.difficulty = getDifficultyCurve(gameTime);

        const { wave, def } = this.getWaveDefinition(gameTime);
        let waveChanged = false;
        if (wave > this.currentWave) {
            this.currentWave = wave;
            this.currentWaveName = def.name;
            waveChanged = true;
        }

        let spawnElite = false;
        if (gameTime >= this.nextEliteTime) {
            spawnElite = true;
            while (this.nextEliteTime <= gameTime) {
                this.nextEliteTime += 90;
            }
        }

        let spawnBoss = false;
        if (!this.bossActive && gameTime >= this.nextBossTime) {
            spawnBoss = true;
            this.bossActive = true;
            this.nextBossTime = this.nextBossTime === 300 ? 480 : this.nextBossTime + 180;
        }

        const baseRate = getSpawnRatePerSec(gameTime, this.diffMode) * def.creditRateMultiplier;
        if (this.breatherTimer > 0) {
            this.breatherTimer = Math.max(0, this.breatherTimer - dtSec);
            this.credits = Math.min(80, this.credits + baseRate * 0.25 * dtSec);
        } else {
            this.credits = Math.min(80, this.credits + baseRate * dtSec);
        }

        return {
            waveChanged,
            wave: this.currentWave,
            waveName: this.currentWaveName,
            spawnElite,
            spawnBoss
        };
    }

    onBossDefeated(): void {
        this.bossActive = false;
        this.bossesDefeated++;
        this.breatherTimer = 10;
    }

    getEnemyCreditCost(type: EnemyType): number {
        switch (type) {
            case 'swarm': return 0.6;
            case 'basic': return 1.0;
            case 'dasher': return 1.6;
            case 'shooter': return 1.8;
            case 'splitter': return 2.2;
            case 'tank': return 3.2;
            case 'boss': return 0;
        }
    }

    getMaxEnemies(gameTime: number): number {
        const { def } = this.getWaveDefinition(gameTime);
        const raw = (55 + gameTime * 0.35) * def.maxActiveMultiplier * DIFFICULTY_SETTINGS[this.diffMode].spawnMult;
        return Math.min(260, Math.max(24, Math.floor(raw)));
    }

    pickEnemyType(gameTime: number): EnemyType {
        const { def } = this.getWaveDefinition(gameTime);
        const weights = def.weights;
        let total = 0;
        const entries = Object.entries(weights) as [EnemyType, number][];
        for (let i = 0; i < entries.length; i++) {
            total += entries[i][1];
        }
        let r = Math.random() * total;
        for (let i = 0; i < entries.length; i++) {
            r -= entries[i][1];
            if (r <= 0) return entries[i][0];
        }
        return 'basic';
    }

    pickEliteType(gameTime: number): EnemyType {
        if (gameTime >= 330) {
            const pool: EnemyType[] = ['tank', 'dasher', 'shooter', 'splitter'];
            return pool[Math.floor(Math.random() * pool.length)];
        }
        if (gameTime >= 180) {
            const pool: EnemyType[] = ['tank', 'dasher', 'shooter'];
            return pool[Math.floor(Math.random() * pool.length)];
        }
        return Math.random() < 0.5 ? 'tank' : 'dasher';
    }

    getSettings() {
        return DIFFICULTY_SETTINGS[this.diffMode];
    }

    getHPScale(baseHp: number, playerLevel: number, gameTime: number = 0): number {
        return getEnemyHpScale(baseHp, gameTime, playerLevel, this.diffMode);
    }

    getXPValue(baseXp: number): number {
        return Math.max(1, Math.floor(baseXp * DIFFICULTY_SETTINGS[this.diffMode].xpMult * (1 + (this.difficulty - 1) * 0.25)));
    }

    getDamage(baseDamage: number, gameTime: number = 0): number {
        return getEnemyDamageScale(baseDamage, gameTime, this.diffMode);
    }
}
