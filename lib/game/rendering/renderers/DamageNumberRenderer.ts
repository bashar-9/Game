import { Camera } from '../../Camera';
import { DamageNumber } from '../../types';

const FONT_NORMAL = 'bold 12px monospace';
const FONT_CRIT = 'bold 16px monospace';

export class DamageNumberRenderer {
    static drawAll(
        ctx: CanvasRenderingContext2D,
        damageNumbers: DamageNumber[],
        alpha: number,
        camera: Camera
    ): void {
        const len = damageNumbers.length;
        if (len === 0) return;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';

        let lastWasCrit: boolean | null = null;

        for (let i = 0; i < len; i++) {
            const dn = damageNumbers[i];
            if (dn.life <= 0) continue;

            const dx = Math.round(dn.prevX + (dn.x - dn.prevX) * alpha);
            const dy = Math.round(dn.prevY + (dn.y - dn.prevY) * alpha);

            if (!camera.isVisible(dx - 32, dy - 16, 64, 32, 16)) {
                continue;
            }

            if (lastWasCrit !== dn.isCrit) {
                ctx.font = dn.isCrit ? FONT_CRIT : FONT_NORMAL;
                lastWasCrit = dn.isCrit;
            }

            const ratio = dn.maxLife > 0 ? dn.life / dn.maxLife : dn.life;
            ctx.globalAlpha = ratio < 0.35 ? Math.max(0, ratio / 0.35) : 1.0;

            const label = Math.floor(dn.amount).toString();

            // Hard 2px black shadow offset + outline for crisp arcade readability
            ctx.fillStyle = '#000000';
            ctx.fillText(label, dx + 2, dy + 2);
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 2;
            ctx.strokeText(label, dx, dy);

            ctx.fillStyle = dn.isCrit ? '#ffb703' : '#ffffff';
            ctx.fillText(label, dx, dy);
        }

        ctx.globalAlpha = 1.0;
    }

    static draw(ctx: CanvasRenderingContext2D, dn: DamageNumber, alpha: number = 1): void {
        if (dn.life <= 0) return;
        const dx = Math.round(dn.prevX + (dn.x - dn.prevX) * alpha);
        const dy = Math.round(dn.prevY + (dn.y - dn.prevY) * alpha);
        const ratio = dn.maxLife > 0 ? dn.life / dn.maxLife : dn.life;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = dn.isCrit ? FONT_CRIT : FONT_NORMAL;
        ctx.globalAlpha = ratio < 0.35 ? Math.max(0, ratio / 0.35) : 1.0;

        const label = Math.floor(dn.amount).toString();
        ctx.fillStyle = '#000000';
        ctx.fillText(label, dx + 2, dy + 2);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.strokeText(label, dx, dy);

        ctx.fillStyle = dn.isCrit ? '#ffb703' : '#ffffff';
        ctx.fillText(label, dx, dy);
        ctx.globalAlpha = 1.0;
    }
}
