import { spriteManager } from '../../AssetCache';
import { Bullet } from '../../Bullet';
import { Camera } from '../../Camera';
import { EnemyBullet, SeekerMissile } from '../../types';

function lerpAngle(prev: number, curr: number, alpha: number): number {
    let diff = curr - prev;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return prev + diff * alpha;
}

export class BulletRenderer {
    static drawPlayerBullets(
        ctx: CanvasRenderingContext2D,
        bullets: Bullet[],
        alpha: number,
        camera: Camera,
        dpr: number,
        camX: number,
        camY: number
    ): void {
        const len = bullets.length;
        if (len === 0) return;

        const standardSprite = spriteManager.get('bullet_player');
        const critSprite = spriteManager.get('bullet_crit');
        let touchedTransform = false;

        for (let i = 0; i < len; i++) {
            const b = bullets[i];
            const bx = b.prevX + (b.x - b.prevX) * alpha;
            const by = b.prevY + (b.y - b.prevY) * alpha;

            if (!camera.isCircleVisible(bx, by, b.radius, 24)) {
                continue;
            }

            const sprite = b.isCrit ? critSprite : standardSprite;
            const drawSize = Math.max(12, Math.round(b.radius * 3.2));
            const halfSize = drawSize * 0.5;
            const angle = Math.atan2(b.vy, b.vx);
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            ctx.setTransform(
                dpr * cos,
                dpr * sin,
                -dpr * sin,
                dpr * cos,
                dpr * (bx - camX),
                dpr * (by - camY)
            );
            ctx.drawImage(sprite, -halfSize, -halfSize, drawSize, drawSize);
            touchedTransform = true;
        }

        if (touchedTransform) {
            ctx.setTransform(dpr, 0, 0, dpr, -camX * dpr, -camY * dpr);
        }
    }

    static drawEnemyBullets(
        ctx: CanvasRenderingContext2D,
        enemyBullets: EnemyBullet[],
        alpha: number,
        camera: Camera,
        dpr: number,
        camX: number,
        camY: number
    ): void {
        const len = enemyBullets.length;
        if (len === 0) return;

        const enemySprite = spriteManager.get('bullet_enemy');
        let touchedTransform = false;

        for (let i = 0; i < len; i++) {
            const b = enemyBullets[i];
            const bx = b.prevX + (b.x - b.prevX) * alpha;
            const by = b.prevY + (b.y - b.prevY) * alpha;

            if (!camera.isCircleVisible(bx, by, b.radius, 24)) {
                continue;
            }

            const drawSize = Math.max(14, Math.round(b.radius * 2.8));
            const halfSize = drawSize * 0.5;
            const angle = Math.atan2(b.vy, b.vx);
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            ctx.setTransform(
                dpr * cos,
                dpr * sin,
                -dpr * sin,
                dpr * cos,
                dpr * (bx - camX),
                dpr * (by - camY)
            );
            ctx.drawImage(enemySprite, -halfSize, -halfSize, drawSize, drawSize);
            touchedTransform = true;
        }

        if (touchedTransform) {
            ctx.setTransform(dpr, 0, 0, dpr, -camX * dpr, -camY * dpr);
        }
    }

    static drawMissiles(
        ctx: CanvasRenderingContext2D,
        missiles: SeekerMissile[],
        alpha: number,
        camera: Camera,
        dpr: number,
        camX: number,
        camY: number
    ): void {
        const len = missiles.length;
        if (len === 0) return;

        const missileSprite = spriteManager.get('bullet_missile');
        let touchedTransform = false;

        for (let i = 0; i < len; i++) {
            const m = missiles[i];
            const mx = m.prevX + (m.x - m.prevX) * alpha;
            const my = m.prevY + (m.y - m.prevY) * alpha;

            if (!camera.isCircleVisible(mx, my, 10, 28)) {
                continue;
            }

            const angle = lerpAngle(m.prevRotation ?? 0, m.rotation ?? 0, alpha);
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const drawSize = 18;
            const halfSize = drawSize * 0.5;

            // Crisp pixel thruster dot trail behind missile (in local rotated space: negative X)
            ctx.setTransform(
                dpr * cos,
                dpr * sin,
                -dpr * sin,
                dpr * cos,
                dpr * (mx - camX),
                dpr * (my - camY)
            );

            ctx.fillStyle = '#ffb703';
            ctx.fillRect(-halfSize - 4, -2, 4, 4);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(-halfSize - 9, -1, 3, 2);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-halfSize - 2, -1, 2, 2);

            ctx.drawImage(missileSprite, -halfSize, -halfSize, drawSize, drawSize);
            touchedTransform = true;
        }

        if (touchedTransform) {
            ctx.setTransform(dpr, 0, 0, dpr, -camX * dpr, -camY * dpr);
        }
    }

    static draw(ctx: CanvasRenderingContext2D, bullet: Bullet, alpha: number = 1): void {
        const bx = bullet.prevX + (bullet.x - bullet.prevX) * alpha;
        const by = bullet.prevY + (bullet.y - bullet.prevY) * alpha;
        const sprite = spriteManager.get(bullet.isCrit ? 'bullet_crit' : 'bullet_player');
        const drawSize = Math.max(12, Math.round(bullet.radius * 3.2));
        const halfSize = drawSize * 0.5;
        const angle = Math.atan2(bullet.vy, bullet.vx);

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(angle);
        ctx.drawImage(sprite, -halfSize, -halfSize, drawSize, drawSize);
        ctx.restore();
    }
}
