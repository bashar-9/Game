import { SpriteKey } from '../../../sprites/manifest';
import { spriteManager } from '../../AssetCache';
import { Camera } from '../../Camera';
import { Pickup } from '../../Pickup';

function getPickupSpriteKey(pickup: Pickup): SpriteKey {
    if (pickup.type === 'powerup') {
        if (pickup.powerupType === 'double_stats') return 'pickup_double_stats';
        if (pickup.powerupType === 'invulnerability') return 'pickup_invulnerability';
        return 'pickup_magnet';
    }
    if (pickup.tier >= 3) return 'pickup_xp_3';
    if (pickup.tier === 2) return 'pickup_xp_2';
    return 'pickup_xp_1';
}

export class PickupRenderer {
    static drawAll(
        ctx: CanvasRenderingContext2D,
        pickups: Pickup[],
        alpha: number,
        frames: number,
        camera: Camera
    ): void {
        const len = pickups.length;
        for (let i = 0; i < len; i++) {
            const p = pickups[i];
            const px = p.prevX + (p.x - p.prevX) * alpha;
            const py = p.prevY + (p.y - p.prevY) * alpha;

            if (!camera.isCircleVisible(px, py, 16, 24)) {
                continue;
            }

            PickupRenderer.drawAt(ctx, p, px, py, frames);
        }
    }

    static draw(
        ctx: CanvasRenderingContext2D,
        pickup: Pickup,
        alpha: number = 1,
        frames: number = 0
    ): void {
        const px = pickup.prevX + (pickup.x - pickup.prevX) * alpha;
        const py = pickup.prevY + (pickup.y - pickup.prevY) * alpha;
        PickupRenderer.drawAt(ctx, pickup, px, py, frames);
    }

    private static drawAt(
        ctx: CanvasRenderingContext2D,
        pickup: Pickup,
        px: number,
        py: number,
        frames: number
    ): void {
        const sprite = spriteManager.get(getPickupSpriteKey(pickup));
        const w = sprite.width;
        const h = sprite.height;
        const phase = pickup.type === 'powerup' ? 0 : pickup.tier * 1.3 + ((Math.round(pickup.x) ^ Math.round(pickup.y)) & 7);
        const bobOffset = Math.round(Math.sin(frames * 0.12 + phase) * (pickup.type === 'powerup' ? 3 : 2));
        const drawX = Math.round(px - w * 0.5);
        const drawY = Math.round(py - h * 0.5 + bobOffset);

        ctx.drawImage(sprite, drawX, drawY);

        if (pickup.type === 'powerup') {
            // Crisp pulsing pixel corner beacon around powerups (zero shadowBlur, zero save/restore)
            const blink = Math.floor(frames / 10) % 2 === 0;
            ctx.fillStyle = blink ? '#ffffff' : '#ffb703';
            ctx.fillRect(drawX - 2, drawY - 2, 4, 2);
            ctx.fillRect(drawX - 2, drawY - 2, 2, 4);
            ctx.fillRect(drawX + w - 2, drawY - 2, 4, 2);
            ctx.fillRect(drawX + w, drawY - 2, 2, 4);
            ctx.fillRect(drawX - 2, drawY + h, 4, 2);
            ctx.fillRect(drawX - 2, drawY + h - 2, 2, 4);
            ctx.fillRect(drawX + w - 2, drawY + h, 4, 2);
            ctx.fillRect(drawX + w, drawY + h - 2, 2, 4);
        }
    }
}
