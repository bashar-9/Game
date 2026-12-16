import { usePowerUpProgressionStore } from '../../../store/PowerUpProgressionStore';
import { soundManager } from '../SoundManager';
import type { PowerupKind } from '../types';

export class ScoreManager {
    killCount: number = 0;
    pendingRerollPoints: number = 0;
    totalRerollPointsEarned: number = 0;
    killsSinceLastPowerup: number = 0;

    // Kill-Streak Combo System
    comboCount: number = 0;
    comboTimer: number = 0;
    readonly comboWindowSec: number = 2.6;
    comboMultiplier: number = 1;

    addKill(rerollPoints: number = 1): number {
        this.killCount++;
        this.pendingRerollPoints += rerollPoints;
        this.totalRerollPointsEarned += rerollPoints;
        this.registerComboKill();
        return this.killCount;
    }

    private registerComboKill(): void {
        this.comboCount++;
        this.comboTimer = this.comboWindowSec;
        const newTier =
            this.comboCount >= 80
                ? 5
                : this.comboCount >= 50
                    ? 4
                    : this.comboCount >= 25
                        ? 3
                        : this.comboCount >= 10
                            ? 2
                            : 1;

        if (newTier > this.comboMultiplier) {
            this.comboMultiplier = newTier;
            soundManager.play('combo_up', 'sfx', 0.65);
        }
    }

    updateCombo(dtSec: number): void {
        if (this.comboTimer > 0) {
            this.comboTimer -= dtSec;
            if (this.comboTimer <= 0) {
                this.comboTimer = 0;
                this.comboCount = 0;
                this.comboMultiplier = 1;
            }
        }
    }

    getComboTimerPct(): number {
        if (this.comboTimer <= 0) return 0;
        return Math.max(0, Math.min(1, this.comboTimer / this.comboWindowSec));
    }

    getComboXpMultiplier(): number {
        return 1 + (this.comboMultiplier - 1) * 0.05;
    }

    getComboCritBonus(): number {
        return (this.comboMultiplier - 1) * 0.035;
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
        this.killsSinceLastPowerup++;
        if (this.killsSinceLastPowerup >= 65) {
            this.killsSinceLastPowerup = 0;
            return true;
        }

        const baseRate = 0.018;
        const decayFactor = 750;
        const dropRateMultiplier = usePowerUpProgressionStore.getState().getDropRateMultiplier();
        const dropRate = baseRate * (decayFactor / (decayFactor + currentKills)) * dropRateMultiplier;
        if (Math.random() < dropRate) {
            this.killsSinceLastPowerup = 0;
            return true;
        }
        return false;
    }

    getPowerupType(hpRatio?: number): PowerupKind {
        const r = Math.random();
        if (hpRatio !== undefined && hpRatio < 0.72) {
            if (r < 0.28) return 'medkit';
            if (r < 0.46) return 'magnet';
            if (r < 0.64) return 'double_stats';
            if (r < 0.78) return 'invulnerability';
            if (r < 0.89) return 'emp_nuke';
            return 'time_freeze';
        }
        if (hpRatio !== undefined && hpRatio < 0.95) {
            if (r < 0.10) return 'medkit';
            if (r < 0.32) return 'magnet';
            if (r < 0.54) return 'double_stats';
            if (r < 0.70) return 'invulnerability';
            if (r < 0.85) return 'emp_nuke';
            return 'time_freeze';
        }
        if (r < 0.25) return 'magnet';
        if (r < 0.50) return 'double_stats';
        if (r < 0.68) return 'invulnerability';
        if (r < 0.84) return 'emp_nuke';
        return 'time_freeze';
    }
}
