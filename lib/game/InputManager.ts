import { JoystickState } from './types';
import { CONFIG } from '../config';

export interface InputState {
    moveX: number;
    moveY: number;
    fire: boolean;
    pause: boolean;
    select: boolean;
    dash: boolean;
}

const MOUSE_POINTER_ID = -999;

export class InputManager {
    keys: Record<string, boolean> = {};
    joystick: JoystickState = {
        active: false, originX: 0, originY: 0, dx: 0, dy: 0, id: null, maxRadius: 52
    };

    private dashQueued: boolean = false;
    private readonly moveVecScratch: { x: number; y: number } = { x: 0, y: 0 };

    private readonly handleKeyDown = (e: KeyboardEvent): void => {
        if ((e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
            this.dashQueued = true;
        }
        this.keys[e.code] = true;
    };

    private readonly handleKeyUp = (e: KeyboardEvent): void => {
        this.keys[e.code] = false;
    };

    private readonly handleBlur = (): void => {
        for (const code of Object.keys(this.keys)) {
            this.keys[code] = false;
        }
        this.dashQueued = false;
        this.joystick.active = false;
        this.joystick.id = null;
        this.joystick.dx = 0;
        this.joystick.dy = 0;
    };

    private updateJoystickDrag(clientX: number, clientY: number): void {
        const maxDist = this.joystick.maxRadius ?? 52;
        const deadzone = 0.12;
        const diffX = clientX - this.joystick.originX;
        const diffY = clientY - this.joystick.originY;
        const dist = Math.sqrt(diffX * diffX + diffY * diffY);

        if (dist > maxDist) {
            const ux = diffX / dist;
            const uy = diffY / dist;
            // Soft-tether: slide origin along drag vector so thumb stays at maxDist
            this.joystick.originX = clientX - ux * maxDist;
            this.joystick.originY = clientY - uy * maxDist;
            this.joystick.dx = ux;
            this.joystick.dy = uy;
        } else {
            const ratio = dist / maxDist;
            if (ratio < deadzone || dist < 0.001) {
                this.joystick.dx = 0;
                this.joystick.dy = 0;
            } else {
                const norm = (ratio - deadzone) / (1 - deadzone);
                this.joystick.dx = (diffX / dist) * norm;
                this.joystick.dy = (diffY / dist) * norm;
            }
        }
    }

    private readonly handleTouchStart = (e: TouchEvent): void => {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (!this.joystick.active) {
                this.joystick.active = true;
                this.joystick.id = t.identifier;
                this.joystick.originX = t.clientX;
                this.joystick.originY = t.clientY;
                this.joystick.dx = 0;
                this.joystick.dy = 0;
                this.joystick.maxRadius = 52;
                break;
            }
        }
    };

    private readonly handleTouchMove = (e: TouchEvent): void => {
        e.preventDefault();
        if (!this.joystick.active) return;

        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === this.joystick.id) {
                this.updateJoystickDrag(t.clientX, t.clientY);
                break;
            }
        }
    };

    private readonly handleTouchEnd = (e: TouchEvent): void => {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === this.joystick.id) {
                this.joystick.active = false;
                this.joystick.id = null;
                this.joystick.dx = 0;
                this.joystick.dy = 0;
                break;
            }
        }
    };

    private readonly handlePointerDown = (e: PointerEvent): void => {
        if (e.pointerType !== 'mouse' || !CONFIG.IS_MOBILE) return;
        if (!this.joystick.active && this.joystick.id === null) {
            this.joystick.active = true;
            this.joystick.id = MOUSE_POINTER_ID;
            this.joystick.originX = e.clientX;
            this.joystick.originY = e.clientY;
            this.joystick.dx = 0;
            this.joystick.dy = 0;
            this.joystick.maxRadius = 52;
        }
    };

    private readonly handlePointerMove = (e: PointerEvent): void => {
        if (e.pointerType !== 'mouse' || !CONFIG.IS_MOBILE) return;
        if (this.joystick.active && this.joystick.id === MOUSE_POINTER_ID) {
            this.updateJoystickDrag(e.clientX, e.clientY);
        }
    };

    private readonly handlePointerUp = (e: PointerEvent): void => {
        if (e.pointerType !== 'mouse') return;
        if (this.joystick.id === MOUSE_POINTER_ID) {
            this.joystick.active = false;
            this.joystick.id = null;
            this.joystick.dx = 0;
            this.joystick.dy = 0;
        }
    };

    constructor(private canvas: HTMLCanvasElement) {
        this.bindEvents();
    }

    private bindEvents(): void {
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('keyup', this.handleKeyUp);
        window.addEventListener('blur', this.handleBlur);

        this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: false });
        this.canvas.addEventListener('touchmove', this.handleTouchMove, { passive: false });
        this.canvas.addEventListener('touchend', this.handleTouchEnd, { passive: false });
        this.canvas.addEventListener('touchcancel', this.handleTouchEnd, { passive: false });

        this.canvas.addEventListener('pointerdown', this.handlePointerDown);
        this.canvas.addEventListener('pointermove', this.handlePointerMove);
        this.canvas.addEventListener('pointerup', this.handlePointerUp);
        this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    }

    getMoveVector(): { x: number; y: number } {
        let mx = 0;
        let my = 0;

        if (this.keys['KeyW'] || this.keys['ArrowUp']) my -= 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) my += 1;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;

        if (this.joystick.active) {
            mx = this.joystick.dx;
            my = this.joystick.dy;
        }

        const mag = Math.sqrt(mx * mx + my * my);
        if (mag > 1) {
            mx /= mag;
            my /= mag;
        }

        this.moveVecScratch.x = mx;
        this.moveVecScratch.y = my;
        return this.moveVecScratch;
    }

    getState(): InputState {
        const move = this.getMoveVector();
        const dash = this.dashQueued;
        this.dashQueued = false;

        return {
            moveX: move.x,
            moveY: move.y,
            fire: true,
            pause: this.keys['Escape'] || false,
            select: this.keys['Enter'] || this.keys['Space'] || false,
            dash
        };
    }

    destroy(): void {
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
        window.removeEventListener('blur', this.handleBlur);

        this.canvas.removeEventListener('touchstart', this.handleTouchStart);
        this.canvas.removeEventListener('touchmove', this.handleTouchMove);
        this.canvas.removeEventListener('touchend', this.handleTouchEnd);
        this.canvas.removeEventListener('touchcancel', this.handleTouchEnd);

        this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
        this.canvas.removeEventListener('pointermove', this.handlePointerMove);
        this.canvas.removeEventListener('pointerup', this.handlePointerUp);
        this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    }
}
