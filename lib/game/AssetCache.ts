import { ATLAS_DATA_URI } from '../sprites/atlasData';
import { ATLAS_RECTS, SPRITE_PATHS, SpriteKey } from '../sprites/manifest';

export const createNeonSprite = (
    width: number,
    height: number,
    drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.imageSmoothingEnabled = false;
        drawFn(ctx, width, height);
    }
    return canvas;
};

export const CACHED_SPRITES: Record<string, HTMLCanvasElement> = {};

const UNIT_SPRITE_KEYS: ReadonlySet<SpriteKey> = new Set<SpriteKey>([
    'player',
    'player_thrust',
    'enemy_basic',
    'enemy_swarm',
    'enemy_tank',
    'enemy_dasher',
    'enemy_shooter',
    'enemy_splitter',
    'enemy_boss',
    'prop_supply_crate',
]);

const SPRITE_DIMENSIONS: Record<SpriteKey, readonly [number, number]> = {
    player: [32, 32],
    player_thrust: [32, 32],
    enemy_basic: [32, 32],
    enemy_swarm: [24, 24],
    enemy_tank: [48, 48],
    enemy_dasher: [32, 32],
    enemy_shooter: [32, 32],
    enemy_splitter: [36, 36],
    enemy_boss: [64, 64],
    tile_floor_sandbox: [32, 32],
    tile_floor_production: [32, 32],
    tile_floor_void: [32, 32],
    tile_wall_crate: [32, 32],
    tile_wall_server: [32, 32],
    tile_wall_wall: [32, 32],
    tile_wall_monolith: [32, 32],
    tile_wall_glass: [32, 32],
    bullet_player: [16, 16],
    bullet_crit: [16, 16],
    bullet_enemy: [16, 16],
    bullet_missile: [16, 16],
    ion_orb: [24, 24],
    pickup_xp_1: [16, 16],
    pickup_xp_2: [16, 16],
    pickup_xp_3: [20, 20],
    pickup_double_stats: [24, 24],
    pickup_invulnerability: [24, 24],
    pickup_magnet: [24, 24],
    pickup_emp_nuke: [24, 24],
    pickup_medkit: [24, 24],
    pickup_time_freeze: [24, 24],
    prop_supply_crate: [32, 32],
    prop_terminal: [32, 32],
    hero_banner: [64, 36],
};

function makeCanvas(w: number, h: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
}

function drawFallbackSprite(key: SpriteKey): HTMLCanvasElement {
    const [w, h] = SPRITE_DIMENSIONS[key] ?? [32, 32];
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    ctx.imageSmoothingEnabled = false;
    const cx = w >> 1;
    const cy = h >> 1;

    switch (key) {
        case 'player':
        case 'player_thrust': {
            if (key === 'player_thrust') {
                ctx.fillStyle = '#ff2a6d';
                ctx.fillRect(1, cy - 6, 6, 4);
                ctx.fillRect(1, cy + 2, 6, 4);
                ctx.fillStyle = '#ffb703';
                ctx.fillRect(3, cy - 5, 4, 2);
                ctx.fillRect(3, cy + 3, 4, 2);
            }
            ctx.fillStyle = '#05070e';
            ctx.fillRect(6, 5, 18, 22);
            ctx.fillStyle = '#00a896';
            ctx.fillRect(7, 6, 6, 20);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(9, 8, 12, 16);
            ctx.fillRect(18, 11, 8, 10);
            ctx.fillRect(24, 13, 5, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(15, 13, 6, 6);
            break;
        }
        case 'enemy_basic': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(5, 6, 22, 20);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(6, 8, 16, 16);
            ctx.fillRect(20, 12, 8, 8);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(14, 13, 6, 6);
            break;
        }
        case 'enemy_swarm': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 5, 16, 14);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(5, 6, 12, 12);
            ctx.fillRect(15, 9, 6, 6);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(11, 10, 4, 4);
            break;
        }
        case 'enemy_tank': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(6, 6, 36, 36);
            ctx.fillStyle = '#6b7280';
            ctx.fillRect(8, 8, 32, 32);
            ctx.fillStyle = '#374151';
            ctx.fillRect(12, 12, 24, 24);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(18, 18, 12, 12);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(32, 20, 12, 8);
            break;
        }
        case 'enemy_dasher': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 5, 24, 22);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(6, 6, 8, 20);
            ctx.fillStyle = '#ff6b35';
            ctx.fillRect(10, 10, 14, 12);
            ctx.fillRect(22, 13, 7, 6);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(16, 14, 4, 4);
            break;
        }
        case 'enemy_shooter': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(6, 6, 20, 20);
            ctx.fillStyle = '#70e000';
            ctx.fillRect(8, 8, 16, 16);
            ctx.fillStyle = '#38b000';
            ctx.fillRect(20, 10, 9, 4);
            ctx.fillRect(20, 18, 9, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(12, 13, 5, 6);
            break;
        }
        case 'enemy_splitter': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 6, 28, 24);
            ctx.fillStyle = '#ff4d6d';
            ctx.fillRect(6, 9, 12, 18);
            ctx.fillRect(18, 9, 12, 18);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(10, 15, 4, 6);
            ctx.fillRect(22, 15, 4, 6);
            break;
        }
        case 'enemy_boss': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 4, 56, 56);
            ctx.fillStyle = '#9b1138';
            ctx.fillRect(6, 8, 44, 48);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(10, 12, 38, 40);
            ctx.fillRect(44, 18, 14, 28);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(14, 14, 10, 8);
            ctx.fillRect(14, 42, 10, 8);
            ctx.fillRect(26, 24, 14, 16);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(30, 28, 6, 8);
            break;
        }
        case 'tile_floor_sandbox': {
            ctx.fillStyle = '#191e2b';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#222838';
            ctx.fillRect(1, 1, w - 2, h - 2);
            ctx.fillStyle = '#121620';
            ctx.fillRect(0, 15, w, 2);
            ctx.fillRect(15, 0, 2, h);
            ctx.fillStyle = '#2f374d';
            ctx.fillRect(3, 3, 2, 2);
            ctx.fillRect(w - 5, 3, 2, 2);
            ctx.fillRect(3, h - 5, 2, 2);
            ctx.fillRect(w - 5, h - 5, 2, 2);
            break;
        }
        case 'tile_floor_production': {
            ctx.fillStyle = '#091220';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#0d1a2e';
            ctx.fillRect(2, 2, w - 4, h - 4);
            ctx.fillStyle = '#12314d';
            ctx.fillRect(6, 6, 20, 2);
            ctx.fillRect(6, 24, 20, 2);
            ctx.fillRect(15, 6, 2, 20);
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(15, 15, 2, 2);
            break;
        }
        case 'tile_floor_void': {
            ctx.fillStyle = '#16090c';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#1f0c11';
            ctx.fillRect(2, 2, w - 4, h - 4);
            ctx.fillStyle = '#3d141c';
            ctx.fillRect(4, 15, 24, 2);
            ctx.fillRect(15, 4, 2, 24);
            ctx.fillStyle = '#ff2a55';
            ctx.fillRect(15, 15, 2, 2);
            break;
        }
        case 'tile_wall_crate': {
            ctx.fillStyle = '#2a303f';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(0, 0, w, 3);
            ctx.fillRect(0, h - 3, w, 3);
            ctx.fillRect(0, 0, 3, h);
            ctx.fillRect(w - 3, 0, 3, h);
            ctx.fillStyle = '#475569';
            ctx.fillRect(5, 5, w - 10, h - 10);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(7, 14, w - 14, 4);
            ctx.fillRect(14, 7, 4, h - 14);
            break;
        }
        case 'tile_wall_server': {
            ctx.fillStyle = '#0b1320';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#162438';
            ctx.fillRect(2, 2, w - 4, h - 4);
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 5, w - 8, 9);
            ctx.fillRect(4, 18, w - 8, 9);
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(6, 8, 4, 3);
            ctx.fillRect(6, 21, 4, 3);
            break;
        }
        case 'tile_wall_wall': {
            ctx.fillStyle = '#334155';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#475569';
            ctx.fillRect(2, 2, 13, 12);
            ctx.fillRect(17, 2, 13, 12);
            ctx.fillRect(2, 17, 28, 13);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(0, 15, w, 2);
            ctx.fillRect(15, 0, 2, 15);
            break;
        }
        case 'tile_wall_monolith': {
            ctx.fillStyle = '#1c0a0f';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#2d1118';
            ctx.fillRect(3, 3, w - 6, h - 6);
            ctx.fillStyle = '#ff2a55';
            ctx.fillRect(8, 6, 3, 12);
            ctx.fillRect(11, 14, 10, 3);
            ctx.fillRect(21, 14, 3, 12);
            break;
        }
        case 'tile_wall_glass': {
            ctx.fillStyle = '#0a3342';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#146b80';
            ctx.fillRect(2, 2, w - 4, h - 4);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(4, 4, 8, 2);
            ctx.fillRect(4, 4, 2, 8);
            ctx.fillRect(20, 22, 6, 2);
            break;
        }
        case 'bullet_player': {
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(2, 5, 11, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(6, 6, 7, 4);
            break;
        }
        case 'bullet_crit': {
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(1, 4, 12, 8);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(5, 5, 8, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(9, 6, 4, 4);
            break;
        }
        case 'bullet_enemy': {
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(3, 3, 10, 10);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(5, 5, 6, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(7, 7, 2, 2);
            break;
        }
        case 'bullet_missile': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(1, 4, 14, 8);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(2, 3, 4, 10);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(4, 5, 7, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(10, 6, 4, 4);
            break;
        }
        case 'ion_orb': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 4, 16, 16);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(5, 5, 14, 14);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(8, 8, 8, 8);
            break;
        }
        case 'pickup_xp_1': {
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(4, 4, 8, 8);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(6, 5, 3, 3);
            break;
        }
        case 'pickup_xp_2': {
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(4, 2, 8, 12);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(6, 4, 3, 4);
            break;
        }
        case 'pickup_xp_3': {
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(5, 2, 10, 16);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(7, 4, 6, 12);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(9, 6, 3, 4);
            break;
        }
        case 'pickup_double_stats': {
            ctx.fillStyle = '#64748b';
            ctx.fillRect(3, 3, 18, 18);
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(5, 5, 14, 14);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(8, 8, 8, 8);
            break;
        }
        case 'pickup_invulnerability': {
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(3, 3, 18, 18);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(6, 6, 12, 12);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(9, 9, 6, 6);
            break;
        }
        case 'pickup_magnet': {
            ctx.fillStyle = '#ff2a6d';
            ctx.fillRect(4, 4, 6, 16);
            ctx.fillRect(14, 4, 6, 16);
            ctx.fillRect(4, 14, 16, 6);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(4, 4, 6, 4);
            ctx.fillRect(14, 4, 6, 4);
            break;
        }
        case 'pickup_emp_nuke': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(3, 3, 18, 18);
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(5, 5, 14, 14);
            ctx.fillStyle = '#05070e';
            ctx.fillRect(8, 8, 8, 8);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(10, 6, 4, 12);
            ctx.fillRect(6, 10, 12, 4);
            break;
        }
        case 'pickup_medkit': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(3, 4, 18, 16);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(4, 5, 16, 14);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(10, 7, 4, 10);
            ctx.fillRect(7, 10, 10, 4);
            break;
        }
        case 'pickup_time_freeze': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 2, 16, 20);
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(6, 4, 12, 16);
            ctx.fillStyle = '#a5f3fc';
            ctx.fillRect(8, 6, 8, 12);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(10, 10, 4, 4);
            break;
        }
        case 'prop_supply_crate': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(2, 2, 28, 28);
            ctx.fillStyle = '#334155';
            ctx.fillRect(4, 4, 24, 24);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(4, 4, 24, 3);
            ctx.fillRect(4, 25, 24, 3);
            ctx.fillRect(13, 13, 6, 6);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(14, 14, 4, 4);
            break;
        }
        case 'prop_terminal': {
            ctx.fillStyle = '#05070e';
            ctx.fillRect(4, 2, 24, 28);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(6, 4, 20, 24);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(8, 7, 16, 10);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(10, 9, 6, 2);
            ctx.fillStyle = '#ffb703';
            ctx.fillRect(10, 21, 4, 4);
            ctx.fillRect(18, 21, 4, 4);
            break;
        }
        case 'hero_banner': {
            ctx.fillStyle = '#0b0e14';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(4, h - 8, w - 8, 2);
            break;
        }
        default: {
            ctx.fillStyle = '#00f5d4';
            ctx.fillRect(cx - 4, cy - 4, 8, 8);
            break;
        }
    }

    return canvas;
}

export class SpriteManager {
    private sprites = new Map<SpriteKey, HTMLCanvasElement>();
    private flashSprites = new Map<SpriteKey, HTMLCanvasElement>();
    private loadPromise: Promise<void> | null = null;
    private loaded = false;
    private version = 0;
    private listeners = new Set<() => void>();

    preloadAll(): Promise<void> {
        if (this.loaded) {
            return Promise.resolve();
        }
        if (this.loadPromise) {
            return this.loadPromise;
        }
        if (typeof window === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') {
            this.loaded = true;
            return Promise.resolve();
        }

        this.loadPromise = new Promise<void>((resolve) => {
            const img = new Image();
            img.decoding = 'async';

            const notifyLoaded = () => {
                this.loaded = true;
                this.listeners.forEach((cb) => {
                    try {
                        cb();
                    } catch {
                        // Isolate subscriber errors from preload completion
                    }
                });
                this.listeners.clear();
                resolve();
            };

            img.onload = () => {
                const keys = Object.keys(ATLAS_RECTS) as Array<keyof typeof ATLAS_RECTS>;
                for (let i = 0; i < keys.length; i++) {
                    const key = keys[i];
                    const rect = ATLAS_RECTS[key];
                    const canvas = makeCanvas(rect.w, rect.h);
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                        ctx.imageSmoothingEnabled = false;
                        ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
                    }
                    this.sprites.set(key, canvas);

                    if (UNIT_SPRITE_KEYS.has(key) || this.flashSprites.has(key)) {
                        this.flashSprites.set(key, this.bakeFlashCanvas(canvas));
                    }
                }

                this.version++;
                notifyLoaded();
            };

            img.onerror = () => {
                // Keep procedural fallback canvases on atlas load failure
                notifyLoaded();
            };

            img.src = ATLAS_DATA_URI;
        });

        return this.loadPromise;
    }

    private bakeFlashCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
        const flash = makeCanvas(source.width, source.height);
        const ctx = flash.getContext('2d');
        if (ctx) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(source, 0, 0);
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, flash.width, flash.height);
            ctx.globalCompositeOperation = 'source-over';
        }
        return flash;
    }

    get(key: SpriteKey): HTMLCanvasElement {
        const safeKey: SpriteKey = key in SPRITE_PATHS ? key : 'enemy_basic';
        let canvas = this.sprites.get(safeKey);
        if (!canvas) {
            canvas = drawFallbackSprite(safeKey);
            this.sprites.set(safeKey, canvas);
        }
        return canvas;
    }

    getFlash(key: SpriteKey): HTMLCanvasElement {
        const safeKey: SpriteKey = key in SPRITE_PATHS ? key : 'enemy_basic';
        let flash = this.flashSprites.get(safeKey);
        if (!flash) {
            const base = this.get(safeKey);
            flash = this.bakeFlashCanvas(base);
            this.flashSprites.set(safeKey, flash);
        }
        return flash;
    }

    getVersion(): number {
        return this.version;
    }

    onLoaded(cb: () => void): () => void {
        let active = true;
        const wrapped = () => {
            if (active) cb();
        };

        if (this.loaded) {
            queueMicrotask(wrapped);
        } else {
            this.listeners.add(wrapped);
        }

        return () => {
            active = false;
            this.listeners.delete(wrapped);
        };
    }
}

export const spriteManager = new SpriteManager();
