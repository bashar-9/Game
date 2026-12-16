import { HazardZone, MapConfig, Wall } from '../../maps';
import { drawJoystick } from '../../utils';
import { Bullet } from '../Bullet';
import { Camera } from '../Camera';
import { Enemy } from '../enemies/Enemy';
import { InputManager } from '../InputManager';
import { Particle } from '../Particle';
import { Pickup } from '../Pickup';
import { Player } from '../Player';
import { DamageNumber, EnemyBullet, StarPoint } from '../types';
import { MapChunkCache } from './MapChunkCache';
import { BulletRenderer } from './renderers/BulletRenderer';
import { DamageNumberRenderer } from './renderers/DamageNumberRenderer';
import { EnemyRenderer } from './renderers/EnemyRenderer';
import { ParticleRenderer } from './renderers/ParticleRenderer';
import { PickupRenderer } from './renderers/PickupRenderer';
import { PlayerRenderer } from './renderers/PlayerRenderer';

const MINIMAP_SIZE = 150;

export interface RenderContext {
    ctx: CanvasRenderingContext2D;
    dpr: number;
    width: number;
    height: number;
    alpha: number;
    camera: Camera;
    currentMap: MapConfig;
    player: Player;
    enemies: Enemy[];
    bullets: Bullet[];
    enemyBullets: EnemyBullet[];
    pickups: Pickup[];
    particles: Particle[];
    damageNumbers: DamageNumber[];
    stars: StarPoint[];
    frames: number;
    simTime: number;
    inputManager: InputManager;
    worldWidth: number;
    worldHeight: number;
}

export class RenderSystem {
    private chunkCache: MapChunkCache;
    private map: MapConfig;
    private staticMinimapCanvas: HTMLCanvasElement | null = null;
    private displayMinimapCanvas: HTMLCanvasElement | null = null;
    private displayMinimapCtx: CanvasRenderingContext2D | null = null;
    private minimapDirty: boolean = true;
    private lastMinimapFrame: number = -10;

    constructor(map: MapConfig) {
        this.map = map;
        this.chunkCache = new MapChunkCache(map);
        this.initMinimapCanvases();
        this.bakeStaticMinimap(map);
    }

    setMap(map: MapConfig): void {
        this.map = map;
        this.chunkCache.setMap(map);
        this.minimapDirty = true;
        this.lastMinimapFrame = -10;
        this.bakeStaticMinimap(map);
    }

    private initMinimapCanvases(): void {
        if (typeof document === 'undefined') return;
        if (!this.staticMinimapCanvas) {
            this.staticMinimapCanvas = document.createElement('canvas');
            this.staticMinimapCanvas.width = MINIMAP_SIZE;
            this.staticMinimapCanvas.height = MINIMAP_SIZE;
        }
        if (!this.displayMinimapCanvas) {
            this.displayMinimapCanvas = document.createElement('canvas');
            this.displayMinimapCanvas.width = MINIMAP_SIZE;
            this.displayMinimapCanvas.height = MINIMAP_SIZE;
            this.displayMinimapCtx = this.displayMinimapCanvas.getContext('2d');
        }
    }

    private bakeStaticMinimap(map: MapConfig): void {
        this.initMinimapCanvases();
        const canvas = this.staticMinimapCanvas;
        if (!canvas) return;
        const mctx = canvas.getContext('2d');
        if (!mctx) return;

        mctx.imageSmoothingEnabled = false;
        mctx.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);

        // Background
        mctx.fillStyle = 'rgba(11, 14, 20, 0.86)';
        mctx.fillRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);

        const maxDim = Math.max(1, map.width, map.height);
        const scale = MINIMAP_SIZE / maxDim;
        const mapW = Math.round(map.width * scale);
        const mapH = Math.round(map.height * scale);

        // Subtle inner grid quarter marks
        mctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        mctx.fillRect(Math.floor(mapW * 0.5), 0, 1, mapH);
        mctx.fillRect(0, Math.floor(mapH * 0.5), mapW, 1);

        // Hazards tint on minimap
        for (let i = 0; i < map.hazards.length; i++) {
            const hz = map.hazards[i];
            if (hz.type === 'teleport') mctx.fillStyle = 'rgba(0, 245, 212, 0.35)';
            else if (hz.type === 'boost') mctx.fillStyle = 'rgba(112, 224, 0, 0.32)';
            else if (hz.type === 'damage') mctx.fillStyle = 'rgba(255, 42, 109, 0.28)';
            else mctx.fillStyle = 'rgba(0, 229, 255, 0.22)';

            mctx.fillRect(
                Math.floor(hz.x * scale),
                Math.floor(hz.y * scale),
                Math.max(2, Math.ceil(hz.w * scale)),
                Math.max(2, Math.ceil(hz.h * scale))
            );
        }

        // Static walls
        for (let i = 0; i < map.walls.length; i++) {
            const w = map.walls[i];
            if (w.type === 'glass') mctx.fillStyle = 'rgba(0, 245, 212, 0.38)';
            else if (w.type === 'server') mctx.fillStyle = 'rgba(0, 229, 255, 0.65)';
            else if (w.type === 'crate') mctx.fillStyle = 'rgba(255, 183, 3, 0.55)';
            else if (w.type === 'monolith') mctx.fillStyle = 'rgba(255, 42, 109, 0.65)';
            else mctx.fillStyle = 'rgba(148, 163, 184, 0.6)';

            mctx.fillRect(
                Math.floor(w.x * scale),
                Math.floor(w.y * scale),
                Math.max(1, Math.ceil(w.w * scale)),
                Math.max(1, Math.ceil(w.h * scale))
            );
        }

        // 2px crisp arcade border
        mctx.fillStyle = map.theme.accentColor || map.theme.wallBorderColor || '#00f5d4';
        mctx.fillRect(0, 0, MINIMAP_SIZE, 2);
        mctx.fillRect(0, MINIMAP_SIZE - 2, MINIMAP_SIZE, 2);
        mctx.fillRect(0, 0, 2, MINIMAP_SIZE);
        mctx.fillRect(MINIMAP_SIZE - 2, 0, 2, MINIMAP_SIZE);

        this.minimapDirty = false;
    }

    draw(rc: RenderContext): void {
        const {
            ctx,
            dpr,
            width,
            height,
            alpha,
            camera,
            currentMap,
            player,
            enemies,
            bullets,
            enemyBullets,
            pickups,
            particles,
            damageNumbers,
            stars,
            frames,
            simTime,
            inputManager,
            worldWidth,
            worldHeight,
        } = rc;

        if (currentMap !== this.map) {
            this.setMap(currentMap);
        }

        const safeDpr = dpr > 0 ? dpr : 1;
        const rawCamX = camera.getInterpolatedX(alpha) + (camera.shakeOffsetX || 0);
        const rawCamY = camera.getInterpolatedY(alpha) + (camera.shakeOffsetY || 0);
        const camX = Math.round(rawCamX * safeDpr) / safeDpr;
        const camY = Math.round(rawCamY * safeDpr) / safeDpr;
        const theme = currentMap.theme;

        // 1. Screen-space clear & Parallax Pixel Starfield
        ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = theme.backgroundColor;
        ctx.fillRect(0, 0, width, height);

        if (stars.length > 0) {
            const spanW = worldWidth > width ? worldWidth : width + 32;
            const spanH = worldHeight > height ? worldHeight : height + 32;
            let lastColor = '';

            for (let i = 0; i < stars.length; i++) {
                const star = stars[i];
                const parallax = star.parallax || 0.35;
                let sx = (star.x - camX * parallax) % spanW;
                let sy = (star.y - camY * parallax) % spanH;
                if (sx < 0) sx += spanW;
                if (sy < 0) sy += spanH;

                if (sx > width || sy > height) continue;

                const pxSize = star.size >= 1.5 ? 2 : 1;
                const col = star.color || '#ffffff';
                if (col !== lastColor) {
                    ctx.fillStyle = col;
                    lastColor = col;
                }
                ctx.globalAlpha = star.alpha;
                ctx.fillRect(Math.floor(sx), Math.floor(sy), pxSize, pxSize);
            }
            ctx.globalAlpha = 1.0;
        }

        // 2. World-space Transform
        ctx.setTransform(safeDpr, 0, 0, safeDpr, -camX * safeDpr, -camY * safeDpr);
        ctx.imageSmoothingEnabled = false;

        // Pre-baked 512x512 Tilemap Chunks (only 4-9 visible chunks blitted)
        this.chunkCache.drawVisibleChunks(ctx, camX, camY, width, height);

        // Crisp 3px World Boundary Perimeter
        const borderCol = theme.accentColor || theme.wallBorderColor || '#00f5d4';
        ctx.fillStyle = borderCol;
        ctx.fillRect(0, 0, worldWidth, 3);
        ctx.fillRect(0, worldHeight - 3, worldWidth, 3);
        ctx.fillRect(0, 0, 3, worldHeight);
        ctx.fillRect(worldWidth - 3, 0, 3, worldHeight);

        // 3. Dynamic Animated Overlays atop Chunks (frustum-culled)
        this.drawServerWallLEDs(ctx, currentMap.walls, camera, frames);
        this.drawAnimatedHazards(ctx, currentMap.hazards, camera, frames, simTime);

        // 4. Entities (interpolated with alpha & frustum-culled)
        PickupRenderer.drawAll(ctx, pickups, alpha, frames, camera);
        BulletRenderer.drawPlayerBullets(ctx, bullets, alpha, camera, safeDpr, camX, camY);
        BulletRenderer.drawEnemyBullets(ctx, enemyBullets, alpha, camera, safeDpr, camX, camY);
        EnemyRenderer.drawAll(ctx, enemies, alpha, frames, camera, safeDpr, camX, camY);
        PlayerRenderer.draw(ctx, player, frames, alpha, safeDpr, camX, camY);
        ParticleRenderer.drawAll(ctx, particles, alpha, camera);
        DamageNumberRenderer.drawAll(ctx, damageNumbers, alpha, camera);

        // 5. Screen-space HUD (Minimap + Touch Joystick)
        ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
        ctx.imageSmoothingEnabled = false;

        this.drawMinimap(
            ctx,
            width,
            height,
            worldWidth,
            worldHeight,
            player,
            enemies,
            camX,
            camY,
            frames,
            alpha
        );

        if (inputManager?.joystick) {
            drawJoystick(ctx, inputManager.joystick);
        }
    }

    private drawServerWallLEDs(
        ctx: CanvasRenderingContext2D,
        walls: Wall[],
        camera: Camera,
        frames: number
    ): void {
        const tick = Math.floor(frames / 18);
        for (let i = 0; i < walls.length; i++) {
            const wall = walls[i];
            if (wall.type !== 'server') continue;
            if (!camera.isVisible(wall.x, wall.y, wall.w, wall.h, 16)) continue;

            const xEnd = wall.x + wall.w - 4;
            const yEnd = wall.y + wall.h - 4;
            for (let ty = wall.y; ty < yEnd; ty += 32) {
                for (let tx = wall.x; tx < xEnd; tx += 32) {
                    const seed = (((tx * 73856093) ^ (ty * 19349663)) >>> 0) % 97;
                    const phase = (tick + seed) % 3;

                    if (phase === 0) {
                        ctx.fillStyle = '#00f5d4';
                        ctx.fillRect(tx + 6, ty + 7, 3, 2);
                        ctx.fillStyle = '#ffb703';
                        ctx.fillRect(tx + 21, ty + 19, 3, 2);
                    } else if (phase === 1) {
                        ctx.fillStyle = '#ff2a6d';
                        ctx.fillRect(tx + 11, ty + 7, 3, 2);
                        ctx.fillStyle = '#00f5d4';
                        ctx.fillRect(tx + 16, ty + 19, 3, 2);
                    } else {
                        ctx.fillStyle = '#00f5d4';
                        ctx.fillRect(tx + 6, ty + 19, 3, 2);
                        ctx.fillRect(tx + 21, ty + 7, 3, 2);
                    }
                }
            }
        }
    }

    private drawAnimatedHazards(
        ctx: CanvasRenderingContext2D,
        hazards: HazardZone[],
        camera: Camera,
        frames: number,
        simTime: number
    ): void {
        const t = simTime > 0 ? simTime : frames / 60;
        for (let i = 0; i < hazards.length; i++) {
            const h = hazards[i];
            if (!camera.isVisible(h.x, h.y, h.w, h.h, 16)) continue;

            const pulseSpeed = h.pulseSpeed || 3;
            const wave = 0.5 + 0.5 * Math.sin(t * pulseSpeed * 2.4);

            if (h.type === 'damage') {
                // Pulsing caution fill + corner brackets + pixel embers
                ctx.fillStyle = h.color || 'rgba(255, 42, 109, 0.25)';
                ctx.globalAlpha = 0.22 + wave * 0.25;
                ctx.fillRect(h.x, h.y, h.w, h.h);

                ctx.globalAlpha = 0.85;
                ctx.fillStyle = Math.floor(frames / 15) % 2 === 0 ? '#ff2a6d' : '#ffb703';
                ctx.fillRect(h.x, h.y, h.w, 2);
                ctx.fillRect(h.x, h.y + h.h - 2, h.w, 2);
                ctx.fillRect(h.x, h.y, 2, h.h);
                ctx.fillRect(h.x + h.w - 2, h.y, 2, h.h);

                // Deterministic rising pixel ember dots
                const spanX = Math.max(8, h.w - 16);
                const spanY = Math.max(8, h.h - 16);
                const emberCount = Math.min(10, Math.max(4, Math.floor((h.w * h.h) / 4800)));
                for (let e = 0; e < emberCount; e++) {
                    const ex = h.x + 8 + ((e * 53 + Math.floor(t * 24) * (1 + (e % 2))) % spanX);
                    const ey = h.y + h.h - 8 - ((Math.floor(t * 36) + e * 31) % spanY);
                    ctx.fillStyle = e % 2 === 0 ? '#ffb703' : '#ff2a6d';
                    ctx.fillRect(ex, ey, 3, 3);
                }

                if (h.w >= 96) {
                    ctx.fillStyle = '#05070e';
                    ctx.font = 'bold 10px monospace';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('! HAZARD !', h.x + h.w * 0.5 + 1, h.y + h.h * 0.5 + 1);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillText('! HAZARD !', h.x + h.w * 0.5, h.y + h.h * 0.5);
                }
            } else if (h.type === 'slow') {
                // Cryo pulse grid
                ctx.fillStyle = h.color || 'rgba(0, 229, 255, 0.2)';
                ctx.globalAlpha = 0.16 + wave * 0.14;
                ctx.fillRect(h.x, h.y, h.w, h.h);

                ctx.fillStyle = '#00e5ff';
                ctx.globalAlpha = 0.25 + wave * 0.3;
                for (let gx = h.x + 16; gx < h.x + h.w; gx += 24) {
                    ctx.fillRect(gx, h.y + 2, 1, h.h - 4);
                }
                for (let gy = h.y + 16; gy < h.y + h.h; gy += 24) {
                    ctx.fillRect(h.x + 2, gy, h.w - 4, 1);
                }

                // Border + cryo pixel crosshairs
                ctx.globalAlpha = 0.75;
                ctx.fillRect(h.x, h.y, h.w, 2);
                ctx.fillRect(h.x, h.y + h.h - 2, h.w, 2);
                ctx.fillRect(h.x, h.y, 2, h.h);
                ctx.fillRect(h.x + h.w - 2, h.y, 2, h.h);

                const cx = Math.round(h.x + h.w * 0.5);
                const cy = Math.round(h.y + h.h * 0.5);
                ctx.fillStyle = '#a5f3fc';
                ctx.fillRect(cx - 5, cy - 1, 10, 2);
                ctx.fillRect(cx - 1, cy - 5, 2, 10);
            } else if (h.type === 'teleport') {
                // Rotating 8-bit warp diamond / runes
                ctx.fillStyle = h.color || 'rgba(255, 158, 0, 0.35)';
                ctx.globalAlpha = 0.22 + wave * 0.18;
                ctx.fillRect(h.x, h.y, h.w, h.h);

                const cx = Math.round(h.x + h.w * 0.5);
                const cy = Math.round(h.y + h.h * 0.5);
                const outerR = Math.min(h.w, h.h) * 0.38;
                const innerR = outerR * 0.52;

                ctx.globalAlpha = 0.9;
                ctx.fillStyle = '#ffb703';
                ctx.fillRect(h.x, h.y, h.w, 2);
                ctx.fillRect(h.x, h.y + h.h - 2, h.w, 2);
                ctx.fillRect(h.x, h.y, 2, h.h);
                ctx.fillRect(h.x + h.w - 2, h.y, 2, h.h);

                // Orbiting 8-bit rune squares
                const rot = t * 2.8;
                for (let k = 0; k < 8; k++) {
                    const a = rot + (k * Math.PI) / 4;
                    const rx = Math.round(cx + Math.cos(a) * outerR) - 2;
                    const ry = Math.round(cy + Math.sin(a) * outerR) - 2;
                    ctx.fillStyle = k % 2 === 0 ? '#00f5d4' : '#ffb703';
                    ctx.fillRect(rx, ry, 4, 4);
                }

                // Counter-rotating inner pixel diamond nodes
                const innerRot = -t * 4.2;
                for (let k = 0; k < 4; k++) {
                    const a = innerRot + (k * Math.PI) / 2;
                    const rx = Math.round(cx + Math.cos(a) * innerR) - 2;
                    const ry = Math.round(cy + Math.sin(a) * innerR) - 2;
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(rx, ry, 4, 4);
                }

                ctx.fillStyle = '#00f5d4';
                ctx.fillRect(cx - 4, cy - 4, 8, 8);
            } else if (h.type === 'boost') {
                // Scrolling directional pixel chevrons
                ctx.fillStyle = h.color || 'rgba(0, 245, 212, 0.25)';
                ctx.globalAlpha = 0.18 + wave * 0.12;
                ctx.fillRect(h.x, h.y, h.w, h.h);

                ctx.globalAlpha = 0.85;
                ctx.fillStyle = '#70e000';
                ctx.fillRect(h.x, h.y, h.w, 2);
                ctx.fillRect(h.x, h.y + h.h - 2, h.w, 2);
                ctx.fillRect(h.x, h.y, 2, h.h);
                ctx.fillRect(h.x + h.w - 2, h.y, 2, h.h);

                const spacing = 28;
                const scroll = Math.floor(t * 72) % spacing;
                const minX = h.x + 6;
                const maxX = h.x + h.w - 8;
                const minY = h.y + 6;
                const maxY = h.y + h.h - 8;

                ctx.fillStyle = '#00f5d4';
                if (h.w >= h.h) {
                    const midY = Math.round(h.y + h.h * 0.5);
                    const arm = Math.max(6, Math.min(18, Math.floor(h.h * 0.28)));
                    for (let baseX = h.x + scroll - spacing; baseX < maxX; baseX += spacing) {
                        for (let s = 0; s <= arm; s += 2) {
                            const px = Math.round(baseX + s);
                            if (px < minX || px > maxX) continue;
                            ctx.fillRect(px, midY - arm + s, 3, 2);
                            ctx.fillRect(px, midY + arm - s - 2, 3, 2);
                        }
                    }
                } else {
                    const midX = Math.round(h.x + h.w * 0.5);
                    const arm = Math.max(6, Math.min(18, Math.floor(h.w * 0.28)));
                    for (let baseY = h.y + h.h - scroll + spacing; baseY > minY; baseY -= spacing) {
                        for (let s = 0; s <= arm; s += 2) {
                            const py = Math.round(baseY - s);
                            if (py < minY || py > maxY) continue;
                            ctx.fillRect(midX - arm + s, py, 2, 3);
                            ctx.fillRect(midX + arm - s - 2, py, 2, 3);
                        }
                    }
                }
            }
        }
        ctx.globalAlpha = 1.0;
    }

    private drawMinimap(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        worldWidth: number,
        worldHeight: number,
        player: Player,
        enemies: Enemy[],
        camX: number,
        camY: number,
        frames: number,
        alpha: number
    ): void {
        if (width < 320 || height < 280) return;

        if (this.minimapDirty) {
            this.bakeStaticMinimap(this.map);
        }

        const displayCanvas = this.displayMinimapCanvas;
        const dctx = this.displayMinimapCtx;
        const staticCanvas = this.staticMinimapCanvas;
        if (!displayCanvas || !dctx || !staticCanvas) return;

        // Re-composite dynamic blips at ~15Hz (every 4 simulation frames)
        if (
            this.lastMinimapFrame < 0 ||
            frames - this.lastMinimapFrame >= 4 ||
            frames < this.lastMinimapFrame
        ) {
            this.lastMinimapFrame = frames;
            const scale = MINIMAP_SIZE / Math.max(1, worldWidth, worldHeight);

            dctx.imageSmoothingEnabled = false;
            dctx.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);
            dctx.drawImage(staticCanvas, 0, 0);

            // Enemies & Boss
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                const ex = Math.max(2, Math.min(MINIMAP_SIZE - 4, Math.round(e.x * scale)));
                const ey = Math.max(2, Math.min(MINIMAP_SIZE - 4, Math.round(e.y * scale)));

                if (e.type === 'boss') {
                    dctx.fillStyle = '#ff2a6d';
                    dctx.fillRect(ex - 3, ey - 3, 6, 6);
                    dctx.fillStyle = '#ffb703';
                    dctx.fillRect(ex - 1, ey - 1, 2, 2);
                } else if (e.isElite) {
                    dctx.fillStyle = '#ffb703';
                    dctx.fillRect(ex - 1, ey - 1, 3, 3);
                } else {
                    dctx.fillStyle = '#ff2a6d';
                    dctx.fillRect(ex, ey, 2, 2);
                }
            }

            // Player blip
            const pxPos = player.prevX + (player.x - player.prevX) * alpha;
            const pyPos = player.prevY + (player.y - player.prevY) * alpha;
            const mx = Math.max(2, Math.min(MINIMAP_SIZE - 6, Math.round(pxPos * scale) - 2));
            const my = Math.max(2, Math.min(MINIMAP_SIZE - 6, Math.round(pyPos * scale) - 2));
            dctx.fillStyle = '#05070e';
            dctx.fillRect(mx - 1, my - 1, 6, 6);
            dctx.fillStyle = '#00f5d4';
            dctx.fillRect(mx, my, 4, 4);

            // Camera viewport rectangle
            dctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            dctx.lineWidth = 1;
            dctx.strokeRect(
                Math.round(camX * scale) + 0.5,
                Math.round(camY * scale) + 0.5,
                Math.max(2, Math.round(width * scale)),
                Math.max(2, Math.round(height * scale))
            );
        }

        const drawX = width - MINIMAP_SIZE - 16;
        const drawY = width >= 640 ? 68 : 56;
        ctx.drawImage(displayCanvas, drawX, drawY);
    }

    dispose(): void {
        this.chunkCache.dispose();
        if (this.staticMinimapCanvas) {
            this.staticMinimapCanvas.width = 0;
            this.staticMinimapCanvas.height = 0;
            this.staticMinimapCanvas = null;
        }
        if (this.displayMinimapCanvas) {
            this.displayMinimapCanvas.width = 0;
            this.displayMinimapCanvas.height = 0;
            this.displayMinimapCanvas = null;
            this.displayMinimapCtx = null;
        }
    }
}
