import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { JoystickState } from './game/types';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function formatTime(t: number): string {
    const m = Math.floor(t / 60).toString().padStart(2, '0');
    const s = Math.floor(t % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

export function triggerHaptic(ms: number): void {
    try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(ms);
        }
    } catch {
        // Ignore on unsupported browsers
    }
}

export function drawJoystick(ctx: CanvasRenderingContext2D, joystick: JoystickState) {
    if (!joystick.active) return;

    const r = joystick.maxRadius ?? 52;
    const ox = Math.round(joystick.originX);
    const oy = Math.round(joystick.originY);
    const kx = Math.round(ox + joystick.dx * r);
    const ky = Math.round(oy + joystick.dy * r);

    ctx.save();

    // 8-bit octagonal outer pixel ring
    const oct = r * 0.4142;
    ctx.beginPath();
    ctx.moveTo(ox - oct, oy - r);
    ctx.lineTo(ox + oct, oy - r);
    ctx.lineTo(ox + r, oy - oct);
    ctx.lineTo(ox + r, oy + oct);
    ctx.lineTo(ox + oct, oy + r);
    ctx.lineTo(ox - oct, oy + r);
    ctx.lineTo(ox - r, oy + oct);
    ctx.lineTo(ox - r, oy - oct);
    ctx.closePath();
    ctx.fillStyle = 'rgba(5, 7, 14, 0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Deadzone center pip
    ctx.fillStyle = 'rgba(255, 183, 3, 0.55)';
    ctx.fillRect(ox - 2, oy - 2, 4, 4);

    // Directional pixel tether line
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(kx, ky);
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crisp 8-bit square/octagonal thumb pad
    const thumbHalf = 18;
    ctx.fillStyle = 'rgba(0, 245, 212, 0.42)';
    ctx.fillRect(kx - thumbHalf, ky - thumbHalf, thumbHalf * 2, thumbHalf * 2);
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.strokeRect(kx - thumbHalf, ky - thumbHalf, thumbHalf * 2, thumbHalf * 2);

    // Inner bright core pip
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(kx - 3, ky - 3, 6, 6);

    ctx.restore();
}

export function getDifficulty(t: number): number {
    const m = Math.max(0, t) / 60;
    return 1 + 0.35 * m + 0.08 * Math.pow(m, 1.55);
}
