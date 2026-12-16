import { Weapon, BulletSpawner, WeaponContext } from './Weapon';
import { IPlayer, IEnemy } from '../types';
import { SpatialHash } from '../SpatialHash';
import { MainGun } from './MainGun';
import { IonOrbs } from './IonOrbs';
import { RepulsionField } from './RepulsionField';

export class WeaponManager {
    weapons: Weapon[] = [];
    mainGun: MainGun;
    ionOrbs: IonOrbs;
    repulsionField: RepulsionField;
    private readonly contextScratch: WeaponContext;

    constructor(player: IPlayer) {
        this.mainGun = new MainGun(player);
        this.ionOrbs = new IonOrbs(player);
        this.repulsionField = new RepulsionField(player);

        this.weapons = [this.mainGun, this.ionOrbs, this.repulsionField];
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
        spawnBullet: BulletSpawner
    ): void {
        const ctx = this.contextScratch;
        ctx.delta = delta;
        ctx.spatialHash = spatialHash;
        ctx.frameCount = frameCount;
        ctx.worldWidth = worldWidth;
        ctx.worldHeight = worldHeight;
        ctx.spawnBullet = spawnBullet;

        for (let i = 0; i < this.weapons.length; i++) {
            this.weapons[i].update(ctx);
        }
    }
}
