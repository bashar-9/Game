import { Decoration, FloorZone, MapConfig, Wall } from '../../maps';
import { SPRITE_PATHS, SpriteKey } from '../../sprites/manifest';
import { spriteManager } from '../AssetCache';

const CHUNK_SIZE = 512;
const TILE_SIZE = 32;

interface ChunkEntry {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D | null;
    version: number;
    ox: number;
    oy: number;
    w: number;
    h: number;
}

function getWallSpriteKey(wall: Wall, fallbackKey: SpriteKey): SpriteKey {
    switch (wall.type) {
        case 'crate':
            return 'tile_wall_crate';
        case 'server':
            return 'tile_wall_server';
        case 'monolith':
            return 'tile_wall_monolith';
        case 'glass':
            return 'tile_wall_glass';
        case 'wall':
        case 'fence':
            return 'tile_wall_wall';
        default:
            return fallbackKey in SPRITE_PATHS ? fallbackKey : 'tile_wall_wall';
    }
}

export class MapChunkCache {
    private map: MapConfig;
    private cols: number = 0;
    private rows: number = 0;
    private chunks: (ChunkEntry | null)[] = [];

    constructor(map: MapConfig) {
        this.map = map;
        this.resetGrid(map);
    }

    setMap(map: MapConfig): void {
        if (
            this.map === map &&
            this.cols === Math.ceil(map.width / CHUNK_SIZE) &&
            this.rows === Math.ceil(map.height / CHUNK_SIZE)
        ) {
            return;
        }
        this.dispose();
        this.map = map;
        this.resetGrid(map);
    }

    private resetGrid(map: MapConfig): void {
        this.cols = Math.max(1, Math.ceil(map.width / CHUNK_SIZE));
        this.rows = Math.max(1, Math.ceil(map.height / CHUNK_SIZE));
        this.chunks = new Array<ChunkEntry | null>(this.cols * this.rows).fill(null);
    }

    drawVisibleChunks(
        ctx: CanvasRenderingContext2D,
        camX: number,
        camY: number,
        viewW: number,
        viewH: number
    ): void {
        if (typeof document === 'undefined') return;

        const spriteVersion = spriteManager.getVersion();
        const minCx = Math.max(0, Math.floor(camX / CHUNK_SIZE));
        const maxCx = Math.min(this.cols - 1, Math.floor((camX + viewW) / CHUNK_SIZE));
        const minCy = Math.max(0, Math.floor(camY / CHUNK_SIZE));
        const maxCy = Math.min(this.rows - 1, Math.floor((camY + viewH) / CHUNK_SIZE));

        ctx.imageSmoothingEnabled = false;

        for (let cy = minCy; cy <= maxCy; cy++) {
            for (let cx = minCx; cx <= maxCx; cx++) {
                const idx = cy * this.cols + cx;
                let entry = this.chunks[idx];

                if (!entry) {
                    const ox = cx * CHUNK_SIZE;
                    const oy = cy * CHUNK_SIZE;
                    const w = Math.max(1, Math.min(CHUNK_SIZE, this.map.width - ox));
                    const h = Math.max(1, Math.min(CHUNK_SIZE, this.map.height - oy));
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const cctx = canvas.getContext('2d');
                    entry = {
                        canvas,
                        ctx: cctx,
                        version: -1,
                        ox,
                        oy,
                        w,
                        h,
                    };
                    this.chunks[idx] = entry;
                }

                if (entry.version !== spriteVersion) {
                    this.bakeChunk(entry, spriteVersion);
                }

                ctx.drawImage(entry.canvas, entry.ox, entry.oy);
            }
        }
    }

    private bakeChunk(entry: ChunkEntry, spriteVersion: number): void {
        const cctx = entry.ctx;
        if (!cctx) return;

        const { ox, oy, w, h } = entry;
        const { theme, decorations, walls, floorZones } = this.map;

        cctx.imageSmoothingEnabled = false;
        cctx.clearRect(0, 0, w, h);

        // 1. Tiled 32x32 floor sprite (slightly translucent so parallax starfield shines subtly underneath)
        const floorKey: SpriteKey =
            theme.floorSpriteKey in SPRITE_PATHS ? theme.floorSpriteKey : 'tile_floor_sandbox';
        const floorSprite = spriteManager.get(floorKey);
        const startTileX = Math.floor(ox / TILE_SIZE) * TILE_SIZE;
        const startTileY = Math.floor(oy / TILE_SIZE) * TILE_SIZE;

        cctx.globalAlpha = 0.78;
        for (let ty = startTileY; ty < oy + h; ty += TILE_SIZE) {
            const ly = ty - oy;
            const dh = Math.min(TILE_SIZE, oy + h - ty);
            for (let tx = startTileX; tx < ox + w; tx += TILE_SIZE) {
                const lx = tx - ox;
                const dw = Math.min(TILE_SIZE, ox + w - tx);
                if (
                    dw === TILE_SIZE &&
                    dh === TILE_SIZE &&
                    floorSprite.width === TILE_SIZE &&
                    floorSprite.height === TILE_SIZE
                ) {
                    cctx.drawImage(floorSprite, lx, ly);
                } else {
                    cctx.drawImage(
                        floorSprite,
                        0,
                        0,
                        Math.min(dw, floorSprite.width),
                        Math.min(dh, floorSprite.height),
                        lx,
                        ly,
                        dw,
                        dh
                    );
                }
            }
        }
        cctx.globalAlpha = 1.0;

        // 2. Subtle 1px pixel tile grid
        cctx.fillStyle = theme.gridColor;
        for (let gx = 0; gx < w; gx += TILE_SIZE) {
            cctx.fillRect(gx, 0, 1, h);
        }
        for (let gy = 0; gy < h; gy += TILE_SIZE) {
            cctx.fillRect(0, gy, w, 1);
        }

        // 2.5. Multi-zone 8-bit floor zones (rendered before decorations & walls)
        if (floorZones && floorZones.length > 0) {
            for (let i = 0; i < floorZones.length; i++) {
                const zone = floorZones[i];
                if (
                    zone.x + zone.w < ox ||
                    zone.x > ox + w ||
                    zone.y + zone.h < oy ||
                    zone.y > oy + h
                ) {
                    continue;
                }
                this.drawFloorZone(cctx, zone, ox, oy, w, h);
            }
            cctx.globalAlpha = 1.0;
        }

        // 3. Static floor decorations
        for (let i = 0; i < decorations.length; i++) {
            const dec = decorations[i];
            const pad = dec.rotation ? Math.ceil(Math.hypot(dec.w, dec.h) * 0.5) + 8 : 8;
            if (
                dec.x + dec.w + pad < ox ||
                dec.x - pad > ox + w ||
                dec.y + dec.h + pad < oy ||
                dec.y - pad > oy + h
            ) {
                continue;
            }
            this.drawDecoration(cctx, dec, ox, oy, w, h);
        }
        cctx.globalAlpha = 1.0;

        // 4. Crisp pixel wall drop shadows (rendered before walls)
        for (let i = 0; i < walls.length; i++) {
            const wall = walls[i];
            const shadowOffset = wall.type === 'glass' ? 5 : 8;
            if (
                wall.x + wall.w + shadowOffset < ox ||
                wall.x + shadowOffset > ox + w ||
                wall.y + wall.h + shadowOffset < oy ||
                wall.y + shadowOffset > oy + h
            ) {
                continue;
            }
            cctx.fillStyle = wall.type === 'glass' ? 'rgba(0, 22, 32, 0.35)' : 'rgba(0, 0, 0, 0.58)';
            cctx.fillRect(
                Math.round(wall.x - ox + shadowOffset),
                Math.round(wall.y - oy + shadowOffset),
                Math.round(wall.w),
                Math.round(wall.h)
            );
        }

        // 5. Tiled 32x32 wall sprites + crisp 2px pixel borders
        const fallbackWallKey: SpriteKey =
            theme.wallSpriteKey in SPRITE_PATHS ? theme.wallSpriteKey : 'tile_wall_wall';

        for (let i = 0; i < walls.length; i++) {
            const wall = walls[i];
            if (
                wall.x + wall.w < ox ||
                wall.x > ox + w ||
                wall.y + wall.h < oy ||
                wall.y > oy + h
            ) {
                continue;
            }

            const wallSpriteKey = getWallSpriteKey(wall, fallbackWallKey);
            const wallSprite = spriteManager.get(wallSpriteKey);
            const wx0 = Math.max(wall.x, ox);
            const wy0 = Math.max(wall.y, oy);
            const wx1 = Math.min(wall.x + wall.w, ox + w);
            const wy1 = Math.min(wall.y + wall.h, oy + h);

            const tileStartX = wall.x + Math.floor((wx0 - wall.x) / TILE_SIZE) * TILE_SIZE;
            const tileStartY = wall.y + Math.floor((wy0 - wall.y) / TILE_SIZE) * TILE_SIZE;

            if (wall.type === 'glass') {
                cctx.globalAlpha = 0.78;
            }

            for (let ty = tileStartY; ty < wy1; ty += TILE_SIZE) {
                const srcY = Math.max(0, wy0 - ty);
                const maxH = Math.min(TILE_SIZE, wall.y + wall.h - ty, wy1 - ty) - srcY;
                if (maxH <= 0) continue;

                for (let tx = tileStartX; tx < wx1; tx += TILE_SIZE) {
                    const srcX = Math.max(0, wx0 - tx);
                    const maxW = Math.min(TILE_SIZE, wall.x + wall.w - tx, wx1 - tx) - srcX;
                    if (maxW <= 0) continue;

                    const dx = tx + srcX - ox;
                    const dy = ty + srcY - oy;
                    if (
                        srcX === 0 &&
                        srcY === 0 &&
                        maxW === TILE_SIZE &&
                        maxH === TILE_SIZE &&
                        wallSprite.width === TILE_SIZE &&
                        wallSprite.height === TILE_SIZE
                    ) {
                        cctx.drawImage(wallSprite, dx, dy);
                    } else {
                        cctx.drawImage(
                            wallSprite,
                            srcX,
                            srcY,
                            Math.min(maxW, wallSprite.width - srcX),
                            Math.min(maxH, wallSprite.height - srcY),
                            dx,
                            dy,
                            maxW,
                            maxH
                        );
                    }
                }
            }

            if (wall.type === 'fence') {
                cctx.fillStyle = 'rgba(5, 7, 14, 0.35)';
                for (let fy = wy0; fy < wy1; fy += 8) {
                    cctx.fillRect(wx0 - ox, fy - oy, wx1 - wx0, 2);
                }
            }

            cctx.globalAlpha = 1.0;

            // Crisp 2px pixel borders along actual wall bounds
            const borderColor =
                wall.color || (wall.type === 'glass' ? '#00f5d4' : theme.wallBorderColor);
            const lx = wall.x - ox;
            const ly = wall.y - oy;
            cctx.fillStyle = borderColor;
            cctx.fillRect(lx, ly, wall.w, 2);
            cctx.fillRect(lx, ly + wall.h - 2, wall.w, 2);
            cctx.fillRect(lx, ly, 2, wall.h);
            cctx.fillRect(lx + wall.w - 2, ly, 2, wall.h);
        }

        // 6. Reinforced Outer Perimeter Bulkhead Wall
        this.drawPerimeterBulkhead(cctx, ox, oy, w, h, fallbackWallKey);

        entry.version = spriteVersion;
    }

    private drawFloorZone(
        cctx: CanvasRenderingContext2D,
        zone: FloorZone,
        ox: number,
        oy: number,
        chunkW: number,
        chunkH: number
    ): void {
        const x0 = Math.max(zone.x, ox);
        const y0 = Math.max(zone.y, oy);
        const x1 = Math.min(zone.x + zone.w, ox + chunkW);
        const y1 = Math.min(zone.y + zone.h, oy + chunkH);
        if (x1 <= x0 || y1 <= y0) return;

        const lx = x0 - ox;
        const ly = y0 - oy;
        const lw = x1 - x0;
        const lh = y1 - y0;
        const accent = zone.accentColor || this.map.theme.accentColor || '#00f5d4';

        // Base zone tint
        cctx.globalAlpha = 1.0;
        cctx.fillStyle = zone.color;
        cctx.fillRect(lx, ly, lw, lh);

        switch (zone.kind) {
            case 'deck': {
                cctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
                cctx.fillRect(lx, ly, lw, lh);

                // Crisp pixel border bevel on actual zone edges
                cctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
                if (y0 === zone.y) cctx.fillRect(lx, ly, lw, 2);
                if (x0 === zone.x) cctx.fillRect(lx, ly, 2, lh);

                cctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                if (y1 === zone.y + zone.h) cctx.fillRect(lx, ly + lh - 2, lw, 2);
                if (x1 === zone.x + zone.w) cctx.fillRect(lx + lw - 2, ly, 2, lh);

                cctx.globalAlpha = 0.45;
                cctx.fillStyle = accent;
                if (y0 === zone.y) cctx.fillRect(lx, ly + 2, lw, 1);
                if (y1 === zone.y + zone.h) cctx.fillRect(lx, ly + lh - 3, lw, 1);
                if (x0 === zone.x) cctx.fillRect(lx + 2, ly, 1, lh);
                if (x1 === zone.x + zone.w) cctx.fillRect(lx + lw - 3, ly, 1, lh);

                // Corner rivets
                cctx.globalAlpha = 0.7;
                cctx.fillStyle = accent;
                const corners: [number, number][] = [
                    [zone.x + 8, zone.y + 8],
                    [zone.x + zone.w - 12, zone.y + 8],
                    [zone.x + 8, zone.y + zone.h - 12],
                    [zone.x + zone.w - 12, zone.y + zone.h - 12],
                ];
                for (let c = 0; c < corners.length; c++) {
                    const rx = corners[c][0];
                    const ry = corners[c][1];
                    if (rx + 4 >= ox && rx < ox + chunkW && ry + 4 >= oy && ry < oy + chunkH) {
                        cctx.fillRect(rx - ox, ry - oy, 4, 4);
                    }
                }
                break;
            }
            case 'grate': {
                cctx.fillStyle = 'rgba(5, 7, 14, 0.34)';
                cctx.fillRect(lx, ly, lw, lh);

                // Crisp 4px pixel slat bars (world-aligned every 12px)
                const startGy = Math.ceil(y0 / 12) * 12;
                cctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                for (let gy = startGy; gy + 4 <= y1; gy += 12) {
                    cctx.fillRect(lx, gy - oy, lw, 4);
                }
                cctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
                for (let gy = startGy; gy + 5 <= y1; gy += 12) {
                    cctx.fillRect(lx, gy - oy + 4, lw, 1);
                }

                cctx.globalAlpha = 0.4;
                cctx.fillStyle = accent;
                if (y0 === zone.y) cctx.fillRect(lx, ly, lw, 2);
                if (y1 === zone.y + zone.h) cctx.fillRect(lx, ly + lh - 2, lw, 2);
                if (x0 === zone.x) cctx.fillRect(lx, ly, 2, lh);
                if (x1 === zone.x + zone.w) cctx.fillRect(lx + lw - 2, ly, 2, lh);
                break;
            }
            case 'lane': {
                const isHorizontal = zone.w >= zone.h;
                cctx.globalAlpha = 0.42;
                cctx.fillStyle = accent;

                if (isHorizontal) {
                    const topStripe = zone.y + 4;
                    const botStripe = zone.y + zone.h - 8;
                    if (topStripe + 4 > y0 && topStripe < y1) {
                        cctx.fillRect(lx, topStripe - oy, lw, 4);
                    }
                    if (botStripe + 4 > y0 && botStripe < y1) {
                        cctx.fillRect(lx, botStripe - oy, lw, 4);
                    }

                    const midY = Math.round(zone.y + zone.h * 0.5) - 2;
                    if (midY + 4 > y0 && midY < y1) {
                        cctx.globalAlpha = 0.35;
                        const startDx = Math.floor(x0 / 32) * 32;
                        for (let dx = startDx; dx < x1; dx += 32) {
                            const seg0 = Math.max(x0, dx);
                            const seg1 = Math.min(x1, dx + 16);
                            if (seg1 > seg0) {
                                cctx.fillRect(seg0 - ox, midY - oy, seg1 - seg0, 4);
                            }
                        }
                    }
                } else {
                    const leftStripe = zone.x + 4;
                    const rightStripe = zone.x + zone.w - 8;
                    if (leftStripe + 4 > x0 && leftStripe < x1) {
                        cctx.fillRect(leftStripe - ox, ly, 4, lh);
                    }
                    if (rightStripe + 4 > x0 && rightStripe < x1) {
                        cctx.fillRect(rightStripe - ox, ly, 4, lh);
                    }

                    const midX = Math.round(zone.x + zone.w * 0.5) - 2;
                    if (midX + 4 > x0 && midX < x1) {
                        cctx.globalAlpha = 0.35;
                        const startDy = Math.floor(y0 / 32) * 32;
                        for (let dy = startDy; dy < y1; dy += 32) {
                            const seg0 = Math.max(y0, dy);
                            const seg1 = Math.min(y1, dy + 16);
                            if (seg1 > seg0) {
                                cctx.fillRect(midX - ox, seg0 - oy, 4, seg1 - seg0);
                            }
                        }
                    }
                }
                break;
            }
            case 'pit': {
                // Sunken dark molten/volcanic magma trench base
                cctx.fillStyle = 'rgba(12, 3, 6, 0.78)';
                cctx.fillRect(lx, ly, lw, lh);

                // Inner cliff bevel rim (dark 6px outer + 2px ember inner)
                cctx.fillStyle = '#05070e';
                if (y0 === zone.y) cctx.fillRect(lx, ly, lw, Math.min(6, lh));
                if (y1 === zone.y + zone.h) cctx.fillRect(lx, ly + lh - Math.min(6, lh), lw, Math.min(6, lh));
                if (x0 === zone.x) cctx.fillRect(lx, ly, Math.min(6, lw), lh);
                if (x1 === zone.x + zone.w) cctx.fillRect(lx + lw - Math.min(6, lw), ly, Math.min(6, lw), lh);

                cctx.globalAlpha = 0.65;
                cctx.fillStyle = accent;
                if (y0 === zone.y) cctx.fillRect(lx, ly + 6, lw, 2);
                if (y1 === zone.y + zone.h) cctx.fillRect(lx, ly + lh - 8, lw, 2);
                if (x0 === zone.x) cctx.fillRect(lx + 6, ly, 2, lh);
                if (x1 === zone.x + zone.w) cctx.fillRect(lx + lw - 8, ly, 2, lh);
                break;
            }
            case 'sanctum': {
                cctx.fillStyle = 'rgba(14, 18, 30, 0.42)';
                cctx.fillRect(lx, ly, lw, lh);

                // Outer trim
                cctx.globalAlpha = 0.55;
                cctx.fillStyle = accent;
                if (y0 === zone.y) cctx.fillRect(lx, ly, lw, 2);
                if (y1 === zone.y + zone.h) cctx.fillRect(lx, ly + lh - 2, lw, 2);
                if (x0 === zone.x) cctx.fillRect(lx, ly, 2, lh);
                if (x1 === zone.x + zone.w) cctx.fillRect(lx + lw - 2, ly, 2, lh);

                // Inner double trim inset 8px
                cctx.globalAlpha = 0.32;
                const ix0 = Math.max(zone.x + 8, ox);
                const iy0 = Math.max(zone.y + 8, oy);
                const ix1 = Math.min(zone.x + zone.w - 8, ox + chunkW);
                const iy1 = Math.min(zone.y + zone.h - 8, oy + chunkH);
                if (ix1 > ix0 && iy1 > iy0) {
                    if (iy0 === zone.y + 8) cctx.fillRect(ix0 - ox, iy0 - oy, ix1 - ix0, 2);
                    if (iy1 === zone.y + zone.h - 8) cctx.fillRect(ix0 - ox, iy1 - oy - 2, ix1 - ix0, 2);
                    if (ix0 === zone.x + 8) cctx.fillRect(ix0 - ox, iy0 - oy, 2, iy1 - iy0);
                    if (ix1 === zone.x + zone.w - 8) cctx.fillRect(ix1 - ox - 2, iy0 - oy, 2, iy1 - iy0);
                }
                break;
            }
            case 'bridge': {
                // Reinforced steel causeway deck spanning over magma pits
                cctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
                cctx.fillRect(lx, ly, lw, lh);

                const isHorizontal = zone.w >= zone.h;
                cctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
                if (isHorizontal) {
                    const startRib = Math.ceil(x0 / 32) * 32;
                    for (let rx = startRib; rx < x1; rx += 32) {
                        cctx.fillRect(rx - ox, ly, 3, lh);
                    }
                    // Top & bottom hazard guard-rail curbs
                    const curbSize = 6;
                    const startBlk = Math.floor(x0 / 16) * 16;
                    for (let bx = startBlk; bx < x1; bx += 16) {
                        const seg0 = Math.max(x0, bx);
                        const seg1 = Math.min(x1, bx + 16);
                        if (seg1 <= seg0) continue;
                        const isAmber = (Math.floor(bx / 16) & 1) === 0;
                        cctx.fillStyle = isAmber ? '#ffb703' : '#05070e';
                        if (y0 === zone.y) cctx.fillRect(seg0 - ox, ly, seg1 - seg0, curbSize);
                        if (y1 === zone.y + zone.h) cctx.fillRect(seg0 - ox, ly + lh - curbSize, seg1 - seg0, curbSize);
                    }
                } else {
                    const startRib = Math.ceil(y0 / 32) * 32;
                    for (let ry = startRib; ry < y1; ry += 32) {
                        cctx.fillRect(lx, ry - oy, lw, 3);
                    }
                    const curbSize = 6;
                    const startBlk = Math.floor(y0 / 16) * 16;
                    for (let by = startBlk; by < y1; by += 16) {
                        const seg0 = Math.max(y0, by);
                        const seg1 = Math.min(y1, by + 16);
                        if (seg1 <= seg0) continue;
                        const isAmber = (Math.floor(by / 16) & 1) === 0;
                        cctx.fillStyle = isAmber ? '#ffb703' : '#05070e';
                        if (x0 === zone.x) cctx.fillRect(lx, seg0 - oy, curbSize, seg1 - seg0);
                        if (x1 === zone.x + zone.w) cctx.fillRect(lx + lw - curbSize, seg0 - oy, curbSize, seg1 - seg0);
                    }
                }
                break;
            }
        }

        // Crisp low-opacity 8-bit floor stencil label
        if (zone.label) {
            const labelX = zone.x + 14;
            const labelY = zone.y + 18;
            if (
                labelX + 240 >= ox &&
                labelX - 16 <= ox + chunkW &&
                labelY + 16 >= oy &&
                labelY - 16 <= oy + chunkH
            ) {
                cctx.globalAlpha = 0.26;
                cctx.font = 'bold 12px monospace';
                cctx.textAlign = 'left';
                cctx.textBaseline = 'top';
                cctx.fillStyle = '#05070e';
                cctx.fillText(zone.label, labelX - ox + 1, labelY - oy + 1);
                cctx.fillStyle = accent;
                cctx.fillText(zone.label, labelX - ox, labelY - oy);
            }
        }

        cctx.globalAlpha = 1.0;
    }

    private drawPerimeterBulkhead(
        cctx: CanvasRenderingContext2D,
        ox: number,
        oy: number,
        chunkW: number,
        chunkH: number,
        fallbackWallKey: SpriteKey
    ): void {
        const p = this.map.perimeterThickness || 32;
        const mapW = this.map.width;
        const mapH = this.map.height;
        if (p <= 0 || mapW <= 0 || mapH <= 0) return;

        const wallSprite = spriteManager.get(fallbackWallKey);
        const accent = this.map.theme.accentColor || this.map.theme.wallBorderColor || '#ffb703';

        const strips: [number, number, number, number][] = [
            [0, 0, mapW, p],
            [0, mapH - p, mapW, p],
            [0, p, p, mapH - p * 2],
            [mapW - p, p, p, mapH - p * 2],
        ];

        for (let s = 0; s < strips.length; s++) {
            const sx = strips[s][0];
            const sy = strips[s][1];
            const sw = strips[s][2];
            const sh = strips[s][3];
            if (sw <= 0 || sh <= 0) continue;

            const x0 = Math.max(sx, ox);
            const y0 = Math.max(sy, oy);
            const x1 = Math.min(sx + sw, ox + chunkW);
            const y1 = Math.min(sy + sh, oy + chunkH);
            if (x1 <= x0 || y1 <= y0) continue;

            const tileStartX = Math.floor(x0 / TILE_SIZE) * TILE_SIZE;
            const tileStartY = Math.floor(y0 / TILE_SIZE) * TILE_SIZE;

            for (let ty = tileStartY; ty < y1; ty += TILE_SIZE) {
                const srcY = Math.max(0, y0 - ty);
                const maxH = Math.min(TILE_SIZE, y1 - ty) - srcY;
                if (maxH <= 0) continue;
                for (let tx = tileStartX; tx < x1; tx += TILE_SIZE) {
                    const srcX = Math.max(0, x0 - tx);
                    const maxW = Math.min(TILE_SIZE, x1 - tx) - srcX;
                    if (maxW <= 0) continue;
                    cctx.drawImage(
                        wallSprite,
                        srcX,
                        srcY,
                        Math.min(maxW, wallSprite.width - srcX),
                        Math.min(maxH, wallSprite.height - srcY),
                        tx + srcX - ox,
                        ty + srcY - oy,
                        maxW,
                        maxH
                    );
                }
            }

            // Diagonal pixel hazard caution stripes along perimeter bulkhead
            const stripeStartX = Math.floor(x0 / 16) * 16;
            const stripeStartY = Math.floor(y0 / 16) * 16;
            cctx.globalAlpha = 0.42;
            for (let py = stripeStartY; py < y1; py += 4) {
                for (let px = stripeStartX; px < x1; px += 4) {
                    if (((px + py) & 16) === 0) {
                        const dx = Math.max(x0, px);
                        const dy = Math.max(y0, py);
                        const dw = Math.min(x1, px + 4) - dx;
                        const dh = Math.min(y1, py + 4) - dy;
                        if (dw > 0 && dh > 0) {
                            cctx.fillStyle = '#ffb703';
                            cctx.fillRect(dx - ox, dy - oy, dw, dh);
                        }
                    }
                }
            }
            cctx.globalAlpha = 1.0;

            // Crisp 2px inner bulkhead rim
            cctx.fillStyle = accent;
            if (s === 0 && y1 === p) {
                cctx.fillRect(x0 - ox, p - 2 - oy, x1 - x0, 2);
            } else if (s === 1 && y0 === mapH - p) {
                cctx.fillRect(x0 - ox, mapH - p - oy, x1 - x0, 2);
            } else if (s === 2 && x1 === p) {
                cctx.fillRect(p - 2 - ox, y0 - oy, 2, y1 - y0);
            } else if (s === 3 && x0 === mapW - p) {
                cctx.fillRect(mapW - p - ox, y0 - oy, 2, y1 - y0);
            }
        }
    }

    private drawDecoration(
        cctx: CanvasRenderingContext2D,
        dec: Decoration,
        ox: number,
        oy: number,
        chunkW: number,
        chunkH: number
    ): void {
        cctx.globalAlpha = dec.opacity ?? 0.8;

        if (dec.type === 'cable' && !dec.rotation) {
            const x0 = Math.max(dec.x, ox);
            const y0 = Math.max(dec.y, oy);
            const x1 = Math.min(dec.x + dec.w, ox + chunkW);
            const y1 = Math.min(dec.y + dec.h, oy + chunkH);
            if (x1 <= x0 || y1 <= y0) return;

            const lx = x0 - ox;
            const ly = y0 - oy;
            const lw = x1 - x0;
            const lh = y1 - y0;

            cctx.fillStyle = 'rgba(5, 7, 14, 0.65)';
            cctx.fillRect(lx, ly, lw, lh);

            cctx.fillStyle = dec.color;
            if (dec.w >= dec.h) {
                const stripY = dec.y - oy + Math.floor(dec.h * 0.35);
                const stripH = Math.max(2, Math.floor(dec.h * 0.3));
                cctx.fillRect(lx, stripY, lw, stripH);

                const firstNode = Math.ceil(x0 / 64) * 64;
                cctx.fillStyle = '#05070e';
                for (let nx = firstNode; nx < x1; nx += 64) {
                    cctx.fillRect(nx - ox - 3, dec.y - oy + Math.floor(dec.h / 2) - 4, 6, 8);
                }
            } else {
                const stripX = dec.x - ox + Math.floor(dec.w * 0.35);
                const stripW = Math.max(2, Math.floor(dec.w * 0.3));
                cctx.fillRect(stripX, ly, stripW, lh);

                const firstNode = Math.ceil(y0 / 64) * 64;
                cctx.fillStyle = '#05070e';
                for (let ny = firstNode; ny < y1; ny += 64) {
                    cctx.fillRect(dec.x - ox + Math.floor(dec.w / 2) - 4, ny - oy - 3, 8, 6);
                }
            }
            return;
        }

        cctx.save();
        if (dec.rotation) {
            cctx.translate(dec.x - ox + dec.w / 2, dec.y - oy + dec.h / 2);
            cctx.rotate(dec.rotation);
            cctx.translate(-dec.w / 2, -dec.h / 2);
        } else {
            cctx.translate(dec.x - ox, dec.y - oy);
        }

        switch (dec.type) {
            case 'cable': {
                cctx.fillStyle = 'rgba(5, 7, 14, 0.65)';
                cctx.fillRect(0, 0, dec.w, dec.h);
                cctx.fillStyle = dec.color;
                cctx.fillRect(0, Math.floor(dec.h * 0.35), dec.w, Math.max(2, Math.floor(dec.h * 0.3)));
                break;
            }
            case 'floor_decal': {
                cctx.fillStyle = dec.color;
                cctx.fillRect(0, 0, dec.w, dec.h);
                cctx.fillStyle = 'rgba(5, 7, 14, 0.45)';
                for (let x = 0; x < dec.w; x += 24) {
                    cctx.fillRect(x, 0, 10, dec.h);
                }
                cctx.fillStyle = dec.color;
                cctx.fillRect(0, 0, dec.w, 2);
                cctx.fillRect(0, dec.h - 2, dec.w, 2);
                break;
            }
            case 'vent': {
                cctx.fillStyle = '#05070e';
                cctx.fillRect(0, 0, dec.w, dec.h);
                cctx.fillStyle = '#141b26';
                cctx.fillRect(3, 3, dec.w - 6, dec.h - 6);
                cctx.fillStyle = dec.color;
                for (let y = 7; y < dec.h - 6; y += 7) {
                    cctx.fillRect(6, y, dec.w - 12, 3);
                }
                cctx.fillRect(2, 2, 3, 3);
                cctx.fillRect(dec.w - 5, 2, 3, 3);
                cctx.fillRect(2, dec.h - 5, 3, 3);
                cctx.fillRect(dec.w - 5, dec.h - 5, 3, 3);
                break;
            }
            case 'chevron': {
                cctx.fillStyle = dec.color;
                const midY = Math.floor(dec.h / 2);
                const arm = Math.max(4, Math.min(12, Math.floor(dec.h * 0.36)));
                for (let x = 6; x < dec.w - arm - 4; x += 24) {
                    for (let step = 0; step <= arm; step += 2) {
                        cctx.fillRect(x + step, midY - arm + step, 3, 2);
                        cctx.fillRect(x + step, midY + arm - step - 2, 3, 2);
                    }
                }
                break;
            }
            case 'crack': {
                cctx.fillStyle = dec.color;
                let cx = Math.floor(dec.w * 0.15);
                let cy = Math.floor(dec.h * 0.15);
                const seedBase = ((Math.floor(dec.x) * 37) ^ (Math.floor(dec.y) * 91)) >>> 0;
                const steps = 10;
                const stepX = Math.max(4, Math.floor((dec.w * 0.7) / steps));
                const stepY = Math.max(4, Math.floor((dec.h * 0.7) / steps));
                for (let s = 0; s < steps; s++) {
                    const jitter = ((seedBase + s * 17) % 5) - 2;
                    cctx.fillRect(cx, cy, stepX, 3);
                    cx += stepX;
                    cctx.fillRect(cx - 2, cy, 3, stepY + jitter);
                    cy += stepY + jitter;
                    if (s % 3 === 1) {
                        cctx.fillRect(cx, cy - 10, 12, 2);
                    }
                }
                break;
            }
            case 'symbol': {
                cctx.fillStyle = dec.color;
                const s = Math.min(dec.w, dec.h);
                const bx = Math.floor((dec.w - s) / 2);
                const by = Math.floor((dec.h - s) / 2);
                const t = Math.max(2, Math.floor(s / 32));
                const corner = Math.floor(s * 0.22);

                // Crisp pixel corner brackets
                cctx.fillRect(bx, by, corner, t);
                cctx.fillRect(bx, by, t, corner);
                cctx.fillRect(bx + s - corner, by, corner, t);
                cctx.fillRect(bx + s - t, by, t, corner);
                cctx.fillRect(bx, by + s - t, corner, t);
                cctx.fillRect(bx, by + s - corner, t, corner);
                cctx.fillRect(bx + s - corner, by + s - t, corner, t);
                cctx.fillRect(bx + s - t, by + s - corner, t, corner);

                // Inner reticle frame and crosshair
                const inset = Math.floor(s * 0.25);
                const inner = s - inset * 2;
                cctx.fillRect(bx + inset, by + inset, inner, t);
                cctx.fillRect(bx + inset, by + inset + inner - t, inner, t);
                cctx.fillRect(bx + inset, by + inset, t, inner);
                cctx.fillRect(bx + inset + inner - t, by + inset, t, inner);

                const mid = Math.floor(s / 2);
                cctx.fillRect(bx + mid - Math.floor(s * 0.14), by + mid - 1, Math.floor(s * 0.28), 2);
                cctx.fillRect(bx + mid - 1, by + mid - Math.floor(s * 0.14), 2, Math.floor(s * 0.28));
                break;
            }
        }

        cctx.restore();
    }

    dispose(): void {
        for (let i = 0; i < this.chunks.length; i++) {
            const entry = this.chunks[i];
            if (entry) {
                entry.canvas.width = 0;
                entry.canvas.height = 0;
                this.chunks[i] = null;
            }
        }
        this.chunks = [];
    }
}
