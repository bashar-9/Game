// Camera system with sub-frame interpolation and quadratic trauma screen-shake

export class Camera {
    x: number = 0;
    y: number = 0;
    prevX: number = 0;
    prevY: number = 0;
    width: number;
    height: number;
    viewScale: number = 1;
    viewWorldWidth: number;
    viewWorldHeight: number;
    shakeOffsetX: number = 0;
    shakeOffsetY: number = 0;
    trauma: number = 0;

    private readonly smoothSpeed: number = 9.0;
    private readonly traumaDecayRate: number = 2.2;
    private readonly maxShakeOffset: number = 18;

    constructor(viewportWidth: number, viewportHeight: number, initialX: number = 0, initialY: number = 0) {
        this.width = viewportWidth;
        this.height = viewportHeight;
        this.viewWorldWidth = viewportWidth;
        this.viewWorldHeight = viewportHeight;
        this.x = initialX;
        this.y = initialY;
        this.prevX = initialX;
        this.prevY = initialY;
    }

    setViewScale(scale: number): void {
        this.viewScale = Math.max(0.5, Math.min(2.0, scale));
        this.viewWorldWidth = this.width / this.viewScale;
        this.viewWorldHeight = this.height / this.viewScale;
    }

    snapshot(): void {
        this.prevX = this.x;
        this.prevY = this.y;
    }

    snapTo(targetX: number, targetY: number, worldWidth: number, worldHeight: number): void {
        const maxCamX = Math.max(0, worldWidth - this.viewWorldWidth);
        const maxCamY = Math.max(0, worldHeight - this.viewWorldHeight);
        this.x = Math.max(0, Math.min(maxCamX, targetX - this.viewWorldWidth / 2));
        this.y = Math.max(0, Math.min(maxCamY, targetY - this.viewWorldHeight / 2));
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
        const maxCamX = Math.max(0, worldWidth - this.viewWorldWidth);
        const maxCamY = Math.max(0, worldHeight - this.viewWorldHeight);

        const desiredX = Math.max(0, Math.min(maxCamX, targetX - this.viewWorldWidth / 2));
        const desiredY = Math.max(0, Math.min(maxCamY, targetY - this.viewWorldHeight / 2));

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
        this.viewWorldWidth = newWidth / this.viewScale;
        this.viewWorldHeight = newHeight / this.viewScale;
    }

    isVisible(x: number, y: number, w: number, h: number, pad: number = 0): boolean {
        const vx = this.x - pad;
        const vy = this.y - pad;
        const vw = this.viewWorldWidth + pad * 2;
        const vh = this.viewWorldHeight + pad * 2;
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
