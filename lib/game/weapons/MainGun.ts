import { Weapon, BulletSpawner, WeaponContext } from './Weapon';
import { IPlayer, IEnemy } from '../types';
import { soundManager } from '../SoundManager';

export class MainGun implements Weapon {
    player: IPlayer;
    cooldown: number = 0;

    constructor(player: IPlayer) {
        this.player = player;
    }

    update(ctx: WeaponContext): void {
        const target = ctx.spatialHash.findNearest(this.player.x, this.player.y, 650, (e) => e.hp > 0);
        if (target) {
            this.player.hasLockedTarget = true;
            this.player.lockedTargetX = target.x;
            this.player.lockedTargetY = target.y;
        } else {
            this.player.hasLockedTarget = false;
        }

        if (this.cooldown > 0) {
            this.cooldown -= ctx.delta;
            return;
        }

        if (target) {
            this.shoot(target, ctx.spawnBullet);
            this.cooldown = this.player.attackSpeed;
        }
    }

    shoot(target: IEnemy, spawnBullet: BulletSpawner): void {
        const angle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
        const spreadStep = 0.15;
        const effectiveCrit = Math.min(0.95, this.player.critChance + (this.player.comboCritBonus ?? 0));

        for (let i = 0; i < this.player.projectileCount; i++) {
            let offsetMultiplier = 0;
            if (i > 0) {
                offsetMultiplier = Math.ceil(i / 2);
                if (i % 2 === 0) offsetMultiplier *= -1;
            }

            const currentAngle = angle + offsetMultiplier * spreadStep;
            const vx = Math.cos(currentAngle) * this.player.bulletSpeed;
            const vy = Math.sin(currentAngle) * this.player.bulletSpeed;

            const isCrit = Math.random() < effectiveCrit;
            const finalDamage = isCrit
                ? Math.floor(this.player.damage * this.player.critMultiplier)
                : this.player.damage;

            spawnBullet(
                this.player.x,
                this.player.y,
                vx,
                vy,
                finalDamage,
                this.player.pierce,
                this.player.bulletSize,
                isCrit
            );
        }
        soundManager.play('shoot', 'sfx', 0.15, false, 0.1);
    }
}
