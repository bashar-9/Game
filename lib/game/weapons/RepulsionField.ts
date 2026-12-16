import { Weapon, WeaponContext } from './Weapon';
import { IPlayer, IEnemy } from '../types';
import { BASE_STATS, CONFIG } from '../../config';

export class RepulsionField implements Weapon {
    player: IPlayer;
    private readonly queryScratch: IEnemy[] = [];

    constructor(player: IPlayer) {
        this.player = player;
    }

    update(ctx: WeaponContext): void {
        if (this.player.repulsionLevel <= 0) return;

        const { delta, spatialHash, frameCount } = ctx;
        const stats = BASE_STATS.player;
        const levelCapArea = Math.min(this.player.repulsionLevel, 8);
        const radiusGrowth = levelCapArea * 20;
        const sizeBonus = (this.player.bulletSize || 0) * 4;
        const baseRange = CONFIG.IS_MOBILE ? stats.repulsionBaseRangeMobile : stats.repulsionBaseRange;
        const range = baseRange + radiusGrowth + sizeBonus;

        const forceMult = 0.5 + this.player.repulsionLevel * 0.05;
        const forceBase = stats.repulsionForce * forceMult;
        const hpBonusDamage = Math.floor(this.player.maxHp * 0.05);

        const tickRate = Math.max(5, Math.floor(15 / (1 + this.player.regen * 0.05)));
        const shouldDamage = frameCount % tickRate === 0;
        const baseDmg = this.player.damage * (0.40 + this.player.repulsionLevel * 0.10);
        const totalDmg = Math.max(1, Math.floor(baseDmg + hpBonusDamage));

        const count = spatialHash.queryInto(this.player.x, this.player.y, range, this.queryScratch);
        for (let i = 0; i < count; i++) {
            const e = this.queryScratch[i];
            if (e.hp <= 0) continue;

            const dx = e.x - this.player.x;
            const dy = e.y - this.player.y;
            const distSq = dx * dx + dy * dy;
            const hitRad = range + e.radius;

            if (distSq < hitRad * hitRad) {
                const dist = Math.sqrt(distSq);
                if (dist > 0.001) {
                    const nx = dx / dist;
                    const ny = dy / dist;
                    const effectiveForce = (forceBase / e.mass) * delta;
                    e.pushX += nx * effectiveForce;
                    e.pushY += ny * effectiveForce;
                }

                if (shouldDamage) {
                    e.takeHit(totalDmg);
                    if (Math.random() > 0.7) {
                        this.player.callbacks.onCreateParticles(e.x, e.y, 1, '#ff5e3a');
                    }
                }
            }
        }
    }
}
