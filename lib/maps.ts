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
    pairId?: 'A' | 'B';
    affectsEnemies?: boolean;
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

export type FloorZoneKind = 'deck' | 'grate' | 'lane' | 'pit' | 'sanctum' | 'bridge';

export interface FloorZone {
    x: number;
    y: number;
    w: number;
    h: number;
    kind: FloorZoneKind;
    color: string;
    accentColor?: string;
    label?: string;
}

export interface MapSpawnPoint {
    x: number;
    y: number;
    label?: string;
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
    subtitle: string;
    width: number;
    height: number;
    perimeterThickness: number;
    floorZones: FloorZone[];
    walls: Wall[];
    hazards: HazardZone[];
    decorations: Decoration[];
    crateSpawns: MapSpawnPoint[];
    terminalSpawns: MapSpawnPoint[];
    theme: MapTheme;
}

// ============================================================================
// MAP 1: SANDBOX — FOUNDRY YARD (2560x2560 = 80x80 tiles of 32px)
// ============================================================================
// Multi-zone industrial foundry:
// - Central COMMAND DECK (wide open spawn >= 384px clear)
// - North & South CONVEYOR EXPRESSWAYS with chained boost pads for lap-kiting
// - 4 distinct asymmetric bays: CARGO BAY 01 (NW), COOLANT WORKS (NE),
//   SMELTER LOADING (SW), TURBINE DOCK (SE)

const SANDBOX_FLOOR_ZONES: FloorZone[] = [
    {
        x: 896,
        y: 896,
        w: 768,
        h: 768,
        kind: 'deck',
        color: 'rgba(255, 183, 3, 0.08)',
        accentColor: '#ffb703',
        label: 'COMMAND DECK',
    },
    {
        x: 512,
        y: 192,
        w: 1536,
        h: 160,
        kind: 'lane',
        color: 'rgba(0, 245, 212, 0.07)',
        accentColor: '#00f5d4',
        label: 'NORTH EXPRESSWAY',
    },
    {
        x: 512,
        y: 2208,
        w: 1536,
        h: 160,
        kind: 'lane',
        color: 'rgba(0, 245, 212, 0.07)',
        accentColor: '#00f5d4',
        label: 'SOUTH EXPRESSWAY',
    },
    {
        x: 128,
        y: 128,
        w: 704,
        h: 704,
        kind: 'grate',
        color: 'rgba(148, 163, 184, 0.07)',
        accentColor: '#ffb703',
        label: 'CARGO BAY 01',
    },
    {
        x: 1728,
        y: 128,
        w: 704,
        h: 704,
        kind: 'grate',
        color: 'rgba(56, 189, 248, 0.07)',
        accentColor: '#38bdf8',
        label: 'COOLANT WORKS',
    },
    {
        x: 128,
        y: 1728,
        w: 704,
        h: 704,
        kind: 'deck',
        color: 'rgba(251, 146, 60, 0.07)',
        accentColor: '#fb923c',
        label: 'SMELTER LOADING',
    },
    {
        x: 1728,
        y: 1728,
        w: 704,
        h: 704,
        kind: 'grate',
        color: 'rgba(148, 163, 184, 0.07)',
        accentColor: '#00f5d4',
        label: 'TURBINE DOCK',
    },
];

const SANDBOX_WALLS: Wall[] = [
    // Asymmetric Command Deck Framing (all >= 384px clear of spawn center 1280,1280)
    { x: 832, y: 1056, w: 64, h: 256, type: 'wall' },
    { x: 1664, y: 1248, w: 64, h: 256, type: 'wall' },
    { x: 1120, y: 832, w: 192, h: 64, type: 'crate' },
    { x: 1248, y: 1664, w: 192, h: 64, type: 'crate' },

    // NW: CARGO BAY 01 — staggered crate cover with wide diagonal escape lanes
    { x: 256, y: 256, w: 192, h: 64, type: 'crate' },
    { x: 256, y: 544, w: 64, h: 192, type: 'crate' },
    { x: 576, y: 480, w: 128, h: 96, type: 'crate' },

    // NE: COOLANT WORKS — pipe/wall baffles framing coolant spill
    { x: 1792, y: 448, w: 192, h: 64, type: 'wall' },
    { x: 2208, y: 256, w: 64, h: 256, type: 'wall' },
    { x: 2048, y: 736, w: 224, h: 64, type: 'wall' },

    // SW: SMELTER LOADING — L-shaped steel bulkhead bunker + flank crate
    { x: 256, y: 2080, w: 256, h: 64, type: 'wall' },
    { x: 256, y: 1824, w: 64, h: 256, type: 'wall' },
    { x: 640, y: 1760, w: 96, h: 128, type: 'crate' },

    // SE: TURBINE DOCK — staggered turbine pillars
    { x: 1856, y: 1856, w: 128, h: 128, type: 'wall' },
    { x: 2176, y: 1760, w: 128, h: 128, type: 'wall' },
    { x: 2144, y: 2144, w: 192, h: 96, type: 'wall' },

    // Mid-Lane Outer Bulkheads
    { x: 448, y: 1120, w: 64, h: 256, type: 'wall' },
    { x: 2048, y: 1184, w: 64, h: 256, type: 'wall' },
];

const SANDBOX_HAZARDS: HazardZone[] = [
    // North Conveyor Expressway Chained Boost Pads
    {
        x: 768,
        y: 224,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 245, 212, 0.28)',
        pulseSpeed: 4,
    },
    {
        x: 1408,
        y: 224,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 245, 212, 0.28)',
        pulseSpeed: 4,
    },

    // South Conveyor Expressway Chained Boost Pads
    {
        x: 768,
        y: 2240,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 245, 212, 0.28)',
        pulseSpeed: 4,
    },
    {
        x: 1408,
        y: 2240,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 245, 212, 0.28)',
        pulseSpeed: 4,
    },

    // SW Smelter Flank Boost Pad
    {
        x: 384,
        y: 1856,
        w: 128,
        h: 160,
        type: 'boost',
        boostMultiplier: 1.45,
        color: 'rgba(255, 183, 3, 0.28)',
        pulseSpeed: 4,
    },

    // NE Coolant Works Slow Spill (affects enemies too)
    {
        x: 1856,
        y: 192,
        w: 256,
        h: 192,
        type: 'slow',
        slowMultiplier: 0.55,
        affectsEnemies: true,
        color: 'rgba(56, 189, 248, 0.24)',
        pulseSpeed: 2,
    },

    // East Approach Coolant Leak (affects enemies too)
    {
        x: 1696,
        y: 896,
        w: 192,
        h: 160,
        type: 'slow',
        slowMultiplier: 0.6,
        affectsEnemies: true,
        color: 'rgba(56, 189, 248, 0.22)',
        pulseSpeed: 2,
    },

    // SW Smelter Slag Vent (mild damage, affects enemies too)
    {
        x: 640,
        y: 2016,
        w: 160,
        h: 128,
        type: 'damage',
        damagePerSecond: 10,
        affectsEnemies: true,
        color: 'rgba(251, 146, 60, 0.28)',
        pulseSpeed: 4,
    },
];

const SANDBOX_DECORATIONS: Decoration[] = [
    // Command Deck Center Symbol
    { x: 1152, y: 1152, w: 256, h: 256, type: 'symbol', color: 'rgba(255, 183, 3, 0.14)', opacity: 0.65 },

    // Command Deck Boundary Decals
    { x: 1152, y: 928, w: 256, h: 32, type: 'floor_decal', color: 'rgba(255, 183, 3, 0.22)', opacity: 0.75 },
    { x: 1152, y: 1600, w: 256, h: 32, type: 'floor_decal', color: 'rgba(255, 183, 3, 0.22)', opacity: 0.75 },

    // Industrial Conduit Cables
    { x: 512, y: 1248, w: 320, h: 32, type: 'cable', color: 'rgba(255, 183, 3, 0.26)', opacity: 0.7 },
    { x: 1728, y: 1248, w: 320, h: 32, type: 'cable', color: 'rgba(255, 183, 3, 0.26)', opacity: 0.7 },
    { x: 1248, y: 352, w: 32, h: 480, type: 'cable', color: 'rgba(0, 245, 212, 0.22)', opacity: 0.65 },
    { x: 1248, y: 1728, w: 32, h: 480, type: 'cable', color: 'rgba(0, 245, 212, 0.22)', opacity: 0.65 },

    // Coolant & Foundry Vents
    { x: 1920, y: 256, w: 64, h: 64, type: 'vent', color: 'rgba(56, 189, 248, 0.35)', opacity: 0.8 },
    { x: 2016, y: 256, w: 64, h: 64, type: 'vent', color: 'rgba(56, 189, 248, 0.35)', opacity: 0.8 },
    { x: 992, y: 992, w: 64, h: 64, type: 'vent', color: 'rgba(148, 163, 184, 0.35)', opacity: 0.75 },
    { x: 1504, y: 1504, w: 64, h: 64, type: 'vent', color: 'rgba(148, 163, 184, 0.35)', opacity: 0.75 },

    // Conveyor Directional Chevrons
    { x: 640, y: 256, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', opacity: 0.85 },
    { x: 1216, y: 256, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', opacity: 0.85 },
    { x: 1856, y: 256, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', opacity: 0.85 },
    { x: 640, y: 2272, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', rotation: Math.PI, opacity: 0.85 },
    { x: 1216, y: 2272, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', rotation: Math.PI, opacity: 0.85 },
    { x: 1856, y: 2272, w: 96, h: 32, type: 'chevron', color: 'rgba(0, 245, 212, 0.45)', rotation: Math.PI, opacity: 0.85 },
];

const SANDBOX_CRATE_SPAWNS: MapSpawnPoint[] = [
    { x: 544, y: 224, label: 'NORTH-CARGO' },
    { x: 416, y: 416, label: 'CARGO-POCKET' },
    { x: 160, y: 896, label: 'WEST-CATWALK' },
    { x: 1984, y: 576, label: 'COOLANT-CACHE' },
    { x: 2400, y: 896, label: 'EAST-GANTRY' },
    { x: 160, y: 1664, label: 'SMELTER-NORTH' },
    { x: 480, y: 2368, label: 'SMELTER-SOUTH' },
    { x: 2048, y: 1920, label: 'TURBINE-CORE' },
    { x: 2368, y: 2400, label: 'DOCK-CORNER' },
];

const SANDBOX_TERMINAL_SPAWNS: MapSpawnPoint[] = [
    { x: 640, y: 736, label: 'TERM-ALPHA' },
    { x: 2304, y: 1344, label: 'TERM-BETA' },
    { x: 1792, y: 2176, label: 'TERM-GAMMA' },
];

export const MAP_SANDBOX: MapConfig = {
    id: 'sandbox',
    name: 'SANDBOX',
    subtitle: 'FOUNDRY YARD',
    width: 2560,
    height: 2560,
    perimeterThickness: 32,
    floorZones: SANDBOX_FLOOR_ZONES,
    walls: SANDBOX_WALLS,
    hazards: SANDBOX_HAZARDS,
    decorations: SANDBOX_DECORATIONS,
    crateSpawns: SANDBOX_CRATE_SPAWNS,
    terminalSpawns: SANDBOX_TERMINAL_SPAWNS,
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

// ============================================================================
// MAP 2: PRODUCTION — SERVER CITADEL (3200x3200 = 100x100 tiles of 32px)
// ============================================================================
// Multi-zone datacenter citadel:
// - MAINFRAME CORE: central sanctum framed by shoot-through glass barriers
//   with 4 wide 256px gateways
// - OUTER FIBER-OPTIC RING HIGHWAY: full-perimeter kiting lane + 4 boost pads
// - 4 Asymmetric Server Wings: CRYO VAULT (NW), BLADE CLUSTER (NE),
//   CAPACITOR ARRAY (SW), ARCHIVE RACKS (SE)

const PRODUCTION_FLOOR_ZONES: FloorZone[] = [
    {
        x: 1120,
        y: 1120,
        w: 960,
        h: 960,
        kind: 'sanctum',
        color: 'rgba(0, 229, 255, 0.08)',
        accentColor: '#00e5ff',
        label: 'MAINFRAME CORE',
    },
    // Outer Fiber-Optic Ring Highway
    {
        x: 224,
        y: 224,
        w: 2752,
        h: 192,
        kind: 'lane',
        color: 'rgba(0, 229, 255, 0.06)',
        accentColor: '#00e5ff',
        label: 'FIBER RING NORTH',
    },
    {
        x: 224,
        y: 2784,
        w: 2752,
        h: 192,
        kind: 'lane',
        color: 'rgba(0, 229, 255, 0.06)',
        accentColor: '#00e5ff',
        label: 'FIBER RING SOUTH',
    },
    {
        x: 224,
        y: 416,
        w: 192,
        h: 2368,
        kind: 'lane',
        color: 'rgba(0, 229, 255, 0.06)',
        accentColor: '#00e5ff',
    },
    {
        x: 2784,
        y: 416,
        w: 192,
        h: 2368,
        kind: 'lane',
        color: 'rgba(0, 229, 255, 0.06)',
        accentColor: '#00e5ff',
    },
    // 4 Asymmetric Server Wings
    {
        x: 480,
        y: 480,
        w: 576,
        h: 576,
        kind: 'grate',
        color: 'rgba(56, 189, 248, 0.07)',
        accentColor: '#38bdf8',
        label: 'CRYO VAULT',
    },
    {
        x: 2144,
        y: 480,
        w: 576,
        h: 576,
        kind: 'deck',
        color: 'rgba(0, 229, 255, 0.06)',
        accentColor: '#00e5ff',
        label: 'BLADE CLUSTER',
    },
    {
        x: 480,
        y: 2144,
        w: 576,
        h: 576,
        kind: 'grate',
        color: 'rgba(255, 42, 109, 0.07)',
        accentColor: '#ff2a6d',
        label: 'CAPACITOR ARRAY',
    },
    {
        x: 2144,
        y: 2144,
        w: 576,
        h: 576,
        kind: 'deck',
        color: 'rgba(0, 229, 255, 0.06)',
        accentColor: '#00e5ff',
        label: 'ARCHIVE RACKS',
    },
];

const PRODUCTION_WALLS: Wall[] = [
    // Central Tactical Glass Core (blocksBullets: false, 4 wide 256px gateways)
    { x: 1120, y: 1120, w: 352, h: 32, type: 'glass', blocksBullets: false },
    { x: 1728, y: 1120, w: 352, h: 32, type: 'glass', blocksBullets: false },
    { x: 1120, y: 2048, w: 352, h: 32, type: 'glass', blocksBullets: false },
    { x: 1728, y: 2048, w: 352, h: 32, type: 'glass', blocksBullets: false },
    { x: 1120, y: 1152, w: 32, h: 320, type: 'glass', blocksBullets: false },
    { x: 1120, y: 1728, w: 32, h: 320, type: 'glass', blocksBullets: false },
    { x: 2048, y: 1152, w: 32, h: 320, type: 'glass', blocksBullets: false },
    { x: 2048, y: 1728, w: 32, h: 320, type: 'glass', blocksBullets: false },

    // NW: CRYO VAULT — vertical server rack chicane (224px aisle)
    { x: 544, y: 576, w: 64, h: 320, type: 'server' },
    { x: 832, y: 704, w: 64, h: 320, type: 'server' },

    // NE: BLADE CLUSTER — horizontal server rack chicane (224px aisle)
    { x: 2240, y: 544, w: 384, h: 64, type: 'server' },
    { x: 2176, y: 832, w: 384, h: 64, type: 'server' },

    // SW: CAPACITOR ARRAY — offset horizontal server racks (224px aisle)
    { x: 544, y: 2240, w: 320, h: 64, type: 'server' },
    { x: 704, y: 2528, w: 320, h: 64, type: 'server' },

    // SE: ARCHIVE RACKS — vertical archive aisles (224px aisle)
    { x: 2272, y: 2208, w: 64, h: 384, type: 'server' },
    { x: 2560, y: 2240, w: 64, h: 384, type: 'server' },

    // Mid-Ring Tactical Cover Pylons
    { x: 704, y: 1472, w: 64, h: 256, type: 'wall' },
    { x: 2432, y: 1472, w: 64, h: 256, type: 'wall' },
];

const PRODUCTION_HAZARDS: HazardZone[] = [
    // 4 Outer Ring Boost Pads (N, S, W, E)
    {
        x: 1472,
        y: 256,
        w: 256,
        h: 128,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 229, 255, 0.28)',
        pulseSpeed: 4,
    },
    {
        x: 1472,
        y: 2816,
        w: 256,
        h: 128,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 229, 255, 0.28)',
        pulseSpeed: 4,
    },
    {
        x: 256,
        y: 1472,
        w: 128,
        h: 256,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 229, 255, 0.28)',
        pulseSpeed: 4,
    },
    {
        x: 2816,
        y: 1472,
        w: 128,
        h: 256,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(0, 229, 255, 0.28)',
        pulseSpeed: 4,
    },

    // Cryo Cooling Chambers (Slow — affects enemies too!)
    {
        x: 640,
        y: 704,
        w: 160,
        h: 192,
        type: 'slow',
        slowMultiplier: 0.55,
        affectsEnemies: true,
        color: 'rgba(56, 189, 248, 0.24)',
        pulseSpeed: 2,
    },
    {
        x: 2304,
        y: 640,
        w: 224,
        h: 160,
        type: 'slow',
        slowMultiplier: 0.55,
        affectsEnemies: true,
        color: 'rgba(56, 189, 248, 0.24)',
        pulseSpeed: 2,
    },

    // High-Voltage Capacitor Relays (Damage — affects enemies too!)
    {
        x: 672,
        y: 2336,
        w: 224,
        h: 160,
        type: 'damage',
        damagePerSecond: 14,
        affectsEnemies: true,
        color: 'rgba(255, 42, 109, 0.34)',
        pulseSpeed: 5,
    },
    {
        x: 1504,
        y: 736,
        w: 192,
        h: 128,
        type: 'damage',
        damagePerSecond: 14,
        affectsEnemies: true,
        color: 'rgba(255, 42, 109, 0.34)',
        pulseSpeed: 5,
    },
    {
        x: 1504,
        y: 2336,
        w: 192,
        h: 128,
        type: 'damage',
        damagePerSecond: 14,
        affectsEnemies: true,
        color: 'rgba(255, 42, 109, 0.34)',
        pulseSpeed: 5,
    },
];

const PRODUCTION_DECORATIONS: Decoration[] = [
    // Fiber-Optic Backbone Cables
    { x: 304, y: 304, w: 2592, h: 32, type: 'cable', color: 'rgba(0, 229, 255, 0.2)', opacity: 0.7 },
    { x: 304, y: 2864, w: 2592, h: 32, type: 'cable', color: 'rgba(0, 229, 255, 0.2)', opacity: 0.7 },
    { x: 1584, y: 384, w: 32, h: 736, type: 'cable', color: 'rgba(0, 229, 255, 0.2)', opacity: 0.65 },
    { x: 1584, y: 2080, w: 32, h: 736, type: 'cable', color: 'rgba(0, 229, 255, 0.2)', opacity: 0.65 },

    // Mainframe Core Center Symbol & Cryo Vents
    { x: 1504, y: 1504, w: 192, h: 192, type: 'symbol', color: 'rgba(0, 229, 255, 0.16)', opacity: 0.65 },
    { x: 688, y: 768, w: 64, h: 64, type: 'vent', color: 'rgba(56, 189, 248, 0.38)', opacity: 0.8 },
    { x: 2384, y: 688, w: 64, h: 64, type: 'vent', color: 'rgba(56, 189, 248, 0.38)', opacity: 0.8 },
    { x: 752, y: 2384, w: 64, h: 64, type: 'vent', color: 'rgba(255, 42, 109, 0.38)', opacity: 0.8 },

    // Ring Highway Chevrons
    { x: 1536, y: 448, w: 128, h: 32, type: 'chevron', color: 'rgba(0, 229, 255, 0.38)', opacity: 0.8 },
    { x: 1536, y: 2720, w: 128, h: 32, type: 'chevron', color: 'rgba(0, 229, 255, 0.38)', rotation: Math.PI, opacity: 0.8 },
];

const PRODUCTION_CRATE_SPAWNS: MapSpawnPoint[] = [
    { x: 320, y: 320, label: 'RING-NW' },
    { x: 2880, y: 320, label: 'RING-NE' },
    { x: 320, y: 2880, label: 'RING-SW' },
    { x: 2880, y: 2880, label: 'RING-SE' },
    { x: 704, y: 544, label: 'CRYO-CACHE' },
    { x: 2688, y: 704, label: 'BLADE-CACHE' },
    { x: 960, y: 1600, label: 'WEST-GATE' },
    { x: 2240, y: 1600, label: 'EAST-GATE' },
    { x: 544, y: 2688, label: 'CAPACITOR-CACHE' },
    { x: 2400, y: 2688, label: 'ARCHIVE-CACHE' },
];

const PRODUCTION_TERMINAL_SPAWNS: MapSpawnPoint[] = [
    { x: 1024, y: 992, label: 'NODE-01' },
    { x: 2496, y: 1024, label: 'NODE-02' },
    { x: 960, y: 2240, label: 'NODE-03' },
    { x: 2400, y: 2016, label: 'NODE-04' },
];

export const MAP_PRODUCTION: MapConfig = {
    id: 'production',
    name: 'PRODUCTION',
    subtitle: 'SERVER CITADEL',
    width: 3200,
    height: 3200,
    perimeterThickness: 32,
    floorZones: PRODUCTION_FLOOR_ZONES,
    walls: PRODUCTION_WALLS,
    hazards: PRODUCTION_HAZARDS,
    decorations: PRODUCTION_DECORATIONS,
    crateSpawns: PRODUCTION_CRATE_SPAWNS,
    terminalSpawns: PRODUCTION_TERMINAL_SPAWNS,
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

// ============================================================================
// MAP 3: KERNEL_PANIC — MELTDOWN REACTOR (3072x3072 = 96x96 tiles of 32px)
// ============================================================================
// Obsidian / crimson / ember reactor core (NO purple-on-dark):
// - Central REACTOR CORE sanctum surrounded by a 4-channel MAGMA TRENCH
// - 4 wide (256px) REINFORCED STEEL CAUSEWAY BRIDGES crossing the magma
// - 2 color-coded paired WARP PORTALS: Pair 'A' (Cyan NW<->SE), Pair 'B' (Amber NE<->SW)
// - Outer Overclock Boost Rails & asymmetric obsidian monolith bastions

const KERNEL_PANIC_FLOOR_ZONES: FloorZone[] = [
    // Central Reactor Sanctum
    {
        x: 1088,
        y: 1088,
        w: 896,
        h: 896,
        kind: 'sanctum',
        color: 'rgba(255, 42, 85, 0.09)',
        accentColor: '#ff2a55',
        label: 'REACTOR CORE',
    },

    // 4-Channel Magma Trench (pit zones surrounding core, broken by 4 wide bridges)
    { x: 896, y: 896, w: 512, h: 192, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },
    { x: 896, y: 1088, w: 192, h: 320, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },
    { x: 1664, y: 896, w: 512, h: 192, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },
    { x: 1984, y: 1088, w: 192, h: 320, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },
    { x: 896, y: 1984, w: 512, h: 192, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },
    { x: 896, y: 1664, w: 192, h: 320, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },
    { x: 1664, y: 1984, w: 512, h: 192, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },
    { x: 1984, y: 1664, w: 192, h: 320, kind: 'pit', color: 'rgba(255, 42, 85, 0.24)', accentColor: '#ff9e00' },

    // 4 Wide Reinforced Steel Causeway Bridges (256px wide, safe crossing)
    {
        x: 1408,
        y: 896,
        w: 256,
        h: 192,
        kind: 'bridge',
        color: 'rgba(255, 158, 0, 0.14)',
        accentColor: '#ff9e00',
        label: 'NORTH CAUSEWAY',
    },
    {
        x: 1408,
        y: 1984,
        w: 256,
        h: 192,
        kind: 'bridge',
        color: 'rgba(255, 158, 0, 0.14)',
        accentColor: '#ff9e00',
        label: 'SOUTH CAUSEWAY',
    },
    {
        x: 896,
        y: 1408,
        w: 192,
        h: 256,
        kind: 'bridge',
        color: 'rgba(255, 158, 0, 0.14)',
        accentColor: '#ff9e00',
        label: 'WEST CAUSEWAY',
    },
    {
        x: 1984,
        y: 1408,
        w: 192,
        h: 256,
        kind: 'bridge',
        color: 'rgba(255, 158, 0, 0.14)',
        accentColor: '#ff9e00',
        label: 'EAST CAUSEWAY',
    },

    // 4 Outer Sector Zones
    {
        x: 192,
        y: 192,
        w: 544,
        h: 544,
        kind: 'deck',
        color: 'rgba(0, 245, 212, 0.06)',
        accentColor: '#00f5d4',
        label: 'WARP ALPHA BAY',
    },
    {
        x: 2336,
        y: 192,
        w: 544,
        h: 544,
        kind: 'deck',
        color: 'rgba(255, 183, 3, 0.06)',
        accentColor: '#ffb703',
        label: 'WARP BETA BAY',
    },
    {
        x: 192,
        y: 2336,
        w: 544,
        h: 544,
        kind: 'grate',
        color: 'rgba(255, 183, 3, 0.06)',
        accentColor: '#ffb703',
        label: 'THERMAL VENT SW',
    },
    {
        x: 2336,
        y: 2336,
        w: 544,
        h: 544,
        kind: 'grate',
        color: 'rgba(0, 245, 212, 0.06)',
        accentColor: '#00f5d4',
        label: 'OVERCLOCK SE',
    },
];

const KERNEL_PANIC_WALLS: Wall[] = [
    // Asymmetric Reactor Core Monoliths (>= 362px from spawn center 1536,1536)
    { x: 1184, y: 1184, w: 96, h: 96, type: 'monolith' },
    { x: 1792, y: 1792, w: 96, h: 96, type: 'monolith' },
    { x: 1792, y: 1216, w: 64, h: 128, type: 'monolith' },

    // Outer Sector Obsidian Monolith Bastions
    { x: 544, y: 384, w: 128, h: 128, type: 'monolith' },
    { x: 256, y: 640, w: 128, h: 96, type: 'monolith' },
    { x: 2400, y: 544, w: 160, h: 96, type: 'monolith' },
    { x: 480, y: 2400, w: 96, h: 192, type: 'monolith' },
    { x: 2368, y: 2368, w: 128, h: 128, type: 'monolith' },

    // Cardinal Outer Cover Bastions
    { x: 1088, y: 448, w: 224, h: 64, type: 'monolith' },
    { x: 1760, y: 2560, w: 224, h: 64, type: 'monolith' },
    { x: 448, y: 1760, w: 64, h: 224, type: 'monolith' },
    { x: 2560, y: 1088, w: 64, h: 224, type: 'monolith' },
];

const KERNEL_PANIC_HAZARDS: HazardZone[] = [
    // 4-Channel Magma Trench Lava Hazards (18 DPS, affects enemies too!)
    { x: 896, y: 896, w: 512, h: 192, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },
    { x: 896, y: 1088, w: 192, h: 320, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },
    { x: 1664, y: 896, w: 512, h: 192, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },
    { x: 1984, y: 1088, w: 192, h: 320, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },
    { x: 896, y: 1984, w: 512, h: 192, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },
    { x: 896, y: 1664, w: 192, h: 320, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },
    { x: 1664, y: 1984, w: 512, h: 192, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },
    { x: 1984, y: 1664, w: 192, h: 320, type: 'damage', damagePerSecond: 18, affectsEnemies: true, color: 'rgba(255, 42, 85, 0.36)', pulseSpeed: 4 },

    // Pair 'A' Cyan Warp Portals: NW (288, 288) <-> SE (2656, 2656)
    {
        x: 224,
        y: 224,
        w: 128,
        h: 128,
        type: 'teleport',
        pairId: 'A',
        targetX: 2496,
        targetY: 2656,
        color: 'rgba(0, 245, 212, 0.42)',
        pulseSpeed: 4,
    },
    {
        x: 2592,
        y: 2592,
        w: 128,
        h: 128,
        type: 'teleport',
        pairId: 'A',
        targetX: 416,
        targetY: 288,
        color: 'rgba(0, 245, 212, 0.42)',
        pulseSpeed: 4,
    },

    // Pair 'B' Amber Warp Portals: NE (2656, 288) <-> SW (288, 2656)
    {
        x: 2592,
        y: 224,
        w: 128,
        h: 128,
        type: 'teleport',
        pairId: 'B',
        targetX: 416,
        targetY: 2656,
        color: 'rgba(255, 183, 3, 0.42)',
        pulseSpeed: 4,
    },
    {
        x: 224,
        y: 2592,
        w: 128,
        h: 128,
        type: 'teleport',
        pairId: 'B',
        targetX: 2496,
        targetY: 288,
        color: 'rgba(255, 183, 3, 0.42)',
        pulseSpeed: 4,
    },

    // 4 Outer Overclock Boost Rails
    {
        x: 1344,
        y: 224,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(255, 158, 0, 0.30)',
        pulseSpeed: 5,
    },
    {
        x: 1344,
        y: 2752,
        w: 384,
        h: 96,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(255, 158, 0, 0.30)',
        pulseSpeed: 5,
    },
    {
        x: 224,
        y: 1344,
        w: 96,
        h: 384,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(255, 158, 0, 0.30)',
        pulseSpeed: 5,
    },
    {
        x: 2752,
        y: 1344,
        w: 96,
        h: 384,
        type: 'boost',
        boostMultiplier: 1.5,
        color: 'rgba(255, 158, 0, 0.30)',
        pulseSpeed: 5,
    },
];

const KERNEL_PANIC_DECORATIONS: Decoration[] = [
    // Reactor Core & Warp Portal Runes
    { x: 1408, y: 1408, w: 256, h: 256, type: 'symbol', color: 'rgba(255, 42, 85, 0.16)', opacity: 0.7 },
    { x: 224, y: 224, w: 128, h: 128, type: 'symbol', color: 'rgba(0, 245, 212, 0.28)', opacity: 0.85 },
    { x: 2592, y: 2592, w: 128, h: 128, type: 'symbol', color: 'rgba(0, 245, 212, 0.28)', opacity: 0.85 },
    { x: 2592, y: 224, w: 128, h: 128, type: 'symbol', color: 'rgba(255, 183, 3, 0.28)', opacity: 0.85 },
    { x: 224, y: 2592, w: 128, h: 128, type: 'symbol', color: 'rgba(255, 183, 3, 0.28)', opacity: 0.85 },

    // Magma Trench Floor Cracks
    { x: 640, y: 640, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },
    { x: 2272, y: 640, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },
    { x: 640, y: 2272, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },
    { x: 2272, y: 2272, w: 160, h: 160, type: 'crack', color: 'rgba(255, 42, 85, 0.32)', opacity: 0.8 },

    // Overclock Rail Chevrons
    { x: 1472, y: 256, w: 128, h: 32, type: 'chevron', color: 'rgba(255, 158, 0, 0.45)', opacity: 0.85 },
    { x: 1472, y: 2784, w: 128, h: 32, type: 'chevron', color: 'rgba(255, 158, 0, 0.45)', rotation: Math.PI, opacity: 0.85 },
];

const KERNEL_PANIC_CRATE_SPAWNS: MapSpawnPoint[] = [
    { x: 768, y: 320, label: 'NORTH-WEST-LANE' },
    { x: 2240, y: 320, label: 'NORTH-EAST-LANE' },
    { x: 544, y: 1216, label: 'WEST-APPROACH' },
    { x: 2528, y: 1856, label: 'EAST-APPROACH' },
    { x: 1536, y: 608, label: 'NORTH-OVERLOOK' },
    { x: 1536, y: 2464, label: 'SOUTH-OVERLOOK' },
    { x: 768, y: 2720, label: 'SOUTH-WEST-LANE' },
    { x: 2240, y: 2720, label: 'SOUTH-EAST-LANE' },
    { x: 1536, y: 1184, label: 'CORE-NORTH-CACHE' },
];

const KERNEL_PANIC_TERMINAL_SPAWNS: MapSpawnPoint[] = [
    { x: 576, y: 1536, label: 'CORE-WEST' },
    { x: 1536, y: 544, label: 'CORE-NORTH' },
    { x: 2496, y: 1536, label: 'CORE-EAST' },
];

export const MAP_KERNEL_PANIC: MapConfig = {
    id: 'kernel_panic',
    name: 'KERNEL_PANIC',
    subtitle: 'MELTDOWN REACTOR',
    width: 3072,
    height: 3072,
    perimeterThickness: 32,
    floorZones: KERNEL_PANIC_FLOOR_ZONES,
    walls: KERNEL_PANIC_WALLS,
    hazards: KERNEL_PANIC_HAZARDS,
    decorations: KERNEL_PANIC_DECORATIONS,
    crateSpawns: KERNEL_PANIC_CRATE_SPAWNS,
    terminalSpawns: KERNEL_PANIC_TERMINAL_SPAWNS,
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
