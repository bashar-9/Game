import { Weapon, WeaponContext } from './Weapon';
import { IPlayer, IEnemy } from '../types';
import { BASE_STATS } from '../../config';
import { soundManager } from '../SoundManager';

export class ArcCoil implements Weapon {
    player: IPlayer;
    cooldown: number = 0;

    private readonly queryScratch: IEnemy[] = [];
    private readonly visitedIds: Set<number> = new Set();
    private readonly arcPointsScratch: Array<{ x: number; y: number }> = [];

    constructor(player: IPlayer) {
        this.player = player;
        for (let i = 0; i < 24; i++) {
            this.arcPointsScratch.push({ x: 0, y: 0 });
        }
    }

    update(ctx: WeaponContext): void {
        const level = this.player.arcCoilLevel ?? 0;
        if (level <= 0) return;

        if (this.cooldown > 0) {
            this.cooldown -= ctx.delta;
            return;
        }

        const range = 360 + level * 22;
        const firstTarget = ctx.spatialHash.findNearest(this.player.x, this.player.y, range, (e) => e.hp > 0);
        if (!firstTarget) return;

        const maxChains = 3 + level + Math.floor((this.player.projectileCount - 1) / 2);
        const jumpRadius = 210 + level * 12;
        const effectiveCrit = Math.min(0.95, this.player.critChance + (this.player.comboCritBonus ?? 0));
        const baseDmg = this.player.damage * (0.45 + level * 0.11);

        this.visitedIds.clear();
        let pointCount = 0;
        const setPoint = (idx: number, x: number, y: number) => {
            if (idx >= this.arcPointsScratch.length) {
                this.arcPointsScratch.push({ x, y });
            } else {
                this.arcPointsScratch[idx].x = x;
                this.arcPointsScratch[idx].y = y;
            }
        };

        setPoint(pointCount++, this.player.x, this.player.y);

        let currX = this.player.x;
        let currY = this.player.y;
        let currentTarget: IEnemy | null = firstTarget;
        let chains = 0;

        while (currentTarget && chains < maxChains) {
            this.visitedIds.add(currentTarget.uid);

            const isCrit = Math.random() < effectiveCrit;
            const dmg = isCrit
                ? Math.floor(baseDmg * this.player.critMultiplier)
                : Math.floor(baseDmg);
            currentTarget.takeHit(dmg, isCrit);
            this.player.callbacks.onCreateParticles(currentTarget.x, currentTarget.y, 3, isCrit ? '#ffb703' : '#00f5d4');

            // Jagged midpoint + target point
            const midX = (currX + currentTarget.x) * 0.5 + (Math.random() - 0.5) * 24;
            const midY = (currY + currentTarget.y) * 0.5 + (Math.random() - 0.5) * 24;
            setPoint(pointCount++, midX, midY);
            setPoint(pointCount++, currentTarget.x, currentTarget.y);

            currX = currentTarget.x;
            currY = currentTarget.y;
            chains++;

            // Find next closest unvisited enemy
            const count = ctx.spatialHash.queryInto(currX, currY, jumpRadius, this.queryScratch);
            let nextTarget: IEnemy | null = null;
            let minDistSq = jumpRadius * jumpRadius;

            for (let i = 0; i < count; i++) {
                const cand = this.queryScratch[i];
                if (cand.hp <= 0 || this.visitedIds.has(cand.uid)) continue;
                const dx = cand.x - currX;
                const dy = cand.y - currY;
                const dSq = dx * dx + dy * dy;
                if (dSq < minDistSq) {
                    minDistSq = dSq;
                    nextTarget = cand;
                }
            }
            currentTarget = nextTarget;
        }

        if (chains > 0) {
            if (ctx.spawnLightningArc) {
                const pts = this.arcPointsScratch.slice(0, pointCount);
                ctx.spawnLightningArc(pts, level >= 5 ? '#38bdf8' : '#00f5d4');
            }
            soundManager.play('lightning', 'sfx', 0.35);

            const hasteRatio = this.player.attackSpeed / BASE_STATS.player.attackSpeed;
            this.cooldown = Math.max(22, (68 - level * 4) * hasteRatio);
        }
    }
}
