import { Weapon, BulletSpawner, LightningArcSpawner, SeekerMissileSpawner, WeaponContext } from './Weapon';
import { IPlayer, IEnemy } from '../types';
import { SpatialHash } from '../SpatialHash';
import { MainGun } from './MainGun';
import { IonOrbs } from './IonOrbs';
import { RepulsionField } from './RepulsionField';
import { ArcCoil } from './ArcCoil';
import { NovaMissiles } from './NovaMissiles';

export class WeaponManager {
    weapons: Weapon[] = [];
    mainGun: MainGun;
    ionOrbs: IonOrbs;
    repulsionField: RepulsionField;
    arcCoil: ArcCoil;
    novaMissiles: NovaMissiles;
    private readonly contextScratch: WeaponContext;

    constructor(player: IPlayer) {
        this.mainGun = new MainGun(player);
        this.ionOrbs = new IonOrbs(player);
        this.repulsionField = new RepulsionField(player);
        this.arcCoil = new ArcCoil(player);
        this.novaMissiles = new NovaMissiles(player);

        this.weapons = [
            this.mainGun,
            this.ionOrbs,
            this.repulsionField,
            this.arcCoil,
            this.novaMissiles
        ];
        this.contextScratch = {
            delta: 1,
            spatialHash: new SpatialHash<IEnemy>(96, 256, 256, 4),
            frameCount: 0,
            worldWidth: 2560,
            worldHeight: 2560,
            spawnBullet: () => { /* overwritten per update */ }
        };
    }

    update(
        delta: number,
        spatialHash: SpatialHash<IEnemy>,
        frameCount: number,
        worldWidth: number,
        worldHeight: number,
        spawnBullet: BulletSpawner,
        spawnLightningArc?: LightningArcSpawner,
        spawnSeekerMissile?: SeekerMissileSpawner
    ): void {
        const ctx = this.contextScratch;
        ctx.delta = delta;
        ctx.spatialHash = spatialHash;
        ctx.frameCount = frameCount;
        ctx.worldWidth = worldWidth;
        ctx.worldHeight = worldHeight;
        ctx.spawnBullet = spawnBullet;
        ctx.spawnLightningArc = spawnLightningArc;
        ctx.spawnSeekerMissile = spawnSeekerMissile;

        for (let i = 0; i < this.weapons.length; i++) {
            this.weapons[i].update(ctx);
        }
    }
}
