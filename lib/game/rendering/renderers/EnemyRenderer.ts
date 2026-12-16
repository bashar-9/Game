import { SpriteKey } from '../../../sprites/manifest';
import { spriteManager } from '../../AssetCache';
import { Camera } from '../../Camera';
import { Enemy } from '../../enemies/Enemy';
import { EnemyType } from '../../enemies/types';

const ENEMY_SPRITE_KEYS: Record<EnemyType, SpriteKey> = {
    basic: 'enemy_basic',
    swarm: 'enemy_swarm',
    tank: 'enemy_tank',
    dasher: 'enemy_dasher',
    shooter: 'enemy_shooter',
    splitter: 'enemy_splitter',
    boss: 'enemy_boss',
};

function lerpAngle(prev: number, curr: number, alpha: number): number {
    let diff = curr - prev;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return prev + diff * alpha;
}

function getEnemyDrawSize(enemy: Enemy, nativeSize: number): number {
    if (enemy.type === 'boss') {
        return Math.max(84, Math.round(enemy.radius * 2.2));
    }
    if (enemy.isElite) {
        return Math.round(nativeSize * 1.25);
    }
    if (enemy.type === 'tank' && enemy.radius < 20) return 36;
    if (enemy.type === 'splitter' && enemy.radius < 13) return 28;
    if (enemy.type === 'swarm' && enemy.radius < 7) return 18;
    if (
        (enemy.type === 'basic' || enemy.type === 'dasher' || enemy.type === 'shooter') &&
        enemy.radius < 10
    ) {
        return 24;
    }
    return nativeSize;
}

export class EnemyRenderer {
    static drawAll(
        ctx: CanvasRenderingContext2D,
        enemies: Enemy[],
        alpha: number,
        frames: number,
        camera: Camera,
        dpr: number,
        camX: number,
        camY: number
    ): void {
        const len = enemies.length;
        for (let i = 0; i < len; i++) {
            const enemy = enemies[i];
            const ex = enemy.prevX + (enemy.x - enemy.prevX) * alpha;
            const ey = enemy.prevY + (enemy.y - enemy.prevY) * alpha;

            if (!camera.isCircleVisible(ex, ey, enemy.radius, 80)) {
                continue;
            }

            EnemyRenderer.drawOne(ctx, enemy, ex, ey, alpha, frames, dpr, camX, camY);
        }
    }

    static draw(
        ctx: CanvasRenderingContext2D,
        enemy: Enemy,
        alpha: number = 1,
        frames: number = 0
    ): void {
        const ex = enemy.prevX + (enemy.x - enemy.prevX) * alpha;
        const ey = enemy.prevY + (enemy.y - enemy.prevY) * alpha;
        EnemyRenderer.drawOne(ctx, enemy, ex, ey, alpha, frames);
    }

    private static drawOne(
        ctx: CanvasRenderingContext2D,
        enemy: Enemy,
        ex: number,
        ey: number,
        alpha: number,
        frames: number,
        dpr?: number,
        camX?: number,
        camY?: number
    ): void {
        const erot = lerpAngle(enemy.prevRotation, enemy.rotation, alpha);
        const cos = Math.cos(erot);
        const sin = Math.sin(erot);
        const spriteKey = ENEMY_SPRITE_KEYS[enemy.type] ?? 'enemy_basic';
        const sprite =
            enemy.hitFlashTimer > 0
                ? spriteManager.getFlash(spriteKey)
                : spriteManager.get(spriteKey);

        const drawSize = getEnemyDrawSize(enemy, sprite.width);
        const halfSize = drawSize * 0.5;
        const hasTransformArgs = dpr !== undefined && camX !== undefined && camY !== undefined;

        // 1. Charge / Aim Telegraphs (drawn beneath unit sprite)
        if (enemy.telegraphProgress > 0) {
            const prog = Math.max(0, Math.min(1, enemy.telegraphProgress));
            if (enemy.type === 'shooter') {
                const beamLen = 320;
                const step = 16;
                const hot = prog > 0.72 && frames % 4 < 2;
                ctx.fillStyle = hot ? '#ffb703' : '#ff2a6d';
                ctx.globalAlpha = 0.45 + prog * 0.5;
                for (let d = enemy.radius + 8; d < beamLen; d += step) {
                    const lx = Math.round(ex + cos * d) - 2;
                    const ly = Math.round(ey + sin * d) - 2;
                    ctx.fillRect(lx, ly, 4, 4);
                }
                const muzzleX = Math.round(ex + cos * (enemy.radius + 6)) - 3;
                const muzzleY = Math.round(ey + sin * (enemy.radius + 6)) - 3;
                ctx.fillStyle = '#ffb703';
                ctx.fillRect(muzzleX, muzzleY, 6, 6);
                ctx.globalAlpha = 1.0;
            } else if (enemy.type === 'boss' && enemy.aiState === 'aim') {
                const warnHot = prog > 0.72 && frames % 4 < 2;
                const ringR = Math.round(enemy.radius + 10 + prog * 24);
                ctx.strokeStyle = warnHot ? '#ffb703' : '#ff2a6d';
                ctx.lineWidth = 2;
                ctx.globalAlpha = 0.45 + prog * 0.5;
                ctx.beginPath();
                ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
                ctx.stroke();

                const tickCount = 10;
                const spin = frames * 0.08;
                ctx.fillStyle = warnHot ? '#ffffff' : '#ffb703';
                for (let k = 0; k < tickCount; k++) {
                    const a = spin + (k * Math.PI * 2) / tickCount;
                    const tx = Math.round(ex + Math.cos(a) * ringR) - 2;
                    const ty = Math.round(ey + Math.sin(a) * ringR) - 2;
                    ctx.fillRect(tx, ty, 4, 4);
                }
                ctx.globalAlpha = 1.0;
            } else if (enemy.type === 'dasher' || enemy.type === 'boss') {
                const lungeLen = enemy.type === 'boss' ? 280 : 185;
                const step = 18;
                const warnHot = prog > 0.7 && frames % 4 < 2;
                ctx.fillStyle = warnHot ? '#ffffff' : enemy.type === 'boss' ? '#ff2a6d' : '#ffb703';
                ctx.globalAlpha = 0.4 + prog * 0.55;
                for (let d = enemy.radius + 10; d < lungeLen; d += step) {
                    const lx = Math.round(ex + cos * d) - 2;
                    const ly = Math.round(ey + sin * d) - 2;
                    ctx.fillRect(lx, ly, 5, 5);
                }

                // Shrinking pixel charge ring around enemy
                const ringR = Math.round(enemy.radius + 18 * (1 - prog * 0.65));
                ctx.strokeStyle = warnHot ? '#ff2a6d' : '#ffb703';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
                ctx.stroke();
                ctx.globalAlpha = 1.0;
            }
        }

        // 2. Rotated Enemy Sprite
        if (hasTransformArgs) {
            ctx.setTransform(
                dpr * cos,
                dpr * sin,
                -dpr * sin,
                dpr * cos,
                dpr * (ex - camX),
                dpr * (ey - camY)
            );
            ctx.drawImage(sprite, -halfSize, -halfSize, drawSize, drawSize);
            ctx.setTransform(dpr, 0, 0, dpr, -camX * dpr, -camY * dpr);
        } else {
            ctx.save();
            ctx.translate(ex, ey);
            ctx.rotate(erot);
            ctx.drawImage(sprite, -halfSize, -halfSize, drawSize, drawSize);
            ctx.restore();
        }

        // 3. Elite Golden Pixel Brackets & Crown
        if (enemy.isElite) {
            const boxR = Math.round(halfSize) + 2;
            const left = Math.round(ex) - boxR;
            const right = Math.round(ex) + boxR;
            const top = Math.round(ey) - boxR;
            const bottom = Math.round(ey) + boxR;
            const arm = 6;

            ctx.fillStyle = frames % 16 < 8 ? '#ffb703' : '#ffd166';
            // Top-left
            ctx.fillRect(left, top, arm, 2);
            ctx.fillRect(left, top, 2, arm);
            // Top-right
            ctx.fillRect(right - arm, top, arm, 2);
            ctx.fillRect(right - 2, top, 2, arm);
            // Bottom-left
            ctx.fillRect(left, bottom - 2, arm, 2);
            ctx.fillRect(left, bottom - arm, 2, arm);
            // Bottom-right
            ctx.fillRect(right - arm, bottom - 2, arm, 2);
            ctx.fillRect(right - 2, bottom - arm, 2, arm);

            // Tiny 8-bit 3-prong pixel crown above elite
            const cx = Math.round(ex);
            const cy = top - 7;
            ctx.fillStyle = '#05070e';
            ctx.fillRect(cx - 6, cy - 1, 12, 7);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(cx - 5, cy + 3, 10, 2);
            ctx.fillRect(cx - 5, cy, 2, 3);
            ctx.fillRect(cx - 1, cy - 1, 2, 4);
            ctx.fillRect(cx + 3, cy, 2, 3);
        }

        // 4. Crisp 2-Tone Pixel HP Bar for Damaged Non-Boss Enemies
        if (enemy.type !== 'boss' && enemy.hp < enemy.maxHp && enemy.hp > 0) {
            const bw = Math.max(22, Math.round(enemy.radius * 2));
            const bh = 4;
            const bx = Math.round(ex - bw * 0.5);
            const by = Math.round(ey - halfSize - (enemy.isElite ? 15 : 8));
            const pct = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
            const fillW = Math.max(1, Math.round(bw * pct));

            // 1px dark outline
            ctx.fillStyle = '#05070e';
            ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);

            // Empty track
            ctx.fillStyle = '#2b0912';
            ctx.fillRect(bx, by, bw, bh);

            // 2-tone fill (bright highlight top 2px + deeper shadow bottom 2px)
            if (enemy.isElite) {
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(bx, by, fillW, 2);
                ctx.fillStyle = '#d97706';
                ctx.fillRect(bx, by + 2, fillW, 2);
            } else if (pct <= 0.3) {
                ctx.fillStyle = '#ff4d6d';
                ctx.fillRect(bx, by, fillW, 2);
                ctx.fillStyle = '#b91c1c';
                ctx.fillRect(bx, by + 2, fillW, 2);
            } else {
                ctx.fillStyle = '#70e000';
                ctx.fillRect(bx, by, fillW, 2);
                ctx.fillStyle = '#38b000';
                ctx.fillRect(bx, by + 2, fillW, 2);
            }
        }
    }
}
