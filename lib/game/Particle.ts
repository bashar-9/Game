export class Particle {
    x!: number;
    y!: number;
    prevX!: number;
    prevY!: number;
    vx!: number;
    vy!: number;
    color!: string;
    life!: number;
    decay!: number;

    constructor(x: number = 0, y: number = 0, color: string = '#ffffff') {
        this.reset(x, y, color);
    }

    reset(x: number, y: number, color: string): void {
        this.x = x;
        this.y = y;
        this.prevX = x;
        this.prevY = y;
        this.color = color;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.6 + Math.random() * 2.8;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = 1.0;
        this.decay = 0.055;
    }

    snapshot(): void {
        this.prevX = this.x;
        this.prevY = this.y;
    }

    update(delta: number = 1): void {
        this.x += this.vx * delta;
        this.y += this.vy * delta;
        this.vx *= 0.96;
        this.vy *= 0.96;
        this.life -= this.decay * delta;
    }
}
