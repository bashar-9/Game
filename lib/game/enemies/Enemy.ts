import { BASE_STATS, DIFFICULTY_SETTINGS, CONFIG } from '../../config';
import { DifficultyMode, IPlayer } from '../types';
import { EnemyAIState, EnemyType, IEnemy } from './types';
import { SpatialHash } from '../SpatialHash';
import {
    getDifficultyCurve,
    getEnemyDamageScale,
    getEnemyHpScale
} from '../managers/DifficultyManager';
import { Wall, getWallAtPoint, resolveWallCollisionsInPlace } from '../../maps';

export type EnemyBulletSpawner = (
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    damage: number,
    color: string
) => void;

let nextEnemyUid = 1;

export class Enemy implements IEnemy {
    uid: number = 0;
    x!: number;
    y!: number;
    prevX!: number;
    prevY!: number;
    rotation!: number;
    prevRotation!: number;
    type!: EnemyType;
    isElite!: boolean;
    hitFlashTimer!: number;
    aiState!: EnemyAIState;
    telegraphProgress!: number;

    pushX!: number;
    pushY!: number;
    radius!: number;
    speed!: number;
    hp!: number;
    maxHp!: number;
    xpValue!: number;
    damage!: number;
    mass!: number;
    color!: string;
    killedByShield!: boolean;
    hazardSlowMult: number = 1.0;

    // AI internal state
    private aiTimer: number = 0;
    private aiCooldown: number = 0;
    private dashDirX: number = 1;
    private dashDirY: number = 0;
    private bossPatternIndex: number = 0;
    private bossSpiralPhase: number = 0;
    private slideSign: number = 1;
    private slideTimer: number = 0;

    onHitCallback?: (x: number, y: number, amount: number, isCrit: boolean) => void;

    private static readonly separationScratch: Enemy[] = [];

    constructor(
        type: EnemyType = 'basic',
        spawnX: number = 0,
        spawnY: number = 0,
        playerLevel: number = 1,
        diffMode: DifficultyMode = 'easy',
        gameTime: number = 0,
        isElite: boolean = false
    ) {
        this.reset(type, spawnX, spawnY, playerLevel, diffMode, gameTime, isElite);
    }

    reset(
        type: EnemyType,
        spawnX: number,
        spawnY: number,
        playerLevel: number,
        diffMode: DifficultyMode,
        gameTime: number,
        isElite: boolean = false
    ): void {
        this.uid = nextEnemyUid++;
        this.x = spawnX;
        this.y = spawnY;
        this.prevX = spawnX;
        this.prevY = spawnY;
        this.rotation = 0;
        this.prevRotation = 0;

        this.type = type;
        this.isElite = isElite && type !== 'boss';
        this.hitFlashTimer = 0;
        this.aiState = 'chase';
        this.telegraphProgress = 0;

        this.pushX = 0;
        this.pushY = 0;
        this.killedByShield = false;

        this.aiTimer = 0;
        this.aiCooldown =
            type === 'dasher'
                ? 0.7 + Math.random() * 0.5
                : type === 'shooter'
                    ? 0.5 + Math.random() * 0.7
                    : type === 'boss'
                        ? 1.7
                        : 0;
        this.dashDirX = 1;
        this.dashDirY = 0;
        this.bossPatternIndex = 0;
        this.bossSpiralPhase = 0;
        this.slideSign = (this.uid & 1) === 0 ? 1 : -1;
        this.slideTimer = 0;

        const stats = BASE_STATS.enemies[type];
        const settings = DIFFICULTY_SETTINGS[diffMode];

        this.radius = type === 'boss'
            ? stats.radius
            : (CONFIG.IS_MOBILE ? stats.radiusMobile : stats.radius);

        const jitter = type === 'swarm'
            ? Math.random() * 0.45
            : type === 'basic'
                ? Math.random() * 0.25
                : 0;
        this.speed = (stats.speedBase + jitter) * settings.speedMult;

        this.hp = getEnemyHpScale(stats.hpBase, gameTime, playerLevel, diffMode);
        this.damage = getEnemyDamageScale(stats.damageBase, gameTime, diffMode);
        const curve = getDifficultyCurve(gameTime);
        this.xpValue = Math.max(
            1,
            Math.floor(stats.xpValue * settings.xpMult * (1 + (curve - 1) * 0.25))
        );
        this.mass = stats.mass;

        if (this.isElite) {
            this.hp *= 4.5;
            this.radius *= 1.25;
            this.mass *= 1.8;
            this.xpValue *= 6;
            this.damage *= 1.35;
        }

        this.maxHp = this.hp;

        switch (type) {
            case 'swarm':
                this.color = CONFIG.COLORS.swarmForEnemy;
                break;
            case 'tank':
                this.color = CONFIG.COLORS.tankEnemy;
                break;
            case 'dasher':
                this.color = '#ff5400';
                break;
            case 'shooter':
                this.color = '#70e000';
                break;
            case 'splitter':
                this.color = '#ff6b4a';
                break;
            case 'boss':
                this.color = '#ff2a6d';
                break;
            default:
                this.color = CONFIG.COLORS.standardEnemy;
                break;
        }
    }

    snapshot(): void {
        this.prevX = this.x;
        this.prevY = this.y;
        this.prevRotation = this.rotation;
    }

    takeHit(amount: number, isCrit: boolean = false): void {
        this.hp -= amount;
        this.hitFlashTimer = 0.08;
        this.onHitCallback?.(this.x, this.y - this.radius * 0.65, amount, isCrit);
    }

    update(
        player: IPlayer,
        spatialHash: SpatialHash<Enemy>,
        delta: number = 1,
        walls: Wall[] = [],
        worldWidth: number = 4000,
        worldHeight: number = 4000,
        spawnEnemyBullet?: EnemyBulletSpawner,
        perimeterThickness: number = 32
    ): void {
        const dtSec = delta / 60;
        if (this.hitFlashTimer > 0) {
            this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dtSec);
        }
        if (this.slideTimer > 0) {
            this.slideTimer = Math.max(0, this.slideTimer - dtSec);
        }

        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const distSq = dx * dx + dy * dy;
        const dist = distSq > 0.0001 ? Math.sqrt(distSq) : 0.0001;
        const dirX = dx / dist;
        const dirY = dy / dist;
        const angleToPlayer = Math.atan2(dy, dx);

        let moveVx = dirX * this.speed;
        let moveVy = dirY * this.speed;

        if (this.type === 'dasher') {
            if (this.aiState === 'chase') {
                this.rotation = angleToPlayer;
                this.telegraphProgress = 0;
                this.aiCooldown = Math.max(0, this.aiCooldown - dtSec);
                if (this.aiCooldown <= 0 && dist < 260) {
                    this.aiState = 'windup';
                    this.aiTimer = 0.45;
                    this.dashDirX = dirX;
                    this.dashDirY = dirY;
                    moveVx = 0;
                    moveVy = 0;
                }
            } else if (this.aiState === 'windup') {
                this.aiTimer -= dtSec;
                if (this.aiTimer > 0.14) {
                    this.dashDirX = dirX;
                    this.dashDirY = dirY;
                    this.rotation = angleToPlayer;
                }
                this.telegraphProgress = Math.min(1, Math.max(0, 1 - this.aiTimer / 0.45));
                moveVx = 0;
                moveVy = 0;
                if (this.aiTimer <= 0) {
                    this.aiState = 'dash';
                    this.aiTimer = 0.34;
                    this.telegraphProgress = 0;
                }
            } else if (this.aiState === 'dash') {
                this.aiTimer -= dtSec;
                this.telegraphProgress = 0;
                this.rotation = Math.atan2(this.dashDirY, this.dashDirX);
                moveVx = this.dashDirX * this.speed * 3.2;
                moveVy = this.dashDirY * this.speed * 3.2;
                if (this.aiTimer <= 0) {
                    this.aiState = 'cooldown';
                    this.aiTimer = 1.4;
                }
            } else {
                this.aiTimer -= dtSec;
                this.telegraphProgress = 0;
                this.rotation = angleToPlayer;
                moveVx = dirX * this.speed * 0.45;
                moveVy = dirY * this.speed * 0.45;
                if (this.aiTimer <= 0) {
                    this.aiState = 'chase';
                    this.aiCooldown = 1.1;
                }
            }
        } else if (this.type === 'shooter') {
            if (this.aiState === 'chase' || this.aiState === 'cooldown') {
                this.rotation = angleToPlayer;
                this.telegraphProgress = 0;
                if (this.aiState === 'cooldown') {
                    this.aiTimer -= dtSec;
                    if (this.aiTimer <= 0) this.aiState = 'chase';
                } else {
                    this.aiCooldown = Math.max(0, this.aiCooldown - dtSec);
                }

                if (dist > 340) {
                    moveVx = dirX * this.speed;
                    moveVy = dirY * this.speed;
                } else if (dist < 240) {
                    moveVx = -dirX * this.speed * 0.65;
                    moveVy = -dirY * this.speed * 0.65;
                } else {
                    moveVx = -dirY * this.slideSign * this.speed * 0.45;
                    moveVy = dirX * this.slideSign * this.speed * 0.45;
                }

                if (this.aiState === 'chase' && this.aiCooldown <= 0 && dist <= 420) {
                    this.aiState = 'aim';
                    this.aiTimer = 0.55;
                    this.dashDirX = dirX;
                    this.dashDirY = dirY;
                }
            } else if (this.aiState === 'aim') {
                this.aiTimer -= dtSec;
                if (this.aiTimer > 0.14) {
                    this.dashDirX = dirX;
                    this.dashDirY = dirY;
                    this.rotation = angleToPlayer;
                } else {
                    this.rotation = Math.atan2(this.dashDirY, this.dashDirX);
                }
                this.telegraphProgress = Math.min(1, Math.max(0, 1 - this.aiTimer / 0.55));
                moveVx = 0;
                moveVy = 0;

                if (this.aiTimer <= 0) {
                    if (spawnEnemyBullet) {
                        const bulletSpeed = 5.0;
                        spawnEnemyBullet(
                            this.x + this.dashDirX * (this.radius + 4),
                            this.y + this.dashDirY * (this.radius + 4),
                            this.dashDirX * bulletSpeed,
                            this.dashDirY * bulletSpeed,
                            5,
                            this.damage * 0.85,
                            '#70e000'
                        );
                    }
                    this.telegraphProgress = 0;
                    this.aiState = 'cooldown';
                    this.aiTimer = 1.65;
                    this.aiCooldown = 1.65;
                }
            }
        } else if (this.type === 'boss') {
            const enraged = this.hp <= this.maxHp * 0.5;
            const phaseSpeedMult = enraged ? 1.22 : 1.0;

            if (this.aiState === 'chase') {
                this.rotation = angleToPlayer;
                this.telegraphProgress = 0;
                moveVx = dirX * this.speed * phaseSpeedMult;
                moveVy = dirY * this.speed * phaseSpeedMult;
                this.aiCooldown -= dtSec;
                if (this.aiCooldown <= 0) {
                    if (this.bossPatternIndex === 0) {
                        this.aiState = 'aim';
                        this.aiTimer = enraged ? 0.5 : 0.65;
                    } else {
                        this.aiState = 'windup';
                        this.aiTimer = enraged ? 0.5 : 0.62;
                        this.dashDirX = dirX;
                        this.dashDirY = dirY;
                    }
                }
            } else if (this.aiState === 'aim') {
                this.aiTimer -= dtSec;
                this.rotation = angleToPlayer;
                const aimTotal = enraged ? 0.5 : 0.65;
                this.telegraphProgress = Math.min(1, Math.max(0, 1 - this.aiTimer / aimTotal));
                moveVx = dirX * this.speed * 0.25;
                moveVy = dirY * this.speed * 0.25;
                if (this.aiTimer <= 0) {
                    if (spawnEnemyBullet) {
                        const bulletCount = enraged ? 12 : 10;
                        const bulletSpeed = enraged ? 5.6 : 4.8;
                        for (let k = 0; k < bulletCount; k++) {
                            const a = this.bossSpiralPhase + k * ((Math.PI * 2) / bulletCount);
                            spawnEnemyBullet(
                                this.x + Math.cos(a) * (this.radius * 0.7),
                                this.y + Math.sin(a) * (this.radius * 0.7),
                                Math.cos(a) * bulletSpeed,
                                Math.sin(a) * bulletSpeed,
                                6,
                                this.damage * 0.8,
                                '#ff2a6d'
                            );
                        }
                    }
                    this.bossSpiralPhase += 0.38;
                    this.bossPatternIndex = 1;
                    this.telegraphProgress = 0;
                    this.aiState = 'cooldown';
                    this.aiTimer = enraged ? 0.75 : 1.0;
                }
            } else if (this.aiState === 'windup') {
                this.aiTimer -= dtSec;
                const windupTotal = enraged ? 0.5 : 0.62;
                if (this.aiTimer > 0.16) {
                    this.dashDirX = dirX;
                    this.dashDirY = dirY;
                    this.rotation = angleToPlayer;
                }
                this.telegraphProgress = Math.min(1, Math.max(0, 1 - this.aiTimer / windupTotal));
                moveVx = 0;
                moveVy = 0;
                if (this.aiTimer <= 0) {
                    this.aiState = 'dash';
                    this.aiTimer = 0.45;
                    this.telegraphProgress = 0;
                }
            } else if (this.aiState === 'dash') {
                this.aiTimer -= dtSec;
                this.telegraphProgress = 0;
                this.rotation = Math.atan2(this.dashDirY, this.dashDirX);
                moveVx = this.dashDirX * this.speed * 3.1 * phaseSpeedMult;
                moveVy = this.dashDirY * this.speed * 3.1 * phaseSpeedMult;
                if (this.aiTimer <= 0) {
                    this.bossPatternIndex = 0;
                    this.aiState = 'cooldown';
                    this.aiTimer = enraged ? 0.75 : 1.1;
                }
            } else {
                this.aiTimer -= dtSec;
                this.telegraphProgress = 0;
                this.rotation = angleToPlayer;
                moveVx = dirX * this.speed * 0.55;
                moveVy = dirY * this.speed * 0.55;
                if (this.aiTimer <= 0) {
                    this.aiState = 'chase';
                    this.aiCooldown = enraged ? 1.5 : 2.1;
                }
            }
        } else {
            this.aiState = 'chase';
            this.telegraphProgress = 0;
            this.rotation = angleToPlayer;
        }

        // Apply movement + knockback
        const beforeX = this.x;
        const beforeY = this.y;
        const slowScale = this.hazardSlowMult;
        this.x += (moveVx * slowScale + this.pushX) * delta;
        this.y += (moveVy * slowScale + this.pushY) * delta;

        const minBound = perimeterThickness + this.radius;
        const maxBoundX = Math.max(minBound, worldWidth - perimeterThickness - this.radius);
        const maxBoundY = Math.max(minBound, worldHeight - perimeterThickness - this.radius);
        if (this.x < minBound) this.x = minBound;
        else if (this.x > maxBoundX) this.x = maxBoundX;
        if (this.y < minBound) this.y = minBound;
        else if (this.y > maxBoundY) this.y = maxBoundY;

        // Wall collision + perpendicular wall-sliding steering
        if (walls.length > 0) {
            resolveWallCollisionsInPlace(this, this.radius, walls);

            const moveMagSq = moveVx * moveVx + moveVy * moveVy;
            if (moveMagSq > 0.04) {
                const moveMag = Math.sqrt(moveMagSq);
                const ux = moveVx / moveMag;
                const uy = moveVy / moveMag;
                const actualDx = this.x - beforeX;
                const actualDy = this.y - beforeY;
                const forwardProgress = actualDx * ux + actualDy * uy;

                if (forwardProgress < moveMag * delta * 0.4) {
                    if (this.slideTimer <= 0) {
                        const probeX = this.x + (-uy * this.slideSign) * (this.radius + 14);
                        const probeY = this.y + (ux * this.slideSign) * (this.radius + 14);
                        if (getWallAtPoint(probeX, probeY, walls, false)) {
                            this.slideSign = -this.slideSign;
                        }
                        this.slideTimer = 0.6;
                    }
                    const slideSpeed = this.speed * 0.9 * delta;
                    this.x += -uy * this.slideSign * slideSpeed;
                    this.y += ux * this.slideSign * slideSpeed;
                    resolveWallCollisionsInPlace(this, this.radius, walls);
                }
            }
        }

        // Decay push
        const decayFactor = Math.pow(0.8, delta);
        this.pushX *= decayFactor;
        this.pushY *= decayFactor;

        // Soft separation via zero-alloc SpatialHash.queryInto
        const nearbyCount = spatialHash.queryInto(this.x, this.y, this.radius, Enemy.separationScratch);
        for (let i = 0; i < nearbyCount; i++) {
            const other = Enemy.separationScratch[i];
            if (other === this || other.hp <= 0) continue;

            const sdx = this.x - other.x;
            const sdy = this.y - other.y;
            const sDistSq = sdx * sdx + sdy * sdy;
            const radSum = this.radius + other.radius;

            if (sDistSq < radSum * radSum) {
                const sDist = Math.sqrt(sDistSq);
                if (sDist < 0.01) {
                    const angle = (this.uid % 16) * (Math.PI / 8);
                    const push = this.type === 'boss' ? 0 : 1.5;
                    this.x += Math.cos(angle) * push;
                    this.y += Math.sin(angle) * push;
                    other.x -= Math.cos(angle) * 1.5;
                    other.y -= Math.sin(angle) * 1.5;
                    continue;
                }

                const overlapRatio = (radSum - sDist) / radSum;
                const strength = 1.45 * delta;
                const nx = sdx / sDist;
                const ny = sdy / sDist;
                const rawForce = Math.max(0.45, overlapRatio * strength);
                const totalMass = this.mass + other.mass;
                const selfRatio = other.mass / totalMass;
                const otherRatio = this.mass / totalMass;

                this.x += nx * rawForce * selfRatio;
                this.y += ny * rawForce * selfRatio;
                other.x -= nx * rawForce * otherRatio;
                other.y -= ny * rawForce * otherRatio;
            }
        }

        // Player contact collision
        const shieldActive = player.hasInvulnerabilityShield();
        const effectivePlayerRadius = shieldActive ? player.radius * 4.5 : player.radius;
        const contactRad = effectivePlayerRadius + this.radius;

        if (distSq < contactRad * contactRad) {
            if (shieldActive) {
                if (this.type !== 'boss') {
                    this.hp = 0;
                    this.killedByShield = true;
                } else {
                    this.takeHit(Math.max(40, this.maxHp * 0.04));
                }
            } else {
                player.takeDamage(this.damage);
            }
            const knockScale = this.type === 'boss' ? 0.15 : 1.0;
            this.pushX = -dirX * 14 * knockScale;
            this.pushY = -dirY * 14 * knockScale;
        }
    }
}
