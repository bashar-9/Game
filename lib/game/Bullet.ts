import { IEnemy } from './types';
import { SpatialHash } from './SpatialHash';
import { Wall, getWallAtPoint } from '../maps';
import { soundManager } from './SoundManager';

export class Bullet {
    x!: number;
    y!: number;
    prevX!: number;
    prevY!: number;
    vx!: number;
    vy!: number;
    damage!: number;
    pierce!: number;
    radius!: number;
    life!: number;
    isCrit!: boolean;
    readonly hitIds: number[] = [];

    private static readonly queryScratch: IEnemy[] = [];

    constructor(
        x: number = 0,
        y: number = 0,
        vx: number = 0,
        vy: number = 0,
        damage: number = 0,
        pierce: number = 1,
        size: number = 5,
        isCrit: boolean = false
    ) {
        this.reset(x, y, vx, vy, damage, pierce, size, isCrit);
    }

    reset(
        x: number,
        y: number,
        vx: number,
        vy: number,
        damage: number,
        pierce: number,
        size: number,
        isCrit: boolean
    ): void {
        this.x = x;
        this.y = y;
        this.prevX = x;
        this.prevY = y;
        this.vx = vx;
        this.vy = vy;
        this.damage = damage;
        this.pierce = pierce;
        this.radius = size;
        this.life = 100;
        this.isCrit = isCrit;
        this.hitIds.length = 0;
    }

    snapshot(): void {
        this.prevX = this.x;
        this.prevY = this.y;
    }

    update(
        spatialHash: SpatialHash<IEnemy>,
        spawnParticles: (x: number, y: number, count: number, color: string) => void,
        walls: Wall[],
        delta: number = 1
    ): void {
        this.x += this.vx * delta;
        this.y += this.vy * delta;
        this.life -= delta;

        if (walls.length > 0 && getWallAtPoint(this.x, this.y, walls, true)) {
            spawnParticles(this.x, this.y, 2, '#94a3b8');
            this.life = 0;
            return;
        }

        const count = spatialHash.queryInto(this.x, this.y, this.radius, Bullet.queryScratch);
        for (let i = 0; i < count; i++) {
            const e = Bullet.queryScratch[i];
            if (e.hp <= 0) continue;

            let alreadyHit = false;
            for (let k = 0; k < this.hitIds.length; k++) {
                if (this.hitIds[k] === e.uid) {
                    alreadyHit = true;
                    break;
                }
            }
            if (alreadyHit) continue;

            const dx = this.x - e.x;
            const dy = this.y - e.y;
            const radSum = this.radius + e.radius;
            if (dx * dx + dy * dy < radSum * radSum) {
                e.takeHit(this.damage, this.isCrit);
                const mass = e.mass || 1;
                e.pushX += (this.vx * 0.1) / mass;
                e.pushY += (this.vy * 0.1) / mass;
                this.hitIds.push(e.uid);
                this.pierce--;

                const particleColor = this.isCrit ? '#ffb703' : '#ffffff';
                spawnParticles(this.x, this.y, 2, particleColor);
                if (this.isCrit) {
                    soundManager.play('crit', 'sfx', 0.14, false, 0.08);
                }

                if (this.pierce <= 0) {
                    this.life = 0;
                    break;
                }
            }
        }
    }
}
