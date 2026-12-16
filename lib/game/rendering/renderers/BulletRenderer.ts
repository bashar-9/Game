import { spriteManager } from '../../AssetCache';
import { Bullet } from '../../Bullet';
import { Camera } from '../../Camera';
import { EnemyBullet } from '../../types';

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
