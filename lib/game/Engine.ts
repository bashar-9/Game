import { CONFIG, POWERUP_DURATIONS, UPGRADES_LIST, resetUpgrades } from '../config';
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
    LightningArc,
    OverchargeTerminal,
    PowerupKind,
    QualityMode,
    SeekerMissile,
    ShockwaveEffect,
    StarPoint,
    SupplyCrate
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
import { RenderContext, RenderSystem } from './rendering/RenderSystem';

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

    // New Interactive Map & Weapon VFX Entities
    crates: SupplyCrate[] = [];
    terminals: OverchargeTerminal[] = [];
    shockwaves: ShockwaveEffect[] = [];
    lightningArcs: LightningArc[] = [];
    missiles: SeekerMissile[] = [];

    // Object Pools
    bulletPool: ObjectPool<Bullet>;
    enemyBulletPool: ObjectPool<EnemyBullet>;
    pickupPool: ObjectPool<Pickup>;
    particlePool: ObjectPool<Particle>;
    shockwavePool: ObjectPool<ShockwaveEffect>;
    lightningArcPool: ObjectPool<LightningArc>;
    missilePool: ObjectPool<SeekerMissile>;
    private readonly damagePool: DamageNumber[] = [];
    private readonly empQueryScratch: Enemy[] = [];
    private readonly missileQueryScratch: Enemy[] = [];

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

    // Mobile & Quality Settings
    isMobile: boolean = false;
    qualityMode: QualityMode = 'auto';
    private maxParticles: number = 400;
    private maxDamageNumbers: number = 64;

    // Timers for Powerups & Interactive Map Mechanics
    timeFreezeTimer: number = 0;
    private crateRespawnTimer: number = 28;
    private nextCrateId: number = 1;
    private terminalScheduleTimer: number = 25;
    private terminalTickAccum: number = 0;

    // Performance & Banner Tracking
    private lastRafTime: number = 0;
    private smoothFps: number = 60;
    private smoothFrameMs: number = 16.7;
    private smoothSimMs: number = 0;
    private bannerTimer: number = 0;

    private renderContextScratch: RenderContext | null = null;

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

    private readonly spawnLightningArcBound = (
        points: Array<{ x: number; y: number }>,
        color: string
    ): void => {
        this.spawnLightningArc(points, color);
    };

    private readonly spawnSeekerMissileBound = (
        x: number,
        y: number,
        vx: number,
        vy: number,
        damage: number,
        blastRadius: number
    ): void => {
        this.spawnSeekerMissile(x, y, vx, vy, damage, blastRadius);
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
        this.qualityMode = useGameStore.getState().qualityMode;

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

        this.shockwavePool = new ObjectPool<ShockwaveEffect>(
            () => ({
                x: 0,
                y: 0,
                radius: 0,
                maxRadius: 100,
                color: '#00f5d4',
                life: 0,
                maxLife: 0.4,
                lineWidth: 4
            }),
            () => { /* Reset called explicitly */ },
            32
        );
        this.shockwavePool.prewarm(12);

        this.lightningArcPool = new ObjectPool<LightningArc>(
            () => ({
                points: [],
                color: '#00f5d4',
                life: 0,
                maxLife: 0.16
            }),
            () => { /* Reset called explicitly */ },
            32
        );
        this.lightningArcPool.prewarm(12);

        this.missilePool = new ObjectPool<SeekerMissile>(
            () => ({
                x: 0,
                y: 0,
                prevX: 0,
                prevY: 0,
                vx: 0,
                vy: 0,
                rotation: 0,
                prevRotation: 0,
                damage: 30,
                blastRadius: 60,
                life: 120
            }),
            () => { /* Reset called explicitly */ },
            64
        );
        this.missilePool.prewarm(24);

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
            const comboXpMult = this.scoreManager.getComboXpMultiplier();
            const hpRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;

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
                    this.spawnPickup(
                        gx,
                        gy,
                        Math.max(12, Math.floor((e.xpValue / 12) * comboXpMult)),
                        k % 2 === 0 ? 3 : 2,
                        'xp'
                    );
                }
                this.spawnPickup(e.x, e.y, 0, 1, 'powerup', this.scoreManager.getPowerupType(hpRatio));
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
                    this.spawnPickup(
                        gx,
                        gy,
                        Math.max(5, Math.floor((e.xpValue / 4) * comboXpMult)),
                        k === 0 ? 3 : 2,
                        'xp'
                    );
                }
                this.spawnPickup(e.x, e.y, 0, 1, 'powerup', this.scoreManager.getPowerupType(hpRatio));
                this.spawnParticles(e.x, e.y, 18, '#ffb703');
                return;
            }

            const multiplier = this.scoreManager.getGemMultiplier(player.level);
            const tier = multiplier >= 4 ? 3 : multiplier >= 2 ? 2 : 1;
            const xpVal = Math.max(1, Math.round(e.xpValue * multiplier * comboXpMult));
            this.spawnPickup(e.x, e.y, xpVal, tier, 'xp');

            if (e.killedByShield) {
                this.spawnParticles(e.x, e.y, 8, '#ffb703');
            }

            soundManager.playExplosion(e.type === 'tank' ? 1.1 : 0.75);

            if (this.scoreManager.shouldDropPowerup(currentKills)) {
                this.spawnPickup(e.x, e.y, 0, 1, 'powerup', this.scoreManager.getPowerupType(hpRatio));
            }
        };

        // Initialize viewport & camera
        this.camera = new Camera(window.innerWidth || 1280, window.innerHeight || 720);
        this.resize();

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
            },
            onEmpNuke: () => {
                this.triggerEmpNuke();
            },
            onMedkit: () => {
                this.spawnShockwave(this.player.x, this.player.y, 120, '#70e000', 0.35, 5);
            },
            onMagnetVacuum: () => {
                for (let i = 0; i < this.pickups.length; i++) {
                    const p = this.pickups[i];
                    if (!p.dead && p.type === 'xp') {
                        p.magnetized = true;
                    }
                }
                this.spawnShockwave(this.player.x, this.player.y, 260, '#00f5d4', 0.4, 4);
            },
            onTimeFreeze: (durationFrames: number) => {
                this.timeFreezeTimer = durationFrames;
                this.spawnShockwave(this.player.x, this.player.y, 300, '#38bdf8', 0.45, 5);
            }
        });

        this.camera.snapTo(this.player.x, this.player.y, this.worldWidth, this.worldHeight);
        this.initStars();
        this.initInteractiveMapProps();

        // Apply optional DevConfig cleanly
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

    private initInteractiveMapProps(): void {
        this.crates.length = 0;
        const crateSpawns = this.currentMap.crateSpawns;
        const initialCount = Math.min(5, crateSpawns.length);
        for (let i = 0; i < initialCount; i++) {
            const sp = crateSpawns[i];
            const hp = 45 + this.player.level * 8;
            this.crates.push({
                id: this.nextCrateId++,
                x: sp.x,
                y: sp.y,
                hp,
                maxHp: hp,
                radius: 18,
                hitFlashTimer: 0,
                active: true
            });
        }

        this.terminals.length = 0;
        const termSpawns = this.currentMap.terminalSpawns;
        for (let i = 0; i < termSpawns.length; i++) {
            const sp = termSpawns[i];
            this.terminals.push({
                id: i + 1,
                x: sp.x,
                y: sp.y,
                radius: 128,
                progress: 0,
                active: false,
                label: sp.label ?? `NODE-0${i + 1}`,
                pulsePhase: i * 1.3
            });
        }
        this.terminalScheduleTimer = 25;
        this.crateRespawnTimer = 28;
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
                if (
                    key === 'double_stats' ||
                    key === 'invulnerability' ||
                    key === 'magnet' ||
                    key === 'time_freeze' ||
                    key === 'emp_nuke' ||
                    key === 'medkit'
                ) {
                    const duration = POWERUP_DURATIONS[key] || 0;
                    this.player.applyPowerup(key, duration);
                }
            }
        }
    }

    private initStars(): void {
        this.stars.length = 0;
        const baseCount = Math.min(480, Math.floor((this.worldWidth * this.worldHeight) / 11000));
        const scale = this.isEffectiveLite() ? 0.45 : this.isMobile ? 0.65 : 1.0;
        const starCount = Math.max(80, Math.floor(baseCount * scale));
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

    public setQualityMode(mode: QualityMode): void {
        this.qualityMode = mode;
        useGameStore.getState().setQualityMode(mode);
        this.resize();
        this.initStars();
    }

    public getQualityMode(): QualityMode {
        return this.qualityMode;
    }

    public isEffectiveLite(): boolean {
        return this.qualityMode === 'lite' || (this.qualityMode === 'auto' && this.isMobile && this.smoothFps < 46);
    }

    private updateAdaptiveBudgets(): void {
        const effectiveLite = this.isEffectiveLite();
        this.maxParticles = effectiveLite ? 140 : this.isMobile ? 200 : 400;
        this.maxDamageNumbers = effectiveLite || this.isMobile ? 32 : 64;
    }

    resize(): void {
        const winWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const winHeight = typeof window !== 'undefined' ? window.innerHeight : 720;

        this.isMobile =
            typeof window !== 'undefined' &&
            (winWidth < 768 ||
                winHeight < 520 ||
                (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches));
        CONFIG.IS_MOBILE = this.isMobile;
        useGameStore.getState().setIsMobileViewport(this.isMobile);

        this.qualityMode = useGameStore.getState().qualityMode;
        this.updateAdaptiveBudgets();

        const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        this.dpr =
            this.qualityMode === 'lite'
                ? Math.min(rawDpr, 1.25)
                : this.qualityMode === 'high'
                    ? Math.min(rawDpr, 2.0)
                    : Math.min(rawDpr, this.isMobile ? 1.75 : 2.0);

        this.width = winWidth;
        this.height = winHeight;

        this.canvas.width = Math.floor(this.width * this.dpr);
        this.canvas.height = Math.floor(this.height * this.dpr);

        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.ctx.imageSmoothingEnabled = false;

        const minDim = Math.min(this.width, this.height);
        const viewScale = minDim < 700 ? Math.max(0.66, Math.min(1.0, minDim / 640)) : 1.0;

        if (this.camera) {
            this.camera.setViewScale(viewScale);
            this.camera.resize(this.width, this.height);
        }

        const perimeter = this.currentMap.perimeterThickness || 32;
        if (this.player) {
            const minB = perimeter + this.player.radius;
            this.player.x = Math.min(this.worldWidth - minB, Math.max(minB, this.player.x));
            this.player.y = Math.min(this.worldHeight - minB, Math.max(minB, this.player.y));
        }

        if (this.enemyManager) {
            this.enemyManager.worldWidth = this.worldWidth;
            this.enemyManager.worldHeight = this.worldHeight;
        }
    }

    private spawnParticles(x: number, y: number, count: number, color: string): void {
        for (let i = 0; i < count; i++) {
            if (this.particles.length >= this.maxParticles) break;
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
        const perimeter = this.currentMap.perimeterThickness || 32;
        const minB = perimeter + 10;
        const cx = Math.max(minB, Math.min(this.worldWidth - minB, x));
        const cy = Math.max(minB, Math.min(this.worldHeight - minB, y));
        const p = this.pickupPool.acquire();
        p.reset(cx, cy, value, tier, type, powerupType);
        this.pickups.push(p);
    }

    private spawnShockwave(
        x: number,
        y: number,
        maxRadius: number,
        color: string,
        maxLife: number = 0.4,
        lineWidth: number = 4
    ): void {
        const sw = this.shockwavePool.acquire();
        sw.x = x;
        sw.y = y;
        sw.radius = 8;
        sw.maxRadius = maxRadius;
        sw.color = color;
        sw.life = maxLife;
        sw.maxLife = maxLife;
        sw.lineWidth = lineWidth;
        this.shockwaves.push(sw);
    }

    private spawnLightningArc(points: Array<{ x: number; y: number }>, color: string): void {
        const arc = this.lightningArcPool.acquire();
        arc.points.length = 0;
        for (let i = 0; i < points.length; i++) {
            arc.points.push({ x: points[i].x, y: points[i].y });
        }
        arc.color = color;
        arc.life = 0.16;
        arc.maxLife = 0.16;
        this.lightningArcs.push(arc);
    }

    private spawnSeekerMissile(
        x: number,
        y: number,
        vx: number,
        vy: number,
        damage: number,
        blastRadius: number
    ): void {
        const m = this.missilePool.acquire();
        m.x = x;
        m.y = y;
        m.prevX = x;
        m.prevY = y;
        m.vx = vx;
        m.vy = vy;
        const rot = Math.atan2(vy, vx);
        m.rotation = rot;
        m.prevRotation = rot;
        m.damage = damage;
        m.blastRadius = blastRadius;
        m.life = 150;
        this.missiles.push(m);
    }

    private triggerEmpNuke(): void {
        const radius = 720;
        const baseDmg = 350 + this.player.level * 45;
        const count = this.spatialHash.queryInto(this.player.x, this.player.y, radius, this.empQueryScratch);
        const radiusSq = radius * radius;

        for (let i = 0; i < count; i++) {
            const e = this.empQueryScratch[i];
            if (e.hp <= 0) continue;
            const dx = e.x - this.player.x;
            const dy = e.y - this.player.y;
            if (dx * dx + dy * dy <= radiusSq) {
                const dmg = e.type === 'boss' ? Math.floor(baseDmg * 0.5) : baseDmg;
                e.takeHit(dmg, true);
            }
        }

        // Vaporize all enemy bullets on screen
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const eb = this.enemyBullets[i];
            this.spawnParticles(eb.x, eb.y, 2, '#00f5d4');
            this.enemyBulletPool.release(eb);
        }
        this.enemyBullets.length = 0;

        this.spawnShockwave(this.player.x, this.player.y, radius, '#00f5d4', 0.55, 8);
        this.spawnShockwave(this.player.x, this.player.y, radius * 0.72, '#ffb703', 0.42, 5);
        soundManager.play('emp_nuke', 'sfx', 0.9);
        this.camera.addTrauma(0.55);
        this.timeManager.triggerHitStop(0.04);
        this.showBanner('SYSTEM PURGE // EMP DETONATED', 'info', 2.8);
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
        if (this.damageNumbers.length < this.maxDamageNumbers && this.damagePool.length > 0) {
            dn = this.damagePool.pop()!;
            this.damageNumbers.push(dn);
        } else if (this.damageNumbers.length > 0) {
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
        } else {
            return;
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
        for (let i = 0; i < this.missiles.length; i++) {
            const m = this.missiles[i];
            m.prevX = m.x;
            m.prevY = m.y;
            m.prevRotation = m.rotation;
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

        // Sync quality mode & adaptive budgets
        const storeQuality = useGameStore.getState().qualityMode;
        if (storeQuality !== this.qualityMode) {
            this.qualityMode = storeQuality;
            this.resize();
            this.initStars();
        } else {
            this.updateAdaptiveBudgets();
        }

        // Update combo & time freeze state
        this.scoreManager.updateCombo(TimeManager.FIXED_DT_SEC);
        this.player.comboCritBonus = this.scoreManager.getComboCritBonus();
        this.timeFreezeTimer = this.player.powerups.time_freeze;
        const enemyTimeScale = this.timeFreezeTimer > 0 ? 0.2 : 1.0;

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

        // Spawn & update enemies (with enemy-vs-hazard interaction)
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

        this.processEnemyHazards(delta * enemyTimeScale);

        const perimeter = this.currentMap.perimeterThickness || 32;
        this.enemyManager.updateEnemies(
            delta * enemyTimeScale,
            this.player,
            this.timeManager.gameTime,
            this.difficultyManager.difficulty,
            this.currentMap.walls,
            perimeter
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
            this.currentMap.walls,
            perimeter,
            this.spawnLightningArcBound,
            this.spawnSeekerMissileBound
        );

        // Hazard zones (player)
        this.processHazards(delta);

        // Player bullets (O(1) swap-and-pop)
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            b.update(this.spatialHash, this.spawnParticlesBound, this.currentMap.walls, delta);

            if (b.life > 0) {
                this.checkBulletVsCrates(b);
            }

            if (b.life <= 0 || b.x < 0 || b.x > this.worldWidth || b.y < 0 || b.y > this.worldHeight) {
                const last = this.bullets.length - 1;
                if (i !== last) this.bullets[i] = this.bullets[last];
                this.bullets.pop();
                this.bulletPool.release(b);
            }
        }

        // Seeker Missiles (homing + AoE blast)
        this.updateMissiles(delta);

        // Supply Crates & Overcharge Terminals
        this.updateSupplyCrates(TimeManager.FIXED_DT_SEC);
        this.updateTerminals(TimeManager.FIXED_DT_SEC);

        // Enemy bullets (O(1) swap-and-pop, slowed by time_freeze, reflected by invulnerability shield)
        const shieldActive = this.player.hasInvulnerabilityShield();
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const eb = this.enemyBullets[i];
            eb.x += eb.vx * delta * enemyTimeScale;
            eb.y += eb.vy * delta * enemyTimeScale;
            eb.life -= delta * enemyTimeScale;

            let dead = eb.life <= 0 || eb.x < 0 || eb.x > this.worldWidth || eb.y < 0 || eb.y > this.worldHeight;
            if (!dead && this.currentMap.walls.length > 0 && getWallAtPoint(eb.x, eb.y, this.currentMap.walls, true)) {
                this.spawnParticles(eb.x, eb.y, 2, eb.color);
                dead = true;
            }
            if (!dead) {
                const dx = eb.x - this.player.x;
                const dy = eb.y - this.player.y;
                const effectiveRad = shieldActive ? this.player.radius * 3.5 : this.player.radius;
                const hitRad = eb.radius + effectiveRad;
                if (dx * dx + dy * dy < hitRad * hitRad) {
                    if (shieldActive) {
                        // Reflect enemy bullet back as player-aligned high-damage projectile
                        this.spawnBulletBound(
                            eb.x,
                            eb.y,
                            -eb.vx * 1.6,
                            -eb.vy * 1.6,
                            Math.max(25, Math.round(eb.damage * 2)),
                            2,
                            eb.radius + 1,
                            true
                        );
                        this.spawnParticles(eb.x, eb.y, 4, '#ffb703');
                    } else {
                        this.player.takeDamage(eb.damage);
                        this.spawnParticles(eb.x, eb.y, 5, eb.color);
                    }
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
        const minPickupB = perimeter + 8;
        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const p = this.pickups[i];
            if (!p.dead) {
                p.update(this.player, delta);
                if (p.x < minPickupB) p.x = minPickupB;
                else if (p.x > this.worldWidth - minPickupB) p.x = this.worldWidth - minPickupB;
                if (p.y < minPickupB) p.y = minPickupB;
                else if (p.y > this.worldHeight - minPickupB) p.y = this.worldHeight - minPickupB;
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

        // Shockwaves (O(1) swap-and-pop)
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            const sw = this.shockwaves[i];
            sw.life -= TimeManager.FIXED_DT_SEC;
            const t = 1 - Math.max(0, sw.life / sw.maxLife);
            sw.radius = 8 + (sw.maxRadius - 8) * (1 - (1 - t) * (1 - t));
            if (sw.life <= 0) {
                const last = this.shockwaves.length - 1;
                if (i !== last) this.shockwaves[i] = this.shockwaves[last];
                this.shockwaves.pop();
                this.shockwavePool.release(sw);
            }
        }

        // Lightning Arcs (O(1) swap-and-pop)
        for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
            const arc = this.lightningArcs[i];
            arc.life -= TimeManager.FIXED_DT_SEC;
            if (arc.life <= 0) {
                const last = this.lightningArcs.length - 1;
                if (i !== last) this.lightningArcs[i] = this.lightningArcs[last];
                this.lightningArcs.pop();
                this.lightningArcPool.release(arc);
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

    private processEnemyHazards(delta: number): void {
        const hazards = this.currentMap.hazards;
        const enemies = this.enemyManager.enemies;
        if (hazards.length === 0 || enemies.length === 0) return;

        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (e.hp <= 0) continue;
            e.hazardSlowMult = 1.0;

            for (let j = 0; j < hazards.length; j++) {
                const hz = hazards[j];
                if (!hz.affectsEnemies) continue;
                if (e.x < hz.x || e.x > hz.x + hz.w || e.y < hz.y || e.y > hz.y + hz.h) continue;

                if (hz.type === 'slow') {
                    e.hazardSlowMult = 0.62;
                } else if (hz.type === 'damage') {
                    const dps = hz.damagePerSecond ?? 10;
                    const dmg = ((dps * 1.15) / 60) * delta;
                    e.hp -= dmg;
                }
            }
        }
    }

    private updateMissiles(delta: number): void {
        for (let i = this.missiles.length - 1; i >= 0; i--) {
            const m = this.missiles[i];
            const target = this.spatialHash.findNearest(m.x, m.y, 460, (e) => e.hp > 0);
            if (target) {
                const desiredAngle = Math.atan2(target.y - m.y, target.x - m.x);
                let diff = desiredAngle - m.rotation;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                const turnRate = 0.14 * delta;
                m.rotation += Math.max(-turnRate, Math.min(turnRate, diff));
                const speed = Math.hypot(m.vx, m.vy) || 8;
                m.vx = Math.cos(m.rotation) * speed;
                m.vy = Math.sin(m.rotation) * speed;
            }

            m.x += m.vx * delta;
            m.y += m.vy * delta;
            m.life -= delta;

            let detonate = m.life <= 0 || m.x < 0 || m.x > this.worldWidth || m.y < 0 || m.y > this.worldHeight;

            if (!detonate && this.currentMap.walls.length > 0 && getWallAtPoint(m.x, m.y, this.currentMap.walls, true)) {
                detonate = true;
            }

            if (!detonate) {
                const hitCount = this.spatialHash.queryInto(m.x, m.y, 16, this.missileQueryScratch);
                for (let k = 0; k < hitCount; k++) {
                    const e = this.missileQueryScratch[k];
                    if (e.hp <= 0) continue;
                    const dx = e.x - m.x;
                    const dy = e.y - m.y;
                    const r = e.radius + 8;
                    if (dx * dx + dy * dy <= r * r) {
                        detonate = true;
                        break;
                    }
                }
            }

            if (!detonate) {
                for (let c = 0; c < this.crates.length; c++) {
                    const crate = this.crates[c];
                    if (!crate.active) continue;
                    const dx = crate.x - m.x;
                    const dy = crate.y - m.y;
                    const r = crate.radius + 8;
                    if (dx * dx + dy * dy <= r * r) {
                        detonate = true;
                        break;
                    }
                }
            }

            if (detonate) {
                const blastSq = m.blastRadius * m.blastRadius;
                const blastCount = this.spatialHash.queryInto(m.x, m.y, m.blastRadius, this.missileQueryScratch);
                for (let k = 0; k < blastCount; k++) {
                    const e = this.missileQueryScratch[k];
                    if (e.hp <= 0) continue;
                    const dx = e.x - m.x;
                    const dy = e.y - m.y;
                    if (dx * dx + dy * dy <= blastSq) {
                        e.takeHit(m.damage, false);
                    }
                }

                for (let c = 0; c < this.crates.length; c++) {
                    const crate = this.crates[c];
                    if (!crate.active) continue;
                    const dx = crate.x - m.x;
                    const dy = crate.y - m.y;
                    if (dx * dx + dy * dy <= blastSq) {
                        this.damageCrate(crate, m.damage);
                    }
                }

                this.spawnShockwave(m.x, m.y, m.blastRadius, '#ff5400', 0.28, 3);
                this.spawnParticles(m.x, m.y, 8, '#ffb703');
                soundManager.play('missile', 'sfx', 0.22);

                const last = this.missiles.length - 1;
                if (i !== last) this.missiles[i] = this.missiles[last];
                this.missiles.pop();
                this.missilePool.release(m);
            }
        }
    }

    private checkBulletVsCrates(b: Bullet): void {
        for (let i = 0; i < this.crates.length; i++) {
            const crate = this.crates[i];
            if (!crate.active) continue;
            const dx = b.x - crate.x;
            const dy = b.y - crate.y;
            const r = b.radius + crate.radius;
            if (dx * dx + dy * dy <= r * r) {
                this.damageCrate(crate, b.damage);
                b.pierce--;
                this.spawnParticles(b.x, b.y, 3, '#ffb703');
                if (b.pierce <= 0) {
                    b.life = 0;
                    break;
                }
            }
        }
    }

    private damageCrate(crate: SupplyCrate, amount: number): void {
        if (!crate.active) return;
        crate.hp -= amount;
        crate.hitFlashTimer = 0.08;
        if (crate.hp <= 0) {
            crate.active = false;
            crate.hp = 0;
            soundManager.play('crate_break', 'sfx', 0.75);
            this.spawnParticles(crate.x, crate.y, 16, '#ffb703');
            this.spawnShockwave(crate.x, crate.y, 72, '#ffb703', 0.3, 3);

            // Drop 3x high-tier XP gems
            for (let k = 0; k < 3; k++) {
                const angle = (k * Math.PI * 2) / 3 + 0.3;
                this.spawnPickup(
                    crate.x + Math.cos(angle) * 18,
                    crate.y + Math.sin(angle) * 18,
                    20 + this.player.level * 4,
                    k === 0 ? 3 : 2,
                    'xp'
                );
            }

            // 55% chance to drop a Powerup (biasing medkit if HP < 75%)
            if (Math.random() < 0.55) {
                const hpRatio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 1;
                const kind = hpRatio < 0.75 && Math.random() < 0.5
                    ? 'medkit'
                    : this.scoreManager.getPowerupType(hpRatio);
                this.spawnPickup(crate.x, crate.y, 0, 1, 'powerup', kind);
            }
        }
    }

    private updateSupplyCrates(dtSec: number): void {
        let activeCount = 0;
        for (let i = 0; i < this.crates.length; i++) {
            const crate = this.crates[i];
            if (!crate.active) continue;
            activeCount++;
            if (crate.hitFlashTimer > 0) {
                crate.hitFlashTimer = Math.max(0, crate.hitFlashTimer - dtSec);
            }

            // Phase Dash shatters crates on contact
            if (this.player.dashActiveTimer > 0) {
                const dx = this.player.x - crate.x;
                const dy = this.player.y - crate.y;
                const r = this.player.radius + crate.radius + 6;
                if (dx * dx + dy * dy <= r * r) {
                    this.damageCrate(crate, crate.maxHp + 10);
                    continue;
                }
            }

            // Ion Orbs damage crates
            if (this.player.ionOrbsLevel > 0 && this.timeManager.frames % 4 === 0) {
                const dx = this.player.x - crate.x;
                const dy = this.player.y - crate.y;
                const orbSize = 12 + this.player.bulletSize * 1.5;
                const orbitRadius = this.player.radius + 100 + orbSize * 3;
                if (Math.abs(Math.hypot(dx, dy) - orbitRadius) <= orbSize + crate.radius + 10) {
                    this.damageCrate(crate, Math.max(5, Math.floor(this.player.damage * 0.25)));
                }
            }
        }

        if (activeCount < 5 && this.currentMap.crateSpawns.length > 0) {
            this.crateRespawnTimer -= dtSec;
            if (this.crateRespawnTimer <= 0) {
                this.crateRespawnTimer = 28;
                const spawns = this.currentMap.crateSpawns;
                let chosen = spawns[Math.floor(Math.random() * spawns.length)];
                for (let attempt = 0; attempt < 6; attempt++) {
                    const cand = spawns[Math.floor(Math.random() * spawns.length)];
                    const dSq = (cand.x - this.player.x) ** 2 + (cand.y - this.player.y) ** 2;
                    if (dSq > 280 * 280) {
                        chosen = cand;
                        break;
                    }
                }
                const hp = 45 + this.player.level * 8;
                const inactive = this.crates.find((c) => !c.active);
                if (inactive) {
                    inactive.x = chosen.x;
                    inactive.y = chosen.y;
                    inactive.hp = hp;
                    inactive.maxHp = hp;
                    inactive.hitFlashTimer = 0;
                    inactive.active = true;
                } else {
                    this.crates.push({
                        id: this.nextCrateId++,
                        x: chosen.x,
                        y: chosen.y,
                        hp,
                        maxHp: hp,
                        radius: 18,
                        hitFlashTimer: 0,
                        active: true
                    });
                }
            }
        }
    }

    private updateTerminals(dtSec: number): void {
        if (this.terminals.length === 0) return;

        let anyActive = false;
        for (let i = 0; i < this.terminals.length; i++) {
            const term = this.terminals[i];
            term.pulsePhase += dtSec * 3.0;
            if (!term.active) continue;
            anyActive = true;

            const dx = this.player.x - term.x;
            const dy = this.player.y - term.y;
            const inRange = dx * dx + dy * dy <= term.radius * term.radius;

            if (inRange) {
                term.progress = Math.min(1, term.progress + dtSec / 5.0);
                this.terminalTickAccum += dtSec;
                if (this.terminalTickAccum >= 0.8) {
                    this.terminalTickAccum = 0;
                    soundManager.play('terminal_tick', 'sfx', 0.45);
                }

                if (term.progress >= 1) {
                    term.active = false;
                    term.progress = 0;
                    this.terminalTickAccum = 0;
                    this.terminalScheduleTimer = 45;

                    soundManager.play('terminal_capture', 'sfx', 0.85);
                    this.spawnShockwave(term.x, term.y, 480, '#00f5d4', 0.5, 7);

                    // Damage enemies in 480px blast
                    const blastSq = 480 * 480;
                    const hitCount = this.spatialHash.queryInto(term.x, term.y, 480, this.empQueryScratch);
                    const blastDmg = 200 + this.player.level * 30;
                    for (let k = 0; k < hitCount; k++) {
                        const e = this.empQueryScratch[k];
                        if (e.hp <= 0) continue;
                        const edx = e.x - term.x;
                        const edy = e.y - term.y;
                        if (edx * edx + edy * edy <= blastSq) {
                            e.takeHit(e.type === 'boss' ? Math.floor(blastDmg * 0.5) : blastDmg, true);
                        }
                    }

                    // Drop guaranteed powerup + 6 Tier-2/3 XP gems
                    const hpRatio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 1;
                    this.spawnPickup(term.x, term.y, 0, 1, 'powerup', this.scoreManager.getPowerupType(hpRatio));
                    for (let k = 0; k < 6; k++) {
                        const angle = (k * Math.PI * 2) / 6;
                        this.spawnPickup(
                            term.x + Math.cos(angle) * 28,
                            term.y + Math.sin(angle) * 28,
                            24 + this.player.level * 5,
                            k % 2 === 0 ? 3 : 2,
                            'xp'
                        );
                    }

                    // Refill Phase Dash & award +25 reroll points
                    this.player.dashCooldown = 0;
                    this.scoreManager.pendingRerollPoints += 25;
                    this.scoreManager.totalRerollPointsEarned += 25;
                    this.showBanner('TERMINAL OVERCHARGED // REWARD DROPPED', 'info', 3.0);
                }
            } else if (term.progress > 0) {
                term.progress = Math.max(0, term.progress - dtSec * 0.12);
                this.terminalTickAccum = 0;
            }
        }

        if (!anyActive) {
            this.terminalScheduleTimer -= dtSec;
            if (this.terminalScheduleTimer <= 0) {
                let best = this.terminals[Math.floor(Math.random() * this.terminals.length)];
                let bestDistSq = -1;
                for (let i = 0; i < this.terminals.length; i++) {
                    const cand = this.terminals[i];
                    const dSq = (cand.x - this.player.x) ** 2 + (cand.y - this.player.y) ** 2;
                    if (dSq > bestDistSq && dSq > 260 * 260) {
                        bestDistSq = dSq;
                        best = cand;
                    }
                }
                best.active = true;
                best.progress = 0;
                this.showBanner(`OVERCHARGE TERMINAL ONLINE // ${best.label}`, 'info', 2.8);
            }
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

        let activeTerminalProgress = 0;
        for (let i = 0; i < this.terminals.length; i++) {
            if (this.terminals[i].active) {
                activeTerminalProgress = this.terminals[i].progress;
                break;
            }
        }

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
            comboCount: this.scoreManager.comboCount,
            comboMultiplier: this.scoreManager.comboMultiplier,
            comboTimerPct: this.scoreManager.getComboTimerPct(),
            timeFreezeActive: this.timeFreezeTimer > 0,
            activeTerminalProgress,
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
        let rc = this.renderContextScratch;
        if (!rc) {
            rc = {
                ctx: this.ctx,
                dpr: this.dpr,
                width: this.width,
                height: this.height,
                viewScale: this.camera.viewScale,
                alpha: this.timeManager.alpha,
                camera: this.camera,
                currentMap: this.currentMap,
                player: this.player,
                enemies: this.enemyManager.enemies,
                bullets: this.bullets,
                enemyBullets: this.enemyBullets,
                missiles: this.missiles,
                pickups: this.pickups,
                particles: this.particles,
                damageNumbers: this.damageNumbers,
                supplyCrates: this.crates,
                terminals: this.terminals,
                shockwaves: this.shockwaves,
                lightningArcs: this.lightningArcs,
                stars: this.stars,
                frames: this.timeManager.frames,
                simTime: this.timeManager.gameTime,
                timeFreezeTimer: this.timeFreezeTimer,
                isMobile: this.isMobile,
                inputManager: this.inputManager,
                worldWidth: this.worldWidth,
                worldHeight: this.worldHeight
            };
            this.renderContextScratch = rc;
        } else {
            rc.ctx = this.ctx;
            rc.dpr = this.dpr;
            rc.width = this.width;
            rc.height = this.height;
            rc.viewScale = this.camera.viewScale;
            rc.alpha = this.timeManager.alpha;
            rc.frames = this.timeManager.frames;
            rc.simTime = this.timeManager.gameTime;
            rc.timeFreezeTimer = this.timeFreezeTimer;
            rc.isMobile = this.isMobile;
        }
        this.renderSystem.draw(rc);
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
