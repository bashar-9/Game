import { IPlayer, PowerupKind } from './types';
import { soundManager } from './SoundManager';
import { usePowerUpProgressionStore } from '../../store/PowerUpProgressionStore';

export type PickupType = 'xp' | 'powerup';

export class Pickup {
    x!: number;
    y!: number;
    prevX!: number;
    prevY!: number;
    value!: number;
    magnetized!: boolean;
    dead!: boolean;

    tier!: number; // 1, 2, or 3
    type!: PickupType;
    powerupType?: PowerupKind;

    constructor(
        x: number = 0,
        y: number = 0,
        value: number = 0,
        tier: number = 1,
        type: PickupType = 'xp',
        powerupType?: PowerupKind
    ) {
        this.reset(x, y, value, tier, type, powerupType);
    }

    reset(
        x: number,
        y: number,
        value: number,
        tier: number = 1,
        type: PickupType = 'xp',
        powerupType?: PowerupKind
    ): void {
        this.x = x;
        this.y = y;
        this.prevX = x;
        this.prevY = y;
        this.value = value;
        this.tier = tier;
        this.type = type;
        this.powerupType = powerupType;
        this.magnetized = false;
        this.dead = false;
    }

    snapshot(): void {
        this.prevX = this.x;
        this.prevY = this.y;
    }

    update(player: IPlayer, delta: number = 1): void {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const distSq = dx * dx + dy * dy;
        const rangeSq = player.pickupRange * player.pickupRange;

        if (distSq < rangeSq) {
            this.magnetized = true;
        }

        if (this.magnetized) {
            const dist = Math.sqrt(distSq);
            if (dist > 0.001) {
                const speed = 14 * delta;
                const step = speed < dist ? speed : dist;
                this.x += (dx / dist) * step;
                this.y += (dy / dist) * step;
            }

            const collectRadius = player.radius + 10;
            if (distSq < collectRadius * collectRadius) {
                if (this.type === 'powerup' && this.powerupType) {
                    const duration = usePowerUpProgressionStore.getState().getPowerUpDuration(this.powerupType);
                    player.applyPowerup(this.powerupType, duration);
                    soundManager.play('powerup', 'sfx', 0.5);
                } else {
                    player.gainXp(this.value);
                    soundManager.playCollectCombo();
                }
                this.dead = true;
            }
        }
    }
}
