import { POWERUP_DURATIONS, UPGRADES_LIST, resetUpgrades } from '../config';
import { Player } from './Player';
import { Enemy } from './enemies/Enemy';
import { EnemyManager } from './enemies/EnemyManager';
import { Bullet } from './Bullet';
import { Pickup, PickupType } from './Pickup';
import { Particle } from './Particle';
import {
    BannerType,
    DamageNumber,
    DevConfig,
    DifficultyMode,
    EnemyBullet,
    PowerupKind,
    StarPoint
} from './types';
import { useGameStore } from '../../store/useGameStore';
import { usePowerUpProgressionStore } from '../../store/PowerUpProgressionStore';
import { InputManager } from './InputManager';
import { ObjectPool } from './ObjectPool';
import { soundManager } from './SoundManager';
import { spriteManager } from './AssetCache';
import { Camera } from './Camera';
import { MapConfig, getWallAtPoint, MAPS_BY_DIFFICULTY, resolveWallCollisionsInPlace } from '../maps';
import { SpatialHash } from './SpatialHash';
import { TimeManager } from './managers/TimeManager';
import { DifficultyManager } from './managers/DifficultyManager';
import { ScoreManager } from './managers/ScoreManager';
import { RenderSystem } from './rendering/RenderSystem';

export class Engine {
    ctx: CanvasRenderingContext2D;
    canvas: HTMLCanvasElement;
    width: number = 0;
    height: number = 0;
    dpr: number = 1;

    player: Player;
    bullets: Bullet[] = [];
    enemyBullets: EnemyBullet[] = [];
    pickups: Pickup[] = [];
    particles: Particle[] = [];
    damageNumbers: DamageNumber[] = [];

    // Object Pools
    bulletPool: ObjectPool<Bullet>;
    enemyBulletPool: ObjectPool<EnemyBullet>;
    pickupPool: ObjectPool<Pickup>;
    particlePool: ObjectPool<Particle>;
    private readonly damagePool: DamageNumber[] = [];

    enemyManager: EnemyManager;
    timeManager: TimeManager;
    difficultyManager: DifficultyManager;
    scoreManager: ScoreManager;
    renderSystem: RenderSystem;
    inputManager: InputManager;

    animationId: number = 0;
    private isDestroyed: boolean = false;

    // Camera and Map System
    camera: Camera;
    currentMap: MapConfig;
    worldWidth: number = 2560;
    worldHeight: number = 2560;

    stars: StarPoint[] = [];
    spatialHash: SpatialHash<Enemy>;

    // Performance & Banner Tracking
    private lastRafTime: number = 0;
    private smoothFps: number = 60;
    private smoothFrameMs: number = 16.7;
    private smoothSimMs: number = 0;
    private bannerTimer: number = 0;

    // Bound handlers & callbacks (zero per-frame closures)
    private readonly handleResize = (): void => {
        this.resize();
    };

    private readonly handleVisibilityChange = (): void => {
        this.timeManager.resetClock();
        this.lastRafTime = performance.now();
    };

    private readonly spawnBulletBound = (
        x: number,
        y: number,
        vx: number,
        vy: number,
        damage: number,
        pierce: number,
        size: number,
        isCrit: boolean
    ): void => {
        const b = this.bulletPool.acquire();
        b.reset(x, y, vx, vy, damage, pierce, size, isCrit);
        this.bullets.push(b);
    };

    private readonly spawnParticlesBound = (
        x: number,
        y: number,
        count: number,
        color: string
    ): void => {
        this.spawnParticles(x, y, count, color);
    };

    constructor(
        canvas: HTMLCanvasElement,
        diffMode: DifficultyMode = 'easy',
        initialConfig?: DevConfig | null
    ) {
        resetUpgrades();

        const activeDiff = initialConfig?.difficulty ?? diffMode;

        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false })!;

        this.timeManager = new TimeManager();
        this.difficultyManager = new DifficultyManager(activeDiff);
        this.scoreManager = new ScoreManager();
        this.inputManager = new InputManager(canvas);

        // Initialize Map and World Bounds
        this.currentMap = MAPS_BY_DIFFICULTY[activeDiff];
        this.worldWidth = this.currentMap.width;
        this.worldHeight = this.currentMap.height;

        // Zero-allocation Spatial Hash (96px grid)
        this.spatialHash = new SpatialHash<Enemy>(96, this.worldWidth, this.worldHeight, 1024);

        // Initialize Pools
        this.bulletPool = new ObjectPool<Bullet>(
            () => new Bullet(0, 0, 0, 0, 0, 1, 5, false),
            () => { /* Reset called explicitly */ }
        );
        this.bulletPool.prewarm(128);

        this.enemyBulletPool = new ObjectPool<EnemyBullet>(
            () => ({
                x: 0,
                y: 0,
                prevX: 0,
                prevY: 0,
                vx: 0,
                vy: 0,
                radius: 5,
                damage: 10,
                life: 0,
                color: '#70e000'
            }),
            () => { /* Reset called explicitly */ }
        );
        this.enemyBulletPool.prewarm(64);

        this.pickupPool = new ObjectPool<Pickup>(
            () => new Pickup(0, 0, 0, 1, 'xp'),
            () => { /* Reset called explicitly */ }
        );
        this.pickupPool.prewarm(128);

        this.particlePool = new ObjectPool<Particle>(
            () => new Particle(0, 0, '#ffffff'),
            () => { /* Reset called explicitly */ },
            400
        );
        this.particlePool.prewarm(128);

        for (let i = 0; i < 64; i++) {
            this.damagePool.push({
                x: 0,
                y: 0,
                prevX: 0,
                prevY: 0,
                vy: -1,
                amount: 0,
                isCrit: false,
                life: 0,
                maxLife: 0.6
            });
        }

        // Render system + asset preloading
        this.renderSystem = new RenderSystem(this.currentMap);
        void spriteManager.preloadAll();

        // Enemy Manager
        this.enemyManager = new EnemyManager(this.worldWidth, this.worldHeight, activeDiff, this.spatialHash);
        this.enemyManager.onEnemyHit = (x, y, amount, isCrit) => {
            this.spawnDamageNumber(x, y, amount, isCrit);
        };
        this.enemyManager.onSpawnEnemyBullet = (x, y, vx, vy, radius, damage, color) => {
            this.spawnEnemyBullet(x, y, vx, vy, radius, damage, color);
        };
        this.enemyManager.onEliteSpawn = () => {
            soundManager.play('boss_warning', 'sfx', 0.75);
            this.showBanner('ELITE SIGNATURE DETECTED', 'elite', 3.0);
        };
        this.enemyManager.onBossSpawn = () => {
            soundManager.play('boss_warning', 'sfx', 0.9);
            soundManager.setBossIntensity(true);
            this.showBanner('WARNING // KERNEL GUARDIAN', 'boss', 3.8);
        };
        this.enemyManager.onEnemyDeath = (e, player) => {
            const pointReward = e.type === 'boss' ? 50 : e.isElite ? 10 : 1;
            const currentKills = this.scoreManager.addKill(pointReward);

            if (e.type === 'boss') {
                soundManager.setBossIntensity(false);
                soundManager.playExplosion(1.6);
                this.timeManager.triggerHitStop(0.045);
                this.camera.addTrauma(0.65);
                this.difficultyManager.onBossDefeated();
                this.showBanner('KERNEL GUARDIAN PURGED // BREATHER 10S', 'info', 3.5);

                // Massive XP fountain + guaranteed powerup
                for (let k = 0; k < 18; k++) {
                    const angle = (k * Math.PI * 2) / 18;
                    const dist = 16 + (k % 3) * 22;
                    const gx = Math.max(48, Math.min(this.worldWidth - 48, e.x + Math.cos(angle) * dist));
                    const gy = Math.max(48, Math.min(this.worldHeight - 48, e.y + Math.sin(angle) * dist));
                    this.spawnPickup(gx, gy, Math.max(12, Math.floor(e.xpValue / 12)), k % 2 === 0 ? 3 : 2, 'xp');
                }
                this.spawnPickup(e.x, e.y, 0, 1, 'powerup', this.scoreManager.getPowerupType());
                this.spawnParticles(e.x, e.y, 32, '#ff2a6d');
                this.spawnParticles(e.x, e.y, 18, '#ffb703');
                return;
            }

            if (e.isElite) {
                soundManager.playExplosion(1.2);
                this.timeManager.triggerHitStop(0.03);
                this.camera.addTrauma(0.35);

                for (let k = 0; k < 4; k++) {
                    const angle = (k * Math.PI) / 2;
                    const gx = Math.max(48, Math.min(this.worldWidth - 48, e.x + Math.cos(angle) * 18));
                    const gy = Math.max(48, Math.min(this.worldHeight - 48, e.y + Math.sin(angle) * 18));
                    this.spawnPickup(gx, gy, Math.max(5, Math.floor(e.xpValue / 4)), k === 0 ? 3 : 2, 'xp');
                }
                this.spawnPickup(e.x, e.y, 0, 1, 'powerup', this.scoreManager.getPowerupType());
                this.spawnParticles(e.x, e.y, 18, '#ffb703');
                return;
            }

            const multiplier = this.scoreManager.getGemMultiplier(player.level);
            const tier = multiplier >= 4 ? 3 : multiplier >= 2 ? 2 : 1;
            this.spawnPickup(e.x, e.y, e.xpValue * multiplier, tier, 'xp');

            if (e.killedByShield) {
                this.spawnParticles(e.x, e.y, 8, '#ffb703');
            }

            soundManager.playExplosion(e.type === 'tank' ? 1.1 : 0.75);

            if (this.scoreManager.shouldDropPowerup(currentKills)) {
                this.spawnPickup(e.x, e.y, 0, 1, 'powerup', this.scoreManager.getPowerupType());
            }
        };

        // Initialize viewport & camera
        this.resize();
        this.camera = new Camera(this.width, this.height);

        // Initialize Player
        this.player = new Player(this.worldWidth, this.worldHeight, activeDiff, {
            onUpdateStats: (hp, maxHp, xp, xpToNext, level, damage) => {
                const store = useGameStore.getState();
                store.setHp(hp, maxHp);
                store.setXp(xp, xpToNext, level);
                store.setDamage(damage);
            },
            onUpdateActivePowerups: (active, maxDurations) => {
                useGameStore.getState().setActivePowerups(active, maxDurations);
            },
            onLevelUp: () => {
                this.syncHud();
                this.pauseGame();
                useGameStore.getState().setUpgradeMenu(true);
                soundManager.play('level_up', 'sfx', 0.7);
            },
            onGameOver: () => {
                this.endGame();
            },
            onCreateParticles: (x, y, count, color) => {
                this.spawnParticles(x, y, count, color);
            },
            onPlayerDamaged: () => {
                this.camera.addTrauma(0.35);
            }
        });

        this.camera.snapTo(this.player.x, this.player.y, this.worldWidth, this.worldHeight);
        this.initStars();

        // Apply optional DevConfig cleanly (no window.__DEV_CONFIG__)
        if (initialConfig) {
            this.applyInitialConfig(initialConfig);
        }

        this.bindEvents();
        this.syncHud();

        // Audio Init
        void soundManager.preload().then(() => {
            if (!this.isDestroyed) {
                soundManager.playBGM(0.5);
            }
        });

        this.startLoop();
    }

    private applyInitialConfig(devConfig: DevConfig): void {
        if (devConfig.level && devConfig.level > 1) {
            for (let i = 1; i < devConfig.level; i++) {
                this.player.level++;
                this.player.xpToNext = Math.floor(this.player.xpToNext * 1.19) + 35;
                this.player.hp = Math.min(this.player.hp + this.player.maxHp * 0.3, this.player.maxHp);
            }
        }

        if (devConfig.upgrades) {
            for (const [id, rawCount] of Object.entries(devConfig.upgrades)) {
                const upgrade = UPGRADES_LIST.find((u) => u.id === id);
                if (!upgrade) continue;
                const count = Number(rawCount) || 0;
                for (let i = 0; i < count; i++) {
                    if (upgrade.evoName) {
                        if (upgrade.id === 'repulsion') {
                            if (upgrade.count + 1 === 5 && upgrade.evoApply) upgrade.evoApply(this.player);
                            else upgrade.apply(this.player);
                        } else {
                            if ((upgrade.count + 1) % 5 === 0 && upgrade.evoApply) upgrade.evoApply(this.player);
                            else upgrade.apply(this.player);
                        }
                    } else {
                        upgrade.apply(this.player);
                    }
                    upgrade.count++;
                }
            }
        }

        this.player.recalculateStats();
        this.player.syncStats();

        if (devConfig.startTime && devConfig.startTime > 0) {
            const startSec = devConfig.startTime * 60;
            this.timeManager.setTime(startSec);
            this.difficultyManager.syncToStartTime(startSec);
        }

        if (devConfig.powerups) {
            for (const [key, active] of Object.entries(devConfig.powerups)) {
                if (!active) continue;
                if (key === 'double_stats' || key === 'invulnerability' || key === 'magnet') {
                    const duration = POWERUP_DURATIONS[key] || 900;
                    this.player.applyPowerup(key, duration);
                }
            }
        }
    }

    private initStars(): void {
        this.stars.length = 0;
        const starCount = Math.min(480, Math.floor((this.worldWidth * this.worldHeight) / 11000));
        const palette = this.currentMap.theme.isDatacenter
            ? ['#e0fbfc', '#00f5d4', '#38bdf8', '#ffffff']
            : this.currentMap.theme.isVoid
                ? ['#ffe5ec', '#ff2a6d', '#ffb703', '#ffffff']
                : ['#ffffff', '#fde68a', '#94a3b8', '#00f5d4'];

        for (let i = 0; i < starCount; i++) {
            this.stars.push({
                x: Math.random() * this.worldWidth,
                y: Math.random() * this.worldHeight,
                size: Math.random() < 0.22 ? 2 : 1,
                alpha: 0.22 + Math.random() * 0.65,
                parallax: 0.15 + Math.random() * 0.35,
                color: palette[i % palette.length]
            });
        }
    }

    private bindEvents(): void {
        window.addEventListener('resize', this.handleResize);
        document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

    resize(): void {
        this.dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.canvas.width = Math.floor(this.width * this.dpr);
        this.canvas.height = Math.floor(this.height * this.dpr);

        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.ctx.imageSmoothingEnabled = false;

        if (this.camera) {
            this.camera.resize(this.width, this.height);
        }

        if (this.player) {
            this.player.x = Math.min(this.worldWidth - this.player.radius, Math.max(this.player.radius, this.player.x));
            this.player.y = Math.min(this.worldHeight - this.player.radius, Math.max(this.player.radius, this.player.y));
        }

        if (this.enemyManager) {
            this.enemyManager.worldWidth = this.worldWidth;
            this.enemyManager.worldHeight = this.worldHeight;
        }
    }

    private spawnParticles(x: number, y: number, count: number, color: string): void {
        for (let i = 0; i < count; i++) {
            if (this.particles.length >= 400) break;
            const p = this.particlePool.acquire();
            p.reset(x, y, color);
            this.particles.push(p);
        }
    }

    private spawnPickup(
        x: number,
        y: number,
        value: number,
        tier: number = 1,
        type: PickupType = 'xp',
        powerupType?: PowerupKind
    ): void {
        const p = this.pickupPool.acquire();
        p.reset(x, y, value, tier, type, powerupType);
        this.pickups.push(p);
    }

    private spawnEnemyBullet(
        x: number,
        y: number,
        vx: number,
        vy: number,
        radius: number,
        damage: number,
        color: string
    ): void {
        const eb = this.enemyBulletPool.acquire();
        eb.x = x;
        eb.y = y;
        eb.prevX = x;
        eb.prevY = y;
        eb.vx = vx;
        eb.vy = vy;
        eb.radius = radius;
        eb.damage = damage;
        eb.life = 220;
        eb.color = color;
        this.enemyBullets.push(eb);
    }

    private spawnDamageNumber(x: number, y: number, amount: number, isCrit: boolean): void {
        const rounded = Math.max(1, Math.round(amount));
        const jitterX = (Math.random() - 0.5) * 14;
        const spawnX = x + jitterX;
        const spawnY = y;
        const maxLife = isCrit ? 0.8 : 0.6;

        let dn: DamageNumber;
        if (this.damageNumbers.length < 64 && this.damagePool.length > 0) {
            dn = this.damagePool.pop()!;
            this.damageNumbers.push(dn);
        } else {
            // Ring buffer overwrite: pick oldest expiring slot in-place
            let oldestIdx = 0;
            let minLife = Infinity;
            for (let i = 0; i < this.damageNumbers.length; i++) {
                if (this.damageNumbers[i].life < minLife) {
                    minLife = this.damageNumbers[i].life;
                    oldestIdx = i;
                }
            }
            dn = this.damageNumbers[oldestIdx];
        }

        dn.x = spawnX;
        dn.y = spawnY;
        dn.prevX = spawnX;
        dn.prevY = spawnY;
        dn.vy = isCrit ? -1.45 : -1.0;
        dn.amount = rounded;
        dn.isCrit = isCrit;
        dn.life = maxLife;
        dn.maxLife = maxLife;
    }

    private showBanner(text: string, type: BannerType, durationSec: number = 3.0): void {
        this.bannerTimer = durationSec;
        useGameStore.getState().setBanner(text, type);
    }

    startLoop(): void {
        this.timeManager.resetClock();
        this.lastRafTime = performance.now();
        this.draw();
        this.animationId = requestAnimationFrame(this.loop);
    }

    loop = (now: number): void => {
        if (this.isDestroyed) return;

        if (!this.timeManager.isPaused() && !this.timeManager.isGameOver()) {
            const rawDeltaMs = this.lastRafTime > 0 ? Math.min(250, Math.max(0.5, now - this.lastRafTime)) : 16.67;
            this.lastRafTime = now;

            const smoothAlpha = 0.08;
            const instantFps = 1000 / rawDeltaMs;
            this.smoothFrameMs = this.smoothFrameMs * (1 - smoothAlpha) + rawDeltaMs * smoothAlpha;
            this.smoothFps = this.smoothFps * (1 - smoothAlpha) + Math.min(240, instantFps) * smoothAlpha;

            this.timeManager.update(now);

            const simStart = performance.now();
            let substeps = 0;
            while (this.timeManager.shouldUpdateFixed() && substeps < TimeManager.MAX_SUBSTEPS) {
                this.fixedUpdate();
                this.timeManager.consumeFixedStep();
                substeps++;
                if (this.timeManager.isPaused() || this.timeManager.isGameOver()) {
                    break;
                }
            }
            if (substeps >= TimeManager.MAX_SUBSTEPS && this.timeManager.shouldUpdateFixed()) {
                this.timeManager.accumulator = 0;
            }
            const simElapsed = performance.now() - simStart;
            if (substeps > 0) {
                this.smoothSimMs = this.smoothSimMs * (1 - smoothAlpha) + simElapsed * smoothAlpha;
            }

            this.draw();
        } else {
            this.lastRafTime = now;
        }

        this.animationId = requestAnimationFrame(this.loop);
    };

    private snapshotEntities(): void {
        this.camera.snapshot();
        this.player.snapshot();
        this.enemyManager.snapshotAll();

        for (let i = 0; i < this.bullets.length; i++) {
            this.bullets[i].snapshot();
        }
        for (let i = 0; i < this.enemyBullets.length; i++) {
            const eb = this.enemyBullets[i];
            eb.prevX = eb.x;
            eb.prevY = eb.y;
        }
        for (let i = 0; i < this.pickups.length; i++) {
            this.pickups[i].snapshot();
        }
        for (let i = 0; i < this.particles.length; i++) {
            this.particles[i].snapshot();
        }
        for (let i = 0; i < this.damageNumbers.length; i++) {
            const dn = this.damageNumbers[i];
            dn.prevX = dn.x;
            dn.prevY = dn.y;
        }
    }

    private fixedUpdate(): void {
        const delta = 1.0;

        // Trigger pending multi-level-up cleanly before step if XP overflowed
        if (this.player.xp >= this.player.xpToNext) {
            this.player.levelUp();
            return;
        }

        this.snapshotEntities();
        this.timeManager.incrementFrame();

        // Decay HUD banner
        if (this.bannerTimer > 0) {
            this.bannerTimer -= TimeManager.FIXED_DT_SEC;
            if (this.bannerTimer <= 0) {
                this.bannerTimer = 0;
                useGameStore.getState().setBanner(null);
            }
        }

        // Difficulty & Wave Director
        const directorTick = this.difficultyManager.update(this.timeManager.gameTime, TimeManager.FIXED_DT_SEC);
        if (directorTick.waveChanged) {
            soundManager.play('wave_start', 'sfx', 0.65);
            this.showBanner(`WAVE ${directorTick.wave} // ${directorTick.waveName}`, 'wave', 3.0);
        }

        // Spatial hash pre-pass for enemy spawning & separation
        this.spatialHash.clear();
        for (let i = 0; i < this.enemyManager.enemies.length; i++) {
            const e = this.enemyManager.enemies[i];
            if (e.hp > 0) this.spatialHash.add(e);
        }

        // Spawn & update enemies
        this.enemyManager.spawnDirector(
            this.player.level,
            this.timeManager.gameTime,
            this.difficultyManager,
            directorTick,
            this.camera,
            this.currentMap.walls,
            this.player.x,
            this.player.y
        );

        this.enemyManager.updateEnemies(
            delta,
            this.player,
            this.timeManager.gameTime,
            this.difficultyManager.difficulty,
            this.currentMap.walls
        );

        // Rebuild spatial hash at current tick positions for weapons & bullets
        this.spatialHash.clear();
        for (let i = 0; i < this.enemyManager.enemies.length; i++) {
            const e = this.enemyManager.enemies[i];
            if (e.hp > 0) this.spatialHash.add(e);
        }

        // Update player & weapons
        const inputState = this.inputManager.getState();
        this.player.update(
            inputState,
            this.spatialHash,
            this.spawnBulletBound,
            this.timeManager.frames,
            this.worldWidth,
            this.worldHeight,
            delta,
            this.currentMap.walls
        );

        // Hazard zones
        this.processHazards(delta);

        // Player bullets (O(1) swap-and-pop)
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            b.update(this.spatialHash, this.spawnParticlesBound, this.currentMap.walls, delta);

            if (b.life <= 0 || b.x < 0 || b.x > this.worldWidth || b.y < 0 || b.y > this.worldHeight) {
                const last = this.bullets.length - 1;
                if (i !== last) this.bullets[i] = this.bullets[last];
                this.bullets.pop();
                this.bulletPool.release(b);
            }
        }

        // Enemy bullets (O(1) swap-and-pop)
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const eb = this.enemyBullets[i];
            eb.x += eb.vx * delta;
            eb.y += eb.vy * delta;
            eb.life -= delta;

            let dead = eb.life <= 0 || eb.x < 0 || eb.x > this.worldWidth || eb.y < 0 || eb.y > this.worldHeight;
            if (!dead && this.currentMap.walls.length > 0 && getWallAtPoint(eb.x, eb.y, this.currentMap.walls, true)) {
                this.spawnParticles(eb.x, eb.y, 2, eb.color);
                dead = true;
            }
            if (!dead) {
                const dx = eb.x - this.player.x;
                const dy = eb.y - this.player.y;
                const hitRad = eb.radius + this.player.radius;
                if (dx * dx + dy * dy < hitRad * hitRad) {
                    this.player.takeDamage(eb.damage);
                    this.spawnParticles(eb.x, eb.y, 5, eb.color);
                    dead = true;
                }
            }

            if (dead) {
                const last = this.enemyBullets.length - 1;
                if (i !== last) this.enemyBullets[i] = this.enemyBullets[last];
                this.enemyBullets.pop();
                this.enemyBulletPool.release(eb);
            }
        }

        // Process enemy deaths immediately
        this.enemyManager.processDeaths(this.player, this.timeManager.gameTime, this.currentMap.walls);

        // Camera follow + trauma shake decay
        this.camera.follow(this.player.x, this.player.y, this.worldWidth, this.worldHeight, TimeManager.FIXED_DT_SEC);

        // Periodic XP gem auto-merge when crowded
        if (this.timeManager.frames % 30 === 0 && this.pickups.length > 160) {
            this.mergeNearbyXpGems();
        }

        // Pickups (O(1) swap-and-pop)
        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const p = this.pickups[i];
            if (!p.dead) {
                p.update(this.player, delta);
            }
            if (p.dead) {
                const last = this.pickups.length - 1;
                if (i !== last) this.pickups[i] = this.pickups[last];
                this.pickups.pop();
                this.pickupPool.release(p);
            }
        }

        // Particles (O(1) swap-and-pop)
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.update(delta);
            if (p.life <= 0) {
                const last = this.particles.length - 1;
                if (i !== last) this.particles[i] = this.particles[last];
                this.particles.pop();
                this.particlePool.release(p);
            }
        }

        // Damage numbers (O(1) swap-and-pop)
        for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
            const dn = this.damageNumbers[i];
            dn.y += dn.vy * delta;
            dn.vy *= 0.96;
            dn.life -= TimeManager.FIXED_DT_SEC;
            if (dn.life <= 0) {
                const last = this.damageNumbers.length - 1;
                if (i !== last) this.damageNumbers[i] = this.damageNumbers[last];
                this.damageNumbers.pop();
                this.damagePool.push(dn);
            }
        }

        // Batched 15Hz HUD snapshot (every 4 fixed ticks)
        if (this.timeManager.frames % 4 === 0) {
            this.syncHud();
        }
    }

    private mergeNearbyXpGems(): void {
        const mergeDistSq = 90 * 90;
        const len = this.pickups.length;
        let merges = 0;

        for (let i = len - 1; i >= 0 && merges < 64; i--) {
            const target = this.pickups[i];
            if (target.dead || target.type !== 'xp' || target.magnetized || target.tier >= 3) continue;

            for (let j = i - 1; j >= 0; j--) {
                const donor = this.pickups[j];
                if (donor.dead || donor.type !== 'xp' || donor.magnetized) continue;

                const dx = target.x - donor.x;
                const dy = target.y - donor.y;
                if (dx * dx + dy * dy <= mergeDistSq) {
                    target.value += donor.value;
                    target.tier = Math.min(3, Math.max(target.tier, donor.tier) + 1);
                    donor.dead = true;
                    merges++;
                    if (target.tier >= 3) break;
                }
            }
        }
    }

    private syncHud(): void {
        const boss = this.enemyManager.activeBoss;
        const pendingRerollPoints = this.scoreManager.flushPendingRerollPoints();
        const entities =
            this.enemyManager.enemies.length +
            this.bullets.length +
            this.enemyBullets.length +
            this.pickups.length;

        useGameStore.getState().syncHudSnapshot({
            hp: this.player.hp,
            maxHp: this.player.maxHp,
            xp: this.player.xp,
            xpToNext: this.player.xpToNext,
            level: this.player.level,
            damage: this.player.damage,
            killCount: this.scoreManager.killCount,
            time: this.timeManager.gameTime,
            wave: this.difficultyManager.currentWave,
            waveName: this.difficultyManager.currentWaveName,
            difficultyIndex: this.difficultyManager.difficulty,
            bossActive: Boolean(boss && boss.hp > 0),
            bossName: boss ? 'KERNEL GUARDIAN' : '',
            bossHp: boss ? Math.max(0, boss.hp) : 0,
            bossMaxHp: boss ? boss.maxHp : 0,
            bossesDefeated: this.difficultyManager.bossesDefeated,
            dashCooldownPct: this.player.getDashCooldownPct(),
            pendingRerollPoints,
            perfStats: {
                fps: Math.round(this.smoothFps),
                frameMs: Math.round(this.smoothFrameMs * 10) / 10,
                simMs: Math.round(this.smoothSimMs * 100) / 100,
                entities,
                particles: this.particles.length
            }
        });
    }

    draw(): void {
        this.renderSystem.draw({
            ctx: this.ctx,
            dpr: this.dpr,
            width: this.width,
            height: this.height,
            alpha: this.timeManager.alpha,
            camera: this.camera,
            currentMap: this.currentMap,
            player: this.player,
            enemies: this.enemyManager.enemies,
            bullets: this.bullets,
            enemyBullets: this.enemyBullets,
            pickups: this.pickups,
            particles: this.particles,
            damageNumbers: this.damageNumbers,
            stars: this.stars,
            frames: this.timeManager.frames,
            simTime: this.timeManager.gameTime,
            inputManager: this.inputManager,
            worldWidth: this.worldWidth,
            worldHeight: this.worldHeight
        });
    }

    triggerDash(): boolean {
        if (this.timeManager.isPaused() || this.timeManager.isGameOver()) return false;
        const move = this.inputManager.getMoveVector();
        return this.player.triggerDash(move.x, move.y);
    }

    pauseGame(): void {
        this.timeManager.pause();
        soundManager.setPausedDuck(true);
    }

    resumeGame(): void {
        this.lastRafTime = performance.now();
        this.timeManager.resume();
        soundManager.setPausedDuck(false);
    }

    endGame(): void {
        this.syncHud();
        useGameStore.getState().setGameOver(true);
        soundManager.setBossIntensity(false);
        soundManager.setPausedDuck(false);
        soundManager.play('game_over', 'sfx', 1.0);
        soundManager.stopBGM();

        const sessionKills = this.scoreManager.killCount;
        usePowerUpProgressionStore.getState().addKills(sessionKills);
    }

    selectUpgrade(upgradeId: string): void {
        const upgrade = UPGRADES_LIST.find((u) => u.id === upgradeId);
        if (upgrade) {
            const nextLevel = upgrade.count + 1;
            let isEvo = false;

            if (upgrade.evoName) {
                if (upgrade.id === 'repulsion') {
                    isEvo = nextLevel === 5;
                } else {
                    isEvo = nextLevel > 0 && nextLevel % 5 === 0;
                }
            }

            if (isEvo && upgrade.evoApply) {
                upgrade.evoApply(this.player);
                soundManager.play('evolution', 'sfx', 1.0);
            } else {
                upgrade.apply(this.player);
                soundManager.play('upgrade_select', 'sfx', 0.6);
            }
            upgrade.count++;
        }
        this.syncHud();
        useGameStore.getState().setUpgradeMenu(false);
        this.resumeGame();
    }

    destroy(): void {
        this.isDestroyed = true;
        window.removeEventListener('resize', this.handleResize);
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        soundManager.setBossIntensity(false);
        soundManager.setPausedDuck(false);
        soundManager.stopBGM();
        cancelAnimationFrame(this.animationId);
        this.renderSystem.dispose();
        this.inputManager.destroy();
    }

    // --- HAZARD PROCESSING ---
    processHazards(delta: number): void {
        const hazards = this.currentMap.hazards;
        if (hazards.length === 0) return;

        let inSlowZone = false;

        for (let i = 0; i < hazards.length; i++) {
            const hazard = hazards[i];
            const inZone =
                this.player.x >= hazard.x &&
                this.player.x <= hazard.x + hazard.w &&
                this.player.y >= hazard.y &&
                this.player.y <= hazard.y + hazard.h;

            if (!inZone) continue;

            switch (hazard.type) {
                case 'damage': {
                    const dps = hazard.damagePerSecond ?? 5;
                    const damageThisFrame = (dps / 60) * delta;
                    this.player.takeHazardDamage(damageThisFrame);
                    break;
                }
                case 'slow': {
                    inSlowZone = true;
                    this.player.setSlowMultiplier(hazard.slowMultiplier ?? 0.5);
                    break;
                }
                case 'boost': {
                    this.player.applySpeedBoost(hazard.boostMultiplier ?? 1.45, 2.0);
                    break;
                }
                case 'teleport': {
                    if (hazard.targetX !== undefined && hazard.targetY !== undefined) {
                        this.teleportPlayerTo(hazard.targetX, hazard.targetY);
                    } else {
                        this.teleportPlayerRandomly();
                    }
                    break;
                }
            }
        }

        if (!inSlowZone) {
            this.player.setSlowMultiplier(1.0);
        }
    }

    private teleportPlayerTo(targetX: number, targetY: number): void {
        if (this.player.teleportCooldown > 0) return;

        this.player.x = Math.max(48, Math.min(this.worldWidth - 48, targetX));
        this.player.y = Math.max(48, Math.min(this.worldHeight - 48, targetY));
        resolveWallCollisionsInPlace(this.player, this.player.radius, this.currentMap.walls);
        this.player.prevX = this.player.x;
        this.player.prevY = this.player.y;
        this.player.teleportCooldown = 120;
        this.player.teleportInvincibility = 60;

        soundManager.play('powerup', 'sfx', 0.5);
        this.spawnParticles(this.player.x, this.player.y, 16, '#00f5d4');
    }

    teleportPlayerRandomly(): void {
        if (this.player.teleportCooldown > 0) return;

        let attempts = 0;
        let newX = this.player.x;
        let newY = this.player.y;

        while (attempts < 20) {
            newX = 100 + Math.random() * (this.worldWidth - 200);
            newY = 100 + Math.random() * (this.worldHeight - 200);

            const inWall = this.currentMap.walls.some((w) =>
                newX >= w.x - 30 && newX <= w.x + w.w + 30 &&
                newY >= w.y - 30 && newY <= w.y + w.h + 30
            );

            const inDamageZone = this.currentMap.hazards.some((h) =>
                h.type === 'damage' &&
                newX >= h.x && newX <= h.x + h.w &&
                newY >= h.y && newY <= h.y + h.h
            );

            if (!inWall && !inDamageZone) break;
            attempts++;
        }

        this.player.x = newX;
        this.player.y = newY;
        this.player.prevX = newX;
        this.player.prevY = newY;
        this.player.teleportCooldown = 120;
        this.player.teleportInvincibility = 60;

        soundManager.play('powerup', 'sfx', 0.5);
        this.spawnParticles(newX, newY, 15, '#00f5d4');
    }
}
