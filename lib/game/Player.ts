import { BASE_STATS, DIFFICULTY_SETTINGS, CONFIG } from '../config';
import {
    PlayerCallbacks,
    IPlayer,
    IEnemy,
    DashAfterimage,
    DifficultyMode,
    PowerupKind
} from './types';
import { InputState } from './InputManager';
import { soundManager } from './SoundManager';
import { WeaponManager } from './weapons/WeaponManager';
import { BulletSpawner, LightningArcSpawner, SeekerMissileSpawner } from './weapons/Weapon';
import { SpatialHash } from './SpatialHash';
import { Wall, resolveWallCollisionsInPlace } from '../maps';
import { triggerHaptic } from '../utils';

export type PowerupType = PowerupKind;
type TimedPowerupKey = 'double_stats' | 'invulnerability' | 'magnet' | 'time_freeze';

export class Player implements IPlayer {
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    radius: number;
    baseSpeed: number;
    speed: number;
    maxHp: number;
    hp: number;
    level: number;
    xp: number;
    xpToNext: number;
    color: string;

    attackSpeed: number;
    damage: number;
    projectileCount: number;
    pierce: number;
    bulletSpeed: number;
    bulletSize: number;
    pickupRange: number;
    regen: number;
    repulsionLevel: number;
    ionOrbsLevel: number = 0;
    arcCoilLevel: number = 0;
    novaMissilesLevel: number = 0;
    hasLockedTarget: boolean = false;
    lockedTargetX: number = 0;
    lockedTargetY: number = 0;
    comboCritBonus: number = 0;
    critChance: number;
    critMultiplier: number;

    modifiers: { damage: number; attackSpeed: number };
    invincibilityTimer: number;
    callbacks: PlayerCallbacks;

    powerups: Record<TimedPowerupKey, number> = {
        double_stats: 0,
        invulnerability: 0,
        magnet: 0,
        time_freeze: 0
    };
    activeMaxDurations: Record<TimedPowerupKey, number> = {
        double_stats: 900,
        invulnerability: 900,
        magnet: 900,
        time_freeze: 480
    };

    rotation: number;
    prevRotation: number;

    weaponManager: WeaponManager;

    // Hazard effect properties
    slowMultiplier: number = 1.0;
    teleportCooldown: number = 0;
    teleportInvincibility: number = 0;
    speedBoostTimer: number = 0;
    speedBoostMult: number = 1.45;
    private boostSoundCooldown: number = 0;

    // Phase Dash properties (seconds)
    dashActiveTimer: number = 0;
    dashInvulnTimer: number = 0;
    dashCooldown: number = 0;
    readonly dashMaxCooldown: number = 3.2;
    private dashDirX: number = 1;
    private dashDirY: number = 0;
    private dashGhostTimer: number = 0;
    dashTrail: DashAfterimage[] = [];
    private readonly afterimagePool: DashAfterimage[] = [];

    constructor(
        worldWidth: number,
        worldHeight: number,
        diffMode: DifficultyMode,
        callbacks: PlayerCallbacks
    ) {
        this.x = worldWidth / 2;
        this.y = worldHeight / 2;
        this.prevX = this.x;
        this.prevY = this.y;
        this.rotation = 0;
        this.prevRotation = 0;
        this.callbacks = callbacks;
        this.invincibilityTimer = 0;
        this.modifiers = { damage: 0, attackSpeed: 0 };

        const stats = BASE_STATS.player;
        this.radius = CONFIG.IS_MOBILE ? stats.radiusMobile : stats.radius;
        this.baseSpeed = stats.baseSpeed;
        this.speed = stats.baseSpeed;

        const hpBonus = DIFFICULTY_SETTINGS[diffMode].playerHpBonus;
        this.maxHp = stats.baseHp + hpBonus;
        this.hp = this.maxHp;

        this.level = 1;
        this.xp = 0;
        this.xpToNext = stats.xpToNext;
        this.color = CONFIG.COLORS.primary;

        this.attackSpeed = stats.attackSpeed;
        this.damage = stats.damage;
        this.projectileCount = stats.projectileCount;
        this.pierce = stats.pierce;
        this.bulletSpeed = stats.bulletSpeed;
        this.bulletSize = CONFIG.IS_MOBILE ? stats.bulletSizeMobile : stats.bulletSize;
        this.pickupRange = stats.pickupRange;
        this.regen = stats.regen;
        this.repulsionLevel = 0;
        this.critChance = stats.critChance;
        this.critMultiplier = stats.critMultiplier;

        // Pre-allocate dash afterimage pool (max 5 ghosts)
        for (let i = 0; i < 5; i++) {
            this.afterimagePool.push({ x: 0, y: 0, rotation: 0, alpha: 0 });
        }

        this.weaponManager = new WeaponManager(this);
        this.recalculateStats();
    }

    snapshot(): void {
        this.prevX = this.x;
        this.prevY = this.y;
        this.prevRotation = this.rotation;
    }

    recalculateStats(): void {
        const overclockActive = this.powerups.double_stats > 0;
        const dmgMult = overclockActive ? 2.5 : 1;

        const baseDmg = BASE_STATS.player.damage + (this.level - 1);
        this.damage = Math.floor(baseDmg * (1 + this.modifiers.damage) * dmgMult);

        const newDelay = BASE_STATS.player.attackSpeed / (1 + this.modifiers.attackSpeed);
        const finalDelay = overclockActive ? newDelay / 2 : newDelay;
        this.attackSpeed = Math.max(4, finalDelay);

        const magnetMult = this.powerups.magnet > 0 ? 5 : 1;
        this.pickupRange = BASE_STATS.player.pickupRange * magnetMult;
    }

    setSlowMultiplier(multiplier: number): void {
        this.slowMultiplier = multiplier;
    }

    applySpeedBoost(multiplier: number = 1.45, durationSec: number = 2.0): void {
        this.speedBoostMult = multiplier;
        this.speedBoostTimer = Math.max(this.speedBoostTimer, durationSec);
        if (this.boostSoundCooldown <= 0) {
            this.boostSoundCooldown = 0.65;
            soundManager.play('boost', 'sfx', 0.55);
            this.callbacks.onCreateParticles(this.x, this.y, 6, '#00f5d4');
        }
    }

    triggerDash(moveX?: number, moveY?: number): boolean {
        if (this.dashCooldown > 0 || this.dashActiveTimer > 0) return false;

        let dx = moveX ?? 0;
        let dy = moveY ?? 0;
        const magSq = dx * dx + dy * dy;
        if (magSq > 0.001) {
            const mag = Math.sqrt(magSq);
            dx /= mag;
            dy /= mag;
            this.rotation = Math.atan2(dy, dx);
        } else {
            dx = Math.cos(this.rotation);
            dy = Math.sin(this.rotation);
        }

        this.dashDirX = dx;
        this.dashDirY = dy;
        this.dashActiveTimer = 0.18;
        this.dashInvulnTimer = 0.30; // 0.18s dash + 0.12s grace i-frames
        this.dashCooldown = this.dashMaxCooldown;
        this.dashGhostTimer = 0;

        triggerHaptic(12);
        soundManager.play('dash', 'sfx', 0.6);
        this.callbacks.onCreateParticles(this.x, this.y, 8, '#00f5d4');
        return true;
    }

    getDashCooldownPct(): number {
        if (this.dashCooldown <= 0) return 1;
        return Math.max(0, Math.min(1, 1 - this.dashCooldown / this.dashMaxCooldown));
    }

    private spawnDashGhost(): void {
        if (this.dashTrail.length >= 5) {
            // Recycle oldest ghost (slot 0)
            const ghost = this.dashTrail[0];
            for (let i = 0; i < this.dashTrail.length - 1; i++) {
                this.dashTrail[i] = this.dashTrail[i + 1];
            }
            ghost.x = this.x;
            ghost.y = this.y;
            ghost.rotation = this.rotation;
            ghost.alpha = 0.72;
            this.dashTrail[this.dashTrail.length - 1] = ghost;
            return;
        }
        const ghost = this.afterimagePool.pop() ?? { x: 0, y: 0, rotation: 0, alpha: 0 };
        ghost.x = this.x;
        ghost.y = this.y;
        ghost.rotation = this.rotation;
        ghost.alpha = 0.72;
        this.dashTrail.push(ghost);
    }

    levelUp(): void {
        this.xp -= this.xpToNext;
        this.level++;
        this.xpToNext = Math.floor(this.xpToNext * 1.19) + 35;
        this.hp = Math.min(this.hp + this.maxHp * 0.3, this.maxHp);

        triggerHaptic(15);
        this.recalculateStats();
        this.callbacks.onLevelUp();
    }

    update(
        input: InputState,
        spatialHash: SpatialHash<IEnemy>,
        spawnBullet: BulletSpawner,
        frameCount: number,
        worldWidth: number,
        worldHeight: number,
        delta: number = 1,
        walls: Wall[] = [],
        perimeterThickness: number = 32,
        spawnLightningArc?: LightningArcSpawner,
        spawnSeekerMissile?: SeekerMissileSpawner
    ): void {
        if (this.hp <= 0) return;

        const dtSec = delta / 60;

        // Regen
        if (this.hp > 0 && this.regen > 0 && this.hp < this.maxHp) {
            const regenPerFrame = (this.regen / 60) * delta;
            this.hp = Math.min(this.maxHp, this.hp + regenPerFrame);
        }

        // Decay timers
        if (this.teleportCooldown > 0) this.teleportCooldown -= delta;
        if (this.teleportInvincibility > 0) this.teleportInvincibility -= delta;
        if (this.invincibilityTimer > 0) this.invincibilityTimer -= delta;
        if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dtSec);
        if (this.dashInvulnTimer > 0) this.dashInvulnTimer = Math.max(0, this.dashInvulnTimer - dtSec);
        if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dtSec);
        if (this.boostSoundCooldown > 0) this.boostSoundCooldown = Math.max(0, this.boostSoundCooldown - dtSec);

        // Fade dash afterimages (swap-and-pop back to pool)
        for (let i = this.dashTrail.length - 1; i >= 0; i--) {
            const ghost = this.dashTrail[i];
            ghost.alpha -= dtSec * 3.4;
            if (ghost.alpha <= 0) {
                const last = this.dashTrail.length - 1;
                if (i !== last) this.dashTrail[i] = this.dashTrail[last];
                this.dashTrail.pop();
                this.afterimagePool.push(ghost);
            }
        }

        // Trigger Phase Dash from input
        if (input.dash) {
            this.triggerDash(input.moveX, input.moveY);
        }

        const minBound = perimeterThickness + this.radius;
        const maxBoundX = Math.max(minBound, worldWidth - perimeterThickness - this.radius);
        const maxBoundY = Math.max(minBound, worldHeight - perimeterThickness - this.radius);
        const overclockSpeedMult = this.powerups.double_stats > 0 ? 1.3 : 1.0;

        // Movement (Dash overrides standard velocity)
        if (this.dashActiveTimer > 0) {
            this.dashActiveTimer = Math.max(0, this.dashActiveTimer - dtSec);
            this.dashGhostTimer -= dtSec;
            if (this.dashGhostTimer <= 0) {
                this.spawnDashGhost();
                this.dashGhostTimer = 0.032;
            }

            const dashSpeed = this.speed * overclockSpeedMult * 3.2;
            this.x += this.dashDirX * dashSpeed * delta;
            this.y += this.dashDirY * dashSpeed * delta;

            this.x = Math.max(minBound, Math.min(maxBoundX, this.x));
            this.y = Math.max(minBound, Math.min(maxBoundY, this.y));

            if (walls.length > 0) {
                resolveWallCollisionsInPlace(this, this.radius, walls);
            }
        } else {
            const mx = input.moveX;
            const my = input.moveY;
            const magSq = mx * mx + my * my;
            if (magSq > 0.0001) {
                const boostMult = this.speedBoostTimer > 0 ? this.speedBoostMult : 1.0;
                const effectiveSpeed = this.speed * overclockSpeedMult * this.slowMultiplier * boostMult;
                this.x += mx * effectiveSpeed * delta;
                this.y += my * effectiveSpeed * delta;

                this.x = Math.max(minBound, Math.min(maxBoundX, this.x));
                this.y = Math.max(minBound, Math.min(maxBoundY, this.y));

                if (walls.length > 0) {
                    resolveWallCollisionsInPlace(this, this.radius, walls);
                }

                this.rotation = Math.atan2(my, mx);
            }
        }

        // Weapon System (queries SpatialHash)
        this.weaponManager.update(
            delta,
            spatialHash,
            frameCount,
            worldWidth,
            worldHeight,
            spawnBullet,
            spawnLightningArc,
            spawnSeekerMissile
        );

        // Update Powerups
        let statsChanged = false;
        let hasActivePowerups = false;
        const keys = Object.keys(this.powerups) as TimedPowerupKey[];
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            if (this.powerups[key] > 0) {
                hasActivePowerups = true;
                this.powerups[key] -= delta;
                if (this.powerups[key] <= 0) {
                    this.powerups[key] = 0;
                    statsChanged = true;
                }
            }
        }
        if (statsChanged) {
            this.recalculateStats();
            this.callbacks.onUpdateActivePowerups({ ...this.powerups }, { ...this.activeMaxDurations });
        } else if (hasActivePowerups && frameCount % 30 === 0) {
            this.callbacks.onUpdateActivePowerups({ ...this.powerups }, { ...this.activeMaxDurations });
        }
    }

    findNearestEnemy(enemies: IEnemy[]): IEnemy | null {
        let nearest: IEnemy | null = null;
        let minDistSq = 650 * 650;
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (e.hp <= 0) continue;
            const dx = e.x - this.x;
            const dy = e.y - this.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < minDistSq) {
                minDistSq = dSq;
                nearest = e;
            }
        }
        return nearest;
    }

    gainXp(amount: number): void {
        this.xp += amount;
        if (this.xp >= this.xpToNext) {
            this.levelUp();
        }
    }

    takeDamage(amount: number): void {
        if (this.hp <= 0) return;
        if (this.invincibilityTimer > 0) return;
        if (this.dashInvulnTimer > 0) return;
        if (this.powerups.invulnerability > 0) return;
        if (this.teleportInvincibility > 0) return;

        this.hp = Math.max(0, this.hp - amount);
        this.invincibilityTimer = 60;
        triggerHaptic(20);
        soundManager.play('damage', 'sfx', 0.4);
        this.callbacks.onCreateParticles(this.x, this.y, 6, CONFIG.COLORS.danger);
        this.callbacks.onPlayerDamaged?.();
        this.syncStats();
        if (this.hp <= 0) {
            this.callbacks.onGameOver();
        }
    }

    takeHazardDamage(amount: number): void {
        if (this.hp <= 0) return;
        if (this.dashInvulnTimer > 0) return;
        if (this.powerups.invulnerability > 0) return;
        if (this.teleportInvincibility > 0) return;

        this.hp = Math.max(0, this.hp - amount);
        if (this.hp <= 0) {
            this.syncStats();
            this.callbacks.onGameOver();
        }
    }

    applyPowerup(type: PowerupType, durationFrames: number): void {
        if (type === 'emp_nuke') {
            this.callbacks.onEmpNuke?.();
            this.callbacks.onCreateParticles(this.x, this.y, 24, '#00f5d4');
            return;
        }
        if (type === 'medkit') {
            const healAmount = Math.round(this.maxHp * 0.35);
            this.hp = Math.min(this.maxHp, this.hp + healAmount);
            this.slowMultiplier = 1.0;
            soundManager.play('medkit', 'sfx', 0.75);
            this.callbacks.onMedkit?.(healAmount);
            this.callbacks.onCreateParticles(this.x, this.y, 18, '#70e000');
            this.syncStats();
            return;
        }

        if (type === 'magnet') {
            this.callbacks.onMagnetVacuum?.();
        } else if (type === 'time_freeze') {
            soundManager.play('time_freeze', 'sfx', 0.75);
            this.callbacks.onTimeFreeze?.(durationFrames);
        }

        this.powerups[type] = durationFrames;
        this.activeMaxDurations[type] = durationFrames;
        this.recalculateStats();
        this.callbacks.onUpdateActivePowerups({ ...this.powerups }, { ...this.activeMaxDurations });
        this.callbacks.onCreateParticles(this.x, this.y, 18, '#ffffff');
    }

    syncStats(): void {
        this.callbacks.onUpdateStats(this.hp, this.maxHp, this.xp, this.xpToNext, this.level, this.damage);
        this.callbacks.onUpdateActivePowerups({ ...this.powerups }, { ...this.activeMaxDurations });
    }

    hasInvulnerabilityShield(): boolean {
        return this.powerups.invulnerability > 0;
    }
}
