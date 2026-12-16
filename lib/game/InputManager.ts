import { JoystickState } from './types';

export interface InputState {
    moveX: number;
    moveY: number;
    fire: boolean;
    pause: boolean;
    select: boolean;
    dash: boolean;
}

export class InputManager {
    keys: Record<string, boolean> = {};
    joystick: JoystickState = {
        active: false, originX: 0, originY: 0, dx: 0, dy: 0, id: null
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

    private readonly handleTouchStart = (e: TouchEvent): void => {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (!this.joystick.active && t.clientX < window.innerWidth * 0.75) {
                this.joystick.active = true;
                this.joystick.id = t.identifier;
                this.joystick.originX = t.clientX;
                this.joystick.originY = t.clientY;
                this.joystick.dx = 0;
                this.joystick.dy = 0;
            }
        }
    };

    private readonly handleTouchMove = (e: TouchEvent): void => {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (this.joystick.active && t.identifier === this.joystick.id) {
                const maxDist = 50;
                const diffX = t.clientX - this.joystick.originX;
                const diffY = t.clientY - this.joystick.originY;
                const dist = Math.sqrt(diffX * diffX + diffY * diffY);

                if (dist > maxDist) {
                    this.joystick.dx = diffX / dist;
                    this.joystick.dy = diffY / dist;
                } else {
                    this.joystick.dx = diffX / maxDist;
                    this.joystick.dy = diffY / maxDist;
                }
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
            }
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
    }
}
