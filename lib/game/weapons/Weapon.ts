import { IEnemy } from '../types';
import { SpatialHash } from '../SpatialHash';

export type BulletSpawner = (
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    pierce: number,
    size: number,
    isCrit: boolean
) => void;

export interface WeaponContext {
    delta: number;
    spatialHash: SpatialHash<IEnemy>;
    frameCount: number;
    worldWidth: number;
    worldHeight: number;
    spawnBullet: BulletSpawner;
}

export interface Weapon {
    update(ctx: WeaponContext): void;
}
