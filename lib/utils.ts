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

export function drawJoystick(ctx: CanvasRenderingContext2D, joystick: JoystickState) {
    if (joystick.active) {
        ctx.beginPath();
        ctx.arc(joystick.originX, joystick.originY, 50, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(joystick.originX + joystick.dx * 50, joystick.originY + joystick.dy * 50, 25, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 245, 212, 0.45)';
        ctx.fill();
    }
}

export function getDifficulty(t: number): number {
    const m = Math.max(0, t) / 60;
    return 1 + 0.35 * m + 0.08 * Math.pow(m, 1.55);
}
