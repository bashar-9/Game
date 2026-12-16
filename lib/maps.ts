import type { SpriteKey } from './sprites/manifest';

// Tile-snapped (32px grid) map definitions and zero-allocation collision helpers

export type WallType = 'wall' | 'crate' | 'fence' | 'server' | 'glass' | 'monolith';

export interface Wall {
    x: number;
    y: number;
    w: number;
    h: number;
    type?: WallType;
    color?: string;
    blocksBullets?: boolean;
}

export interface HazardZone {
    x: number;
    y: number;
    w: number;
    h: number;
    type: 'damage' | 'slow' | 'teleport' | 'boost';
    damagePerSecond?: number;
    slowMultiplier?: number;
    boostMultiplier?: number;
    targetX?: number;
    targetY?: number;
    color: string;
    pulseSpeed?: number;
}

export interface Decoration {
    x: number;
    y: number;
    w: number;
    h: number;
    type: 'floor_decal' | 'cable' | 'crack' | 'symbol' | 'vent' | 'chevron';
    color: string;
    rotation?: number;
    opacity?: number;
}

export interface MapTheme {
    backgroundColor: string;
    gridColor: string;
    wallColor: string;
    wallBorderColor: string;
    accentColor: string;
    floorSpriteKey: SpriteKey;
    wallSpriteKey: SpriteKey;
    ambientParticles?: 'dust' | 'digital' | 'ember';
    isIndustrial?: boolean;
    isDatacenter?: boolean;
    isVoid?: boolean;
}

export interface MapConfig {
    id: string;
    name: string;
    width: number;
    height: number;
    walls: Wall[];
    hazards: HazardZone[];
    decorations: Decoration[];
    theme: MapTheme;
}

// --- MAP 1: SANDBOX (2560x2560 = 80x80 tiles of 32px) ---
// Industrial shipping bay: open center arena (>= 384px clear), 4 corner crate bunkers,
// outer industrial bulkhead pillars, 2 perimeter boost conveyors, 2 oil/coolant slow zones.
const SANDBOX_WALLS: Wall[] = [
    // Top-Left Crate Bunker
    { x: 256, y: 256, w: 256, h: 64, type: 'crate' },
    { x: 256, y: 320, w: 64, h: 192, type: 'crate' },
    { x: 640, y: 512, w: 96, h: 96, type: 'crate' },

    // Top-Right Crate Bunker
    { x: 2048, y: 256, w: 256, h: 64, type: 'crate' },
    { x: 2240, y: 320, w: 64, h: 192, type: 'crate' },
    { x: 1824, y: 512, w: 96, h: 96, type: 'crate' },

    // Bottom-Left Crate Bunker
    { x: 256, y: 2240, w: 256, h: 64, type: 'crate' },
    { x: 256, y: 2048, w: 64, h: 192, type: 'crate' },
    { x: 640, y: 1952, w: 96, h: 96, type: 'crate' },

    // Bottom-Right Crate Bunker
    { x: 2048, y: 2240, w: 256, h: 64, type: 'crate' },
    { x: 2240, y: 2048, w: 64, h: 192, type: 'crate' },
    { x: 1824, y: 1952, w: 96, h: 96, type: 'crate' },

    // Outer Industrial Bulkhead Pillars
    { x: 512, y: 1152, w: 96, h: 256, type: 'wall' },
    { x: 1952, y: 1152, w: 96, h: 256, type: 'wall' },
    { x: 1152, y: 448, w: 256, h: 96, type: 'wall' },
    { x: 1152, y: 2016, w: 256, h: 96, type: 'wall' },

    // Arena Flank Pillars (384px clear of spawn center 1280,1280)
    { x: 832, y: 1088, w: 64, h: 384, type: 'wall' },
    { x: 1664, y: 1088, w: 64, h: 384, type: 'wall' },
];

const SANDBOX_HAZARDS: HazardZone[] = [
    // 2 Perimeter Speed-Boost Conveyor Pads
    {
        x: 1088,
        y: 224,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.45,
        color: 'rgba(0, 245, 212, 0.28)',
        pulseSpeed: 4,
    },
    {
        x: 1088,
        y: 2240,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.45,
        color: 'rgba(0, 245, 212, 0.28)',
        pulseSpeed: 4,
    },

    // 2 Oil / Coolant Slow Zones
    {
        x: 896,
        y: 736,
        w: 192,
        h: 128,
        type: 'slow',
        slowMultiplier: 0.6,
        color: 'rgba(255, 183, 3, 0.24)',
        pulseSpeed: 2,
    },
    {
        x: 1472,
        y: 1696,
        w: 192,
        h: 128,
        type: 'slow',
        slowMultiplier: 0.6,
        color: 'rgba(255, 183, 3, 0.24)',
        pulseSpeed: 2,
    },
];

const SANDBOX_DECORATIONS: Decoration[] = [
    // Central Spawn Bay Marking
    { x: 1152, y: 1152, w: 256, h: 256, type: 'symbol', color: 'rgba(255, 183, 3, 0.14)', opacity: 0.6 },

    // Hazard Floor Decals
    { x: 1152, y: 896, w: 256, h: 32, type: 'floor_decal', color: 'rgba(255, 183, 3, 0.22)', opacity: 0.75 },
    { x: 1152, y: 1632, w: 256, h: 32, type: 'floor_decal', color: 'rgba(255, 183, 3, 0.22)', opacity: 0.75 },

    // Industrial Hazard Cables
    { x: 608, y: 1248, w: 224, h: 32, type: 'cable', color: 'rgba(255, 183, 3, 0.28)', opacity: 0.7 },
    { x: 1728, y: 1248, w: 224, h: 32, type: 'cable', color: 'rgba(255, 183, 3, 0.28)', opacity: 0.7 },
    { x: 1248, y: 544, w: 32, h: 224, type: 'cable', color: 'rgba(255, 183, 3, 0.25)', opacity: 0.7 },
    { x: 1248, y: 1792, w: 32, h: 224, type: 'cable', color: 'rgba(255, 183, 3, 0.25)', opacity: 0.7 },

    // Floor Vents
    { x: 992, y: 992, w: 64, h: 64, type: 'vent', color: 'rgba(148, 163, 184, 0.35)', opacity: 0.8 },
    { x: 1504, y: 992, w: 64, h: 64, type: 'vent', color: 'rgba(148, 163, 184, 0.35)', opacity: 0.8 },
    { x: 992, y: 1504, w: 64, h: 64, type: 'vent', color: 'rgba(148, 163, 184, 0.35)', opacity: 0.8 },
    { x: 1504, y: 1504, w: 64, h: 64, type: 'vent', color: 'rgba(148, 163, 184, 0.35)', opacity: 0.8 },

    // Conveyor Directional Chevrons
    { x: 960, y: 256, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', opacity: 0.8 },
    { x: 1504, y: 256, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', opacity: 0.8 },
    { x: 960, y: 2272, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', rotation: Math.PI, opacity: 0.8 },
    { x: 1504, y: 2272, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', rotation: Math.PI, opacity: 0.8 },
];

export const MAP_SANDBOX: MapConfig = {
    id: 'sandbox',
    name: 'SANDBOX',
    width: 2560,
    height: 2560,
    walls: SANDBOX_WALLS,
    hazards: SANDBOX_HAZARDS,
    decorations: SANDBOX_DECORATIONS,
    theme: {
        backgroundColor: '#13161f',
        gridColor: 'rgba(255, 183, 3, 0.08)',
        wallColor: '#252a38',
        wallBorderColor: '#ffb703',
        accentColor: '#ffb703',
        floorSpriteKey: 'tile_floor_sandbox',
        wallSpriteKey: 'tile_wall_crate',
        ambientParticles: 'dust',
        isIndustrial: true,
    },
};

// --- MAP 2: PRODUCTION (3200x3200 = 100x100 tiles of 32px) ---
// Datacenter core: wide kiting aisles (min 192px corridor width), server racks,
// tactical reinforced glass barriers (bullets pass through, units route around),
// cryo cooling vents, high-voltage floor relays, 4 speed-boost data buses.
const PRODUCTION_WALLS: Wall[] = [
    // Central Tactical Glass Barriers (blocksBullets: false)
    { x: 1216, y: 1216, w: 768, h: 32, type: 'glass', blocksBullets: false },
    { x: 1216, y: 1952, w: 768, h: 32, type: 'glass', blocksBullets: false },
    { x: 960, y: 1376, w: 32, h: 448, type: 'glass', blocksBullets: false },
    { x: 2208, y: 1376, w: 32, h: 448, type: 'glass', blocksBullets: false },

    // Inner Server Rack Aisles (West & East)
    { x: 640, y: 640, w: 64, h: 640, type: 'server' },
    { x: 640, y: 1920, w: 64, h: 640, type: 'server' },
    { x: 2496, y: 640, w: 64, h: 640, type: 'server' },
    { x: 2496, y: 1920, w: 64, h: 640, type: 'server' },

    // Outer Server Rack Aisles (West & East)
    { x: 320, y: 1216, w: 64, h: 768, type: 'server' },
    { x: 2816, y: 1216, w: 64, h: 768, type: 'server' },

    // North & South Mainframe Rack Bays
    { x: 960, y: 576, w: 448, h: 64, type: 'server' },
    { x: 1792, y: 576, w: 448, h: 64, type: 'server' },
    { x: 960, y: 2560, w: 448, h: 64, type: 'server' },
    { x: 1792, y: 2560, w: 448, h: 64, type: 'server' },

    // Corner Bulkheads
    { x: 256, y: 256, w: 192, h: 192, type: 'wall' },
    { x: 2752, y: 256, w: 192, h: 192, type: 'wall' },
    { x: 256, y: 2752, w: 192, h: 192, type: 'wall' },
    { x: 2752, y: 2752, w: 192, h: 192, type: 'wall' },
];

const PRODUCTION_HAZARDS: HazardZone[] = [
    // 4 Speed-Boost Data Buses
    {
        x: 448,
        y: 1472,
        w: 128,
        h: 256,
        type: 'boost',
        boostMultiplier: 1.45,
        color: 'rgba(0, 229, 255, 0.25)',
        pulseSpeed: 4,
    },
    {
        x: 2624,
        y: 1472,
        w: 128,
        h: 256,
        type: 'boost',
        boostMultiplier: 1.45,
        color: 'rgba(0, 229, 255, 0.25)',
        pulseSpeed: 4,
    },
    {
        x: 1472,
        y: 320,
        w: 256,
        h: 128,
        type: 'boost',
        boostMultiplier: 1.45,
        color: 'rgba(0, 229, 255, 0.25)',
        pulseSpeed: 4,
    },
    {
        x: 1472,
        y: 2752,
        w: 256,
        h: 128,
        type: 'boost',
        boostMultiplier: 1.45,
        color: 'rgba(0, 229, 255, 0.25)',
        pulseSpeed: 4,
    },

    // Cryo Cooling Vents (Slow)
    {
        x: 960,
        y: 832,
        w: 192,
        h: 192,
        type: 'slow',
        slowMultiplier: 0.55,
        color: 'rgba(0, 229, 255, 0.2)',
        pulseSpeed: 2,
    },
    {
        x: 2048,
        y: 832,
        w: 192,
        h: 192,
        type: 'slow',
        slowMultiplier: 0.55,
        color: 'rgba(0, 229, 255, 0.2)',
        pulseSpeed: 2,
    },
    {
        x: 960,
        y: 2176,
        w: 192,
        h: 192,
        type: 'slow',
        slowMultiplier: 0.55,
        color: 'rgba(0, 229, 255, 0.2)',
        pulseSpeed: 2,
    },
    {
        x: 2048,
        y: 2176,
        w: 192,
        h: 192,
        type: 'slow',
        slowMultiplier: 0.55,
        color: 'rgba(0, 229, 255, 0.2)',
        pulseSpeed: 2,
    },

    // Exposed High-Voltage Floor Relays (Damage)
    {
        x: 1504,
        y: 768,
        w: 192,
        h: 128,
        type: 'damage',
        damagePerSecond: 12,
        color: 'rgba(255, 42, 109, 0.32)',
        pulseSpeed: 5,
    },
    {
        x: 1504,
        y: 2304,
        w: 192,
        h: 128,
        type: 'damage',
        damagePerSecond: 12,
        color: 'rgba(255, 42, 109, 0.32)',
        pulseSpeed: 5,
    },
];

const PRODUCTION_DECORATIONS: Decoration[] = [
    // Glowing Cyan Floor Cables
    { x: 768, y: 0, w: 32, h: 3200, type: 'cable', color: 'rgba(0, 229, 255, 0.22)', opacity: 0.7 },
    { x: 2400, y: 0, w: 32, h: 3200, type: 'cable', color: 'rgba(0, 229, 255, 0.22)', opacity: 0.7 },
    { x: 0, y: 1568, w: 3200, h: 32, type: 'cable', color: 'rgba(0, 229, 255, 0.22)', opacity: 0.7 },
    { x: 1568, y: 0, w: 32, h: 1216, type: 'cable', color: 'rgba(0, 229, 255, 0.2)', opacity: 0.65 },
    { x: 1568, y: 1984, w: 32, h: 1216, type: 'cable', color: 'rgba(0, 229, 255, 0.2)', opacity: 0.65 },

    // Central Core Marker & Cryo Vents
    { x: 1536, y: 1536, w: 128, h: 128, type: 'symbol', color: 'rgba(0, 229, 255, 0.14)', opacity: 0.6 },
    { x: 1024, y: 896, w: 64, h: 64, type: 'vent', color: 'rgba(0, 229, 255, 0.35)', opacity: 0.75 },
    { x: 2112, y: 896, w: 64, h: 64, type: 'vent', color: 'rgba(0, 229, 255, 0.35)', opacity: 0.75 },
    { x: 1024, y: 2240, w: 64, h: 64, type: 'vent', color: 'rgba(0, 229, 255, 0.35)', opacity: 0.75 },
    { x: 2112, y: 2240, w: 64, h: 64, type: 'vent', color: 'rgba(0, 229, 255, 0.35)', opacity: 0.75 },

    // Data Bus Chevrons
    { x: 1536, y: 480, w: 128, h: 32, type: 'chevron', color: 'rgba(0, 229, 255, 0.35)', opacity: 0.75 },
    { x: 1536, y: 2688, w: 128, h: 32, type: 'chevron', color: 'rgba(0, 229, 255, 0.35)', rotation: Math.PI, opacity: 0.75 },
];

export const MAP_PRODUCTION: MapConfig = {
    id: 'production',
    name: 'PRODUCTION',
    width: 3200,
    height: 3200,
    walls: PRODUCTION_WALLS,
    hazards: PRODUCTION_HAZARDS,
    decorations: PRODUCTION_DECORATIONS,
    theme: {
        backgroundColor: '#070d18',
        gridColor: 'rgba(0, 229, 255, 0.08)',
        wallColor: '#0f1c2e',
        wallBorderColor: '#00e5ff',
        accentColor: '#00e5ff',
        floorSpriteKey: 'tile_floor_production',
        wallSpriteKey: 'tile_wall_server',
        ambientParticles: 'digital',
        isDatacenter: true,
    },
};

// --- MAP 3: KERNEL_PANIC (3072x3072 = 96x96 tiles of 32px) ---
// Corrupted crimson/obsidian/ember core (NO purple-on-dark):
// symmetric monolith pillars framing wide center arena, magma corruption zones,
// 2 linked cross-map warp portals with explicit targetX/targetY, 2 overclock boost rails.
const KERNEL_PANIC_WALLS: Wall[] = [
    // 4 Symmetric Inner Framing Monoliths (center arena 640x640 completely open)
    { x: 1088, y: 1088, w: 128, h: 128, type: 'monolith' },
    { x: 1856, y: 1088, w: 128, h: 128, type: 'monolith' },
    { x: 1088, y: 1856, w: 128, h: 128, type: 'monolith' },
    { x: 1856, y: 1856, w: 128, h: 128, type: 'monolith' },

    // 4 Outer Cardinal Monolith Barriers
    { x: 256, y: 1088, w: 96, h: 896, type: 'monolith' },
    { x: 2720, y: 1088, w: 96, h: 896, type: 'monolith' },
    { x: 1088, y: 256, w: 896, h: 96, type: 'monolith' },
    { x: 1088, y: 2720, w: 896, h: 96, type: 'monolith' },

    // 4 Mid-Quadrant Monolith Pillars
    { x: 576, y: 576, w: 160, h: 160, type: 'monolith' },
    { x: 2336, y: 576, w: 160, h: 160, type: 'monolith' },
    { x: 576, y: 2336, w: 160, h: 160, type: 'monolith' },
    { x: 2336, y: 2336, w: 160, h: 160, type: 'monolith' },
];

const KERNEL_PANIC_HAZARDS: HazardZone[] = [
    // 4 Magma Corruption Zones (Damage)
    {
        x: 608,
        y: 1408,
        w: 192,
        h: 256,
        type: 'damage',
        damagePerSecond: 16,
        color: 'rgba(255, 42, 85, 0.34)',
        pulseSpeed: 4,
    },
    {
        x: 2272,
        y: 1408,
        w: 192,
        h: 256,
        type: 'damage',
        damagePerSecond: 16,
        color: 'rgba(255, 42, 85, 0.34)',
        pulseSpeed: 4,
    },
    {
        x: 1408,
        y: 608,
        w: 256,
        h: 192,
        type: 'damage',
        damagePerSecond: 16,
        color: 'rgba(255, 42, 85, 0.34)',
        pulseSpeed: 4,
    },
    {
        x: 1408,
        y: 2272,
        w: 256,
        h: 192,
        type: 'damage',
        damagePerSecond: 16,
        color: 'rgba(255, 42, 85, 0.34)',
        pulseSpeed: 4,
    },

    // 2 Linked Cross-Map Warp Portals (Top-Left <-> Bottom-Right)
    {
        x: 256,
        y: 256,
        w: 128,
        h: 128,
        type: 'teleport',
        targetX: 2752,
        targetY: 2752,
        color: 'rgba(255, 158, 0, 0.38)',
        pulseSpeed: 4,
    },
    {
        x: 2688,
        y: 2688,
        w: 128,
        h: 128,
        type: 'teleport',
        targetX: 320,
        targetY: 320,
        color: 'rgba(255, 158, 0, 0.38)',
        pulseSpeed: 4,
    },

    // 2 Overclock Boost Rails (Top-Right & Bottom-Left)
    {
        x: 2560,
        y: 256,
        w: 256,
        h: 128,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(255, 158, 0, 0.30)',
        pulseSpeed: 5,
    },
    {
        x: 256,
        y: 2688,
        w: 256,
        h: 128,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(255, 158, 0, 0.30)',
        pulseSpeed: 5,
    },
];

const KERNEL_PANIC_DECORATIONS: Decoration[] = [
    // Center Core & Portal Rune Symbols
    { x: 1408, y: 1408, w: 256, h: 256, type: 'symbol', color: 'rgba(255, 42, 85, 0.14)', opacity: 0.7 },
    { x: 256, y: 256, w: 128, h: 128, type: 'symbol', color: 'rgba(255, 158, 0, 0.25)', opacity: 0.8 },
    { x: 2688, y: 2688, w: 128, h: 128, type: 'symbol', color: 'rgba(255, 158, 0, 0.25)', opacity: 0.8 },

    // Corrupted Floor Cracks
    { x: 896, y: 896, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },
    { x: 2016, y: 896, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },
    { x: 896, y: 2016, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },
    { x: 2016, y: 2016, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },

    // Overclock Rail Chevrons
    { x: 2624, y: 288, w: 128, h: 64, type: 'chevron', color: 'rgba(255, 158, 0, 0.45)', opacity: 0.85 },
    { x: 320, y: 2720, w: 128, h: 64, type: 'chevron', color: 'rgba(255, 158, 0, 0.45)', rotation: Math.PI, opacity: 0.85 },
];

export const MAP_KERNEL_PANIC: MapConfig = {
    id: 'kernel_panic',
    name: 'KERNEL_PANIC',
    width: 3072,
    height: 3072,
    walls: KERNEL_PANIC_WALLS,
    hazards: KERNEL_PANIC_HAZARDS,
    decorations: KERNEL_PANIC_DECORATIONS,
    theme: {
        backgroundColor: '#110608',
        gridColor: 'rgba(255, 64, 80, 0.10)',
        wallColor: '#251014',
        wallBorderColor: '#ff2a55',
        accentColor: '#ff9e00',
        floorSpriteKey: 'tile_floor_void',
        wallSpriteKey: 'tile_wall_monolith',
        ambientParticles: 'ember',
        isVoid: true,
    },
};

export const MAPS_BY_DIFFICULTY: Record<'easy' | 'medium' | 'hard', MapConfig> = {
    easy: MAP_SANDBOX,
    medium: MAP_PRODUCTION,
    hard: MAP_KERNEL_PANIC,
};

// --- Collision & Geometry Helpers ---

/**
 * Check if a circle collides with a rectangle (wall).
 * Returns penetration normal and depth if colliding, null otherwise.
 */
export function circleRectCollision(
    cx: number,
    cy: number,
    radius: number,
    rect: Wall
): { nx: number; ny: number; depth: number } | null {
    const rx2 = rect.x + rect.w;
    const ry2 = rect.y + rect.h;

    if (cx + radius <= rect.x || cx - radius >= rx2 || cy + radius <= rect.y || cy - radius >= ry2) {
        return null;
    }

    const closestX = cx < rect.x ? rect.x : cx > rx2 ? rx2 : cx;
    const closestY = cy < rect.y ? rect.y : cy > ry2 ? ry2 : cy;
    const dx = cx - closestX;
    const dy = cy - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= radius * radius) {
        return null;
    }

    if (distSq === 0) {
        const leftPen = cx - rect.x;
        const rightPen = rx2 - cx;
        const topPen = cy - rect.y;
        const bottomPen = ry2 - cy;

        let minPen = leftPen;
        let nx = -1;
        let ny = 0;

        if (rightPen < minPen) {
            minPen = rightPen;
            nx = 1;
            ny = 0;
        }
        if (topPen < minPen) {
            minPen = topPen;
            nx = 0;
            ny = -1;
        }
        if (bottomPen < minPen) {
            minPen = bottomPen;
            nx = 0;
            ny = 1;
        }

        return { nx, ny, depth: minPen + radius };
    }

    const dist = Math.sqrt(distSq);
    return {
        nx: dx / dist,
        ny: dy / dist,
        depth: radius - dist,
    };
}

/**
 * Zero-allocation in-place circle-vs-walls collision resolution.
 * Mutates entity.x and entity.y directly.
 */
export function resolveWallCollisionsInPlace(
    entity: { x: number; y: number },
    radius: number,
    walls: Wall[]
): void {
    const rSq = radius * radius;
    const len = walls.length;

    for (let pass = 0; pass < 2; pass++) {
        let collided = false;
        for (let i = 0; i < len; i++) {
            const wall = walls[i];
            const wx = wall.x;
            const wy = wall.y;
            const wx2 = wx + wall.w;
            const wy2 = wy + wall.h;

            let x = entity.x;
            let y = entity.y;

            if (x + radius <= wx || x - radius >= wx2 || y + radius <= wy || y - radius >= wy2) {
                continue;
            }

            const closestX = x < wx ? wx : x > wx2 ? wx2 : x;
            const closestY = y < wy ? wy : y > wy2 ? wy2 : y;
            const dx = x - closestX;
            const dy = y - closestY;
            const distSq = dx * dx + dy * dy;

            if (distSq < rSq) {
                collided = true;
                if (distSq === 0) {
                    const leftPen = x - wx;
                    const rightPen = wx2 - x;
                    const topPen = y - wy;
                    const bottomPen = wy2 - y;

                    let minPen = leftPen;
                    let pushX = -(leftPen + radius);
                    let pushY = 0;

                    if (rightPen < minPen) {
                        minPen = rightPen;
                        pushX = rightPen + radius;
                        pushY = 0;
                    }
                    if (topPen < minPen) {
                        minPen = topPen;
                        pushX = 0;
                        pushY = -(topPen + radius);
                    }
                    if (bottomPen < minPen) {
                        pushX = 0;
                        pushY = bottomPen + radius;
                    }

                    x += pushX;
                    y += pushY;
                } else {
                    const dist = Math.sqrt(distSq);
                    const invDist = 1 / dist;
                    const depth = radius - dist;
                    x += dx * invDist * depth;
                    y += dy * invDist * depth;
                }
                entity.x = x;
                entity.y = y;
            }
        }
        if (!collided) break;
    }
}

/**
 * Resolve circle collision with all walls in a map.
 * Returns adjusted position.
 */
export function resolveWallCollisions(
    cx: number,
    cy: number,
    radius: number,
    walls: Wall[]
): { x: number; y: number } {
    const pos = { x: cx, y: cy };
    resolveWallCollisionsInPlace(pos, radius, walls);
    return pos;
}

/**
 * Check if a point is inside any wall (for bullet collision).
 * Skips walls where ignoreGlass is true and wall.blocksBullets === false.
 */
export function getWallAtPoint(
    px: number,
    py: number,
    walls: Wall[],
    ignoreGlass: boolean = false
): Wall | null {
    for (let i = 0; i < walls.length; i++) {
        const wall = walls[i];
        if (ignoreGlass && wall.blocksBullets === false) continue;
        if (px >= wall.x && px <= wall.x + wall.w && py >= wall.y && py <= wall.y + wall.h) {
            return wall;
        }
    }
    return null;
}

/**
 * Simple boolean check for whether a point lies inside any blocking wall.
 */
export function pointInWalls(
    px: number,
    py: number,
    walls: Wall[],
    ignoreGlass: boolean = false
): boolean {
    return getWallAtPoint(px, py, walls, ignoreGlass) !== null;
}

/**
 * Zero-allocation check whether a circle at (x, y) with given radius
 * is completely clear of all walls.
 */
export function isPositionClearOfWalls(
    x: number,
    y: number,
    radius: number,
    walls: Wall[]
): boolean {
    const rSq = radius * radius;
    for (let i = 0; i < walls.length; i++) {
        const wall = walls[i];
        const wx = wall.x;
        const wy = wall.y;
        const wx2 = wx + wall.w;
        const wy2 = wy + wall.h;

        if (x + radius <= wx || x - radius >= wx2 || y + radius <= wy || y - radius >= wy2) {
            continue;
        }

        const closestX = x < wx ? wx : x > wx2 ? wx2 : x;
        const closestY = y < wy ? wy : y > wy2 ? wy2 : y;
        const dx = x - closestX;
        const dy = y - closestY;
        if (dx * dx + dy * dy < rSq) {
            return false;
        }
    }
    return true;
}
