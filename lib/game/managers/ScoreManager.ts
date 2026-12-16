import { usePowerUpProgressionStore } from '../../../store/PowerUpProgressionStore';
import type { PowerupKind } from '../types';

export class ScoreManager {
    killCount: number = 0;
    pendingRerollPoints: number = 0;
    totalRerollPointsEarned: number = 0;

    addKill(rerollPoints: number = 1): number {
        this.killCount++;
        this.pendingRerollPoints += rerollPoints;
        this.totalRerollPointsEarned += rerollPoints;
        return this.killCount;
    }

    flushPendingRerollPoints(): number {
        const pts = this.pendingRerollPoints;
        this.pendingRerollPoints = 0;
        return pts;
    }

    getGemMultiplier(playerLevel: number): number {
        let multiplier = 1;
        if (playerLevel >= 15) {
            const r = Math.random();
            if (r < 0.15) multiplier = 4;
            else if (r < 0.30) multiplier = 2;
        } else if (playerLevel >= 8) {
            if (Math.random() < 0.10) multiplier = 2;
        }
        return multiplier;
    }

    shouldDropPowerup(currentKills: number): boolean {
        const baseRate = 0.005;
        const decayFactor = 750;
        const dropRateMultiplier = usePowerUpProgressionStore.getState().getDropRateMultiplier();
        const dropRate = baseRate * (decayFactor / (decayFactor + currentKills)) * dropRateMultiplier;
        return Math.random() < dropRate;
    }

    getPowerupType(): PowerupKind {
        const r = Math.random();
        if (r < 0.36) return 'magnet';
        if (r < 0.70) return 'double_stats';
        return 'invulnerability';
    }
}
