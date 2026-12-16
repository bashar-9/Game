// Camera system with sub-frame interpolation and quadratic trauma screen-shake

export class Camera {
    x: number = 0;
    y: number = 0;
    prevX: number = 0;
    prevY: number = 0;
    width: number;
    height: number;
    shakeOffsetX: number = 0;
    shakeOffsetY: number = 0;
    trauma: number = 0;

    private readonly smoothSpeed: number = 9.0;
    private readonly traumaDecayRate: number = 2.2;
    private readonly maxShakeOffset: number = 18;

    constructor(viewportWidth: number, viewportHeight: number, initialX: number = 0, initialY: number = 0) {
        this.width = viewportWidth;
        this.height = viewportHeight;
        this.x = initialX;
        this.y = initialY;
        this.prevX = initialX;
        this.prevY = initialY;
    }

    snapshot(): void {
        this.prevX = this.x;
        this.prevY = this.y;
    }

    snapTo(targetX: number, targetY: number, worldWidth: number, worldHeight: number): void {
        const maxCamX = Math.max(0, worldWidth - this.width);
        const maxCamY = Math.max(0, worldHeight - this.height);
        this.x = Math.max(0, Math.min(maxCamX, targetX - this.width / 2));
        this.y = Math.max(0, Math.min(maxCamY, targetY - this.height / 2));
        this.prevX = this.x;
        this.prevY = this.y;
    }

    addTrauma(amount: number): void {
        this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
    }

    follow(
        targetX: number,
        targetY: number,
        worldWidth: number,
        worldHeight: number,
        dtSec: number = 1 / 60
    ): void {
        const maxCamX = Math.max(0, worldWidth - this.width);
        const maxCamY = Math.max(0, worldHeight - this.height);

        const desiredX = Math.max(0, Math.min(maxCamX, targetX - this.width / 2));
        const desiredY = Math.max(0, Math.min(maxCamY, targetY - this.height / 2));

        // Exponential frame-rate-independent smoothing
        const t = 1 - Math.exp(-this.smoothSpeed * dtSec);
        this.x += (desiredX - this.x) * t;
        this.y += (desiredY - this.y) * t;

        // Clamp to world bounds
        this.x = Math.max(0, Math.min(maxCamX, this.x));
        this.y = Math.max(0, Math.min(maxCamY, this.y));

        // Decay quadratic trauma screen-shake
        if (this.trauma > 0) {
            this.trauma = Math.max(0, this.trauma - this.traumaDecayRate * dtSec);
            const shake = this.trauma * this.trauma;
            this.shakeOffsetX = (Math.random() * 2 - 1) * this.maxShakeOffset * shake;
            this.shakeOffsetY = (Math.random() * 2 - 1) * this.maxShakeOffset * shake;
        } else {
            this.shakeOffsetX = 0;
            this.shakeOffsetY = 0;
        }
    }

    getInterpolatedX(alpha: number): number {
        return this.prevX + (this.x - this.prevX) * alpha;
    }

    getInterpolatedY(alpha: number): number {
        return this.prevY + (this.y - this.prevY) * alpha;
    }

    resize(newWidth: number, newHeight: number): void {
        this.width = newWidth;
        this.height = newHeight;
    }

    isVisible(x: number, y: number, w: number, h: number, pad: number = 0): boolean {
        const vx = this.x - pad;
        const vy = this.y - pad;
        const vw = this.width + pad * 2;
        const vh = this.height + pad * 2;
        return !(
            x + w < vx ||
            x > vx + vw ||
            y + h < vy ||
            y > vy + vh
        );
    }

    isCircleVisible(cx: number, cy: number, radius: number, pad: number = 0): boolean {
        return this.isVisible(cx - radius, cy - radius, radius * 2, radius * 2, pad);
    }
}
