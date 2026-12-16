import { Weapon, WeaponContext } from './Weapon';
import { IPlayer } from '../types';
import { BASE_STATS } from '../../config';
import { soundManager } from '../SoundManager';

export class NovaMissiles implements Weapon {
    player: IPlayer;
    cooldown: number = 0;

    constructor(player: IPlayer) {
        this.player = player;
    }

    update(ctx: WeaponContext): void {
        const level = this.player.novaMissilesLevel ?? 0;
        if (level <= 0) return;

        if (this.cooldown > 0) {
            this.cooldown -= ctx.delta;
            return;
        }

        const target = ctx.spatialHash.findNearest(this.player.x, this.player.y, 720, (e) => e.hp > 0);
        if (!target) return;

        const volleyCount = 1 + Math.floor(level / 2) + Math.max(0, this.player.projectileCount - 1);
        const baseAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
        const missileSpeed = 7.5 + level * 0.35;
        const sizeScale = this.player.bulletSize / BASE_STATS.player.bulletSize;
        const blastRadius = (58 + level * 6) * sizeScale;
        const damage = Math.floor(this.player.damage * (0.78 + level * 0.18));
        const spreadStep = 0.26;

        for (let i = 0; i < volleyCount; i++) {
            let offsetMult = 0;
            if (i > 0) {
                offsetMult = Math.ceil(i / 2);
                if (i % 2 === 0) offsetMult *= -1;
            }
            const angle = baseAngle + offsetMult * spreadStep;
            const vx = Math.cos(angle) * missileSpeed;
            const vy = Math.sin(angle) * missileSpeed;

            ctx.spawnSeekerMissile?.(
                this.player.x,
                this.player.y,
                vx,
                vy,
                damage,
                blastRadius
            );
        }

        soundManager.play('missile', 'sfx', 0.3);
        const hasteRatio = this.player.attackSpeed / BASE_STATS.player.attackSpeed;
        this.cooldown = Math.max(28, (88 - level * 5) * hasteRatio);
    }
}
