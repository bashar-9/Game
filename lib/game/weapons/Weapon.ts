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

export type LightningArcSpawner = (
    points: Array<{ x: number; y: number }>,
    color: string
) => void;

export type SeekerMissileSpawner = (
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    blastRadius: number
) => void;

export interface WeaponContext {
    delta: number;
    spatialHash: SpatialHash<IEnemy>;
    frameCount: number;
    worldWidth: number;
    worldHeight: number;
    spawnBullet: BulletSpawner;
    spawnLightningArc?: LightningArcSpawner;
    spawnSeekerMissile?: SeekerMissileSpawner;
}

export interface Weapon {
    update(ctx: WeaponContext): void;
}
