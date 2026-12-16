import { ObjectPool } from '../ObjectPool';
import { Enemy, EnemyBulletSpawner } from './Enemy';
import { DifficultyMode, IPlayer } from '../types';
import { SpatialHash } from '../SpatialHash';
import { BASE_STATS } from '../../config';
import { EnemyType } from './types';
import { Camera } from '../Camera';
import { DifficultyManager, DirectorTickResult } from '../managers/DifficultyManager';
import { Wall, isPositionClearOfWalls, resolveWallCollisionsInPlace } from '../../maps';

export class EnemyManager {
    enemies: Enemy[] = [];
    enemyPool: ObjectPool<Enemy>;
    spatialHash: SpatialHash<Enemy>;
    activeBoss: Enemy | null = null;

    gameTime: number = 0;
    difficulty: number = 1;
    diffMode: DifficultyMode = 'easy';
    worldWidth: number;
    worldHeight: number;

    private readonly spawnScratch: Enemy[] = [];
    private readonly spawnCoordScratch: { x: number; y: number } = { x: 0, y: 0 };
    private readonly validSidesScratch: number[] = [];

    // Event callbacks wired by Engine
    onEnemyDeath: (enemy: Enemy, player: IPlayer) => void = () => { };
    onEnemyHit: (x: number, y: number, amount: number, isCrit: boolean) => void = () => { };
    onSpawnEnemyBullet: EnemyBulletSpawner = () => { };
    onEliteSpawn: (enemy: Enemy) => void = () => { };
    onBossSpawn: (enemy: Enemy) => void = () => { };

    constructor(
        worldWidth: number,
        worldHeight: number,
        diffMode: DifficultyMode,
        spatialHash: SpatialHash<Enemy>
    ) {
        this.worldWidth = worldWidth;
        this.worldHeight = worldHeight;
        this.diffMode = diffMode;
        this.spatialHash = spatialHash;

        this.enemyPool = new ObjectPool<Enemy>(
            () => new Enemy('basic', 0, 0, 1, diffMode, 0, false),
            () => { /* Reset handled immediately after acquire */ }
        );
        this.enemyPool.prewarm(64);
    }

    snapshotAll(): void {
        for (let i = 0; i < this.enemies.length; i++) {
            this.enemies[i].snapshot();
        }
    }

    spawnAt(
        type: EnemyType,
        x: number,
        y: number,
        playerLevel: number,
        gameTime: number,
        isElite: boolean = false
    ): Enemy {
        const enemy = this.enemyPool.acquire();
        enemy.onHitCallback = this.onEnemyHit;
        enemy.reset(type, x, y, playerLevel, this.diffMode, gameTime, isElite);
        this.enemies.push(enemy);
        this.spatialHash.add(enemy);
        if (type === 'boss') {
            this.activeBoss = enemy;
        }
        return enemy;
    }

    private pickViewportRingSpawn(
        camera: Camera,
        radius: number,
        walls: Wall[],
        playerX: number,
        playerY: number,
        checkCrowd: boolean
    ): { x: number; y: number } {
        const minBound = 48;
        const maxBoundX = Math.max(minBound + 1, this.worldWidth - 48);
        const maxBoundY = Math.max(minBound + 1, this.worldHeight - 48);
        const vw = camera.viewWorldWidth;
        const vh = camera.viewWorldHeight;

        this.validSidesScratch.length = 0;
        if (camera.y - 70 >= minBound) this.validSidesScratch.push(0); // top
        if (camera.x + vw + 70 <= maxBoundX) this.validSidesScratch.push(1); // right
        if (camera.y + vh + 70 <= maxBoundY) this.validSidesScratch.push(2); // bottom
        if (camera.x - 70 >= minBound) this.validSidesScratch.push(3); // left

        const minSafeDist = Math.min(240, Math.min(vw, vh) * 0.4);
        const minSafeDistSq = minSafeDist * minSafeDist;

        for (let attempt = 0; attempt < 12; attempt++) {
            const margin = 70 + Math.random() * 90;
            let sx: number;
            let sy: number;

            if (this.validSidesScratch.length > 0) {
                const side = this.validSidesScratch[Math.floor(Math.random() * this.validSidesScratch.length)];
                if (side === 0) {
                    sx = camera.x - margin + Math.random() * (vw + margin * 2);
                    sy = camera.y - margin;
                } else if (side === 1) {
                    sx = camera.x + vw + margin;
                    sy = camera.y - margin + Math.random() * (vh + margin * 2);
                } else if (side === 2) {
                    sx = camera.x - margin + Math.random() * (vw + margin * 2);
                    sy = camera.y + vh + margin;
                } else {
                    sx = camera.x - margin;
                    sy = camera.y - margin + Math.random() * (vh + margin * 2);
                }
            } else {
                const angle = Math.random() * Math.PI * 2;
                const dist = Math.max(360, Math.hypot(vw, vh) * 0.55);
                sx = playerX + Math.cos(angle) * dist;
                sy = playerY + Math.sin(angle) * dist;
            }

            if (sx < minBound) sx = minBound;
            else if (sx > maxBoundX) sx = maxBoundX;
            if (sy < minBound) sy = minBound;
            else if (sy > maxBoundY) sy = maxBoundY;

            const dx = sx - playerX;
            const dy = sy - playerY;
            if (dx * dx + dy * dy < minSafeDistSq) continue;

            if (!isPositionClearOfWalls(sx, sy, radius + 4, walls)) continue;

            if (checkCrowd && attempt < 8) {
                const nearby = this.spatialHash.queryInto(sx, sy, 75, this.spawnScratch);
                if (nearby >= 3) continue;
            }

            this.spawnCoordScratch.x = sx;
            this.spawnCoordScratch.y = sy;
            return this.spawnCoordScratch;
        }

        // Fallback: safe point farthest from player
        const fallbackX = playerX < this.worldWidth * 0.5 ? maxBoundX - 64 : minBound + 64;
        const fallbackY = playerY < this.worldHeight * 0.5 ? maxBoundY - 64 : minBound + 64;
        this.spawnCoordScratch.x = fallbackX;
        this.spawnCoordScratch.y = fallbackY;
        resolveWallCollisionsInPlace(this.spawnCoordScratch, radius + 4, walls);
        return this.spawnCoordScratch;
    }

    spawnDirector(
        playerLevel: number,
        gameTime: number,
        difficultyManager: DifficultyManager,
        directorTick: DirectorTickResult,
        camera: Camera,
        walls: Wall[],
        playerX: number,
        playerY: number
    ): void {
        if (directorTick.spawnBoss && !this.activeBoss) {
            const bossRadius = BASE_STATS.enemies.boss.radius;
            const pos = this.pickViewportRingSpawn(camera, bossRadius, walls, playerX, playerY, false);
            const boss = this.spawnAt('boss', pos.x, pos.y, playerLevel, gameTime, false);
            this.onBossSpawn(boss);
        }

        if (directorTick.spawnElite) {
            const eliteType = difficultyManager.pickEliteType(gameTime);
            const eliteRadius = BASE_STATS.enemies[eliteType].radius * 1.25;
            const pos = this.pickViewportRingSpawn(camera, eliteRadius, walls, playerX, playerY, false);
            const elite = this.spawnAt(eliteType, pos.x, pos.y, playerLevel, gameTime, true);
            this.onEliteSpawn(elite);
        }

        const maxEnemies = difficultyManager.getMaxEnemies(gameTime);
        let spawnsThisTick = 0;

        while (
            this.enemies.length < maxEnemies &&
            difficultyManager.credits >= 0.6 &&
            spawnsThisTick < 4
        ) {
            let type = difficultyManager.pickEnemyType(gameTime);
            let cost = difficultyManager.getEnemyCreditCost(type);

            if (difficultyManager.credits < cost) {
                if (difficultyManager.credits >= 1.0) {
                    type = 'basic';
                    cost = 1.0;
                } else if (difficultyManager.credits >= 0.6) {
                    type = 'swarm';
                    cost = 0.6;
                } else {
                    break;
                }
            }

            difficultyManager.credits -= cost;
            const radius = BASE_STATS.enemies[type].radius;
            const pos = this.pickViewportRingSpawn(camera, radius, walls, playerX, playerY, true);
            this.spawnAt(type, pos.x, pos.y, playerLevel, gameTime, false);
            spawnsThisTick++;
        }
    }

    updateEnemies(
        delta: number,
        player: IPlayer,
        gameTime: number,
        difficulty: number,
        walls: Wall[],
        perimeterThickness: number = 32
    ): void {
        this.gameTime = gameTime;
        this.difficulty = difficulty;

        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (e.hp <= 0) continue;
            e.update(
                player,
                this.spatialHash,
                delta,
                walls,
                this.worldWidth,
                this.worldHeight,
                this.onSpawnEnemyBullet,
                perimeterThickness
            );
        }
    }

    processDeaths(player: IPlayer, gameTime: number, walls: Wall[]): void {
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (e.hp <= 0) {
                if (e === this.activeBoss) {
                    this.activeBoss = null;
                }
                const wasSplitter = e.type === 'splitter';
                const ex = e.x;
                const ey = e.y;
                const er = e.radius;

                this.onEnemyDeath(e, player);

                // Swap-and-pop removal
                const last = this.enemies.length - 1;
                if (i !== last) {
                    this.enemies[i] = this.enemies[last];
                }
                this.enemies.pop();
                this.enemyPool.release(e);

                // Splitter bursts into 3 fast swarm drones
                if (wasSplitter) {
                    const swarmRadius = BASE_STATS.enemies.swarm.radius;
                    for (let s = 0; s < 3; s++) {
                        const angle = (s * Math.PI * 2) / 3 + 0.4;
                        let sx = ex + Math.cos(angle) * (er + 10);
                        let sy = ey + Math.sin(angle) * (er + 10);
                        sx = Math.max(48, Math.min(this.worldWidth - 48, sx));
                        sy = Math.max(48, Math.min(this.worldHeight - 48, sy));
                        this.spawnCoordScratch.x = sx;
                        this.spawnCoordScratch.y = sy;
                        if (walls.length > 0) {
                            resolveWallCollisionsInPlace(this.spawnCoordScratch, swarmRadius, walls);
                        }
                        this.spawnAt(
                            'swarm',
                            this.spawnCoordScratch.x,
                            this.spawnCoordScratch.y,
                            player.level,
                            gameTime,
                            false
                        );
                    }
                }
            }
        }
    }

    setDifficulty(diff: number): void {
        this.difficulty = diff;
    }
}
