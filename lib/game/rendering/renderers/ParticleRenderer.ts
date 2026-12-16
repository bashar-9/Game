import { Camera } from '../../Camera';
import { Particle } from '../../Particle';

export class ParticleRenderer {
    static drawAll(
        ctx: CanvasRenderingContext2D,
        particles: Particle[],
        alpha: number,
        camera: Camera
    ): void {
        const len = particles.length;
        if (len === 0) return;

        for (let i = 0; i < len; i++) {
            const p = particles[i];
            if (p.life <= 0) continue;

            const px = p.prevX + (p.x - p.prevX) * alpha;
            const py = p.prevY + (p.y - p.prevY) * alpha;

            if (!camera.isVisible(px - 4, py - 4, 8, 8, 8)) {
                continue;
            }

            const life = p.life > 1 ? 1 : p.life;
            const size = life > 0.5 ? 4 : 2;
            const half = size >> 1;

            ctx.fillStyle = p.color;
            ctx.globalAlpha = life;
            ctx.fillRect(Math.round(px) - half, Math.round(py) - half, size, size);
        }

        ctx.globalAlpha = 1.0;
    }

    static draw(ctx: CanvasRenderingContext2D, particle: Particle, alpha: number = 1): void {
        if (particle.life <= 0) return;
        const px = particle.prevX + (particle.x - particle.prevX) * alpha;
        const py = particle.prevY + (particle.y - particle.prevY) * alpha;
        const life = particle.life > 1 ? 1 : particle.life;
        const size = life > 0.5 ? 4 : 2;
        const half = size >> 1;

        ctx.fillStyle = particle.color;
        ctx.globalAlpha = life;
        ctx.fillRect(Math.round(px) - half, Math.round(py) - half, size, size);
        ctx.globalAlpha = 1.0;
    }
}
