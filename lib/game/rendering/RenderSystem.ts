import { HazardZone, MapConfig, Wall } from '../../maps';
import { drawJoystick } from '../../utils';
import { spriteManager } from '../AssetCache';
import { Bullet } from '../Bullet';
import { Camera } from '../Camera';
import { Enemy } from '../enemies/Enemy';
import { InputManager } from '../InputManager';
import { Particle } from '../Particle';
import { Pickup } from '../Pickup';
import { Player } from '../Player';
import {
    DamageNumber,
    EnemyBullet,
    LightningArc,
    OverchargeTerminal,
    SeekerMissile,
    ShockwaveEffect,
    StarPoint,
    SupplyCrate,
} from '../types';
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
    viewScale: number;
    alpha: number;
    camera: Camera;
    currentMap: MapConfig;
    player: Player;
    enemies: Enemy[];
    bullets: Bullet[];
    enemyBullets: EnemyBullet[];
    missiles: SeekerMissile[];
    pickups: Pickup[];
    particles: Particle[];
    damageNumbers: DamageNumber[];
    supplyCrates: SupplyCrate[];
    terminals: OverchargeTerminal[];
    shockwaves: ShockwaveEffect[];
    lightningArcs: LightningArc[];
    stars: StarPoint[];
    frames: number;
    simTime: number;
    timeFreezeTimer: number;
    isMobile: boolean;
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

        // Paired portal link lines (A = cyan, B = amber)
        let portalA1: HazardZone | null = null;
        let portalA2: HazardZone | null = null;
        let portalB1: HazardZone | null = null;
        let portalB2: HazardZone | null = null;

        // Hazards tint on minimap
        for (let i = 0; i < map.hazards.length; i++) {
            const hz = map.hazards[i];
            if (hz.type === 'teleport') {
                if (hz.pairId === 'A') {
                    mctx.fillStyle = 'rgba(0, 245, 212, 0.65)';
                    if (!portalA1) portalA1 = hz;
                    else if (!portalA2) portalA2 = hz;
                } else if (hz.pairId === 'B') {
                    mctx.fillStyle = 'rgba(255, 183, 3, 0.65)';
                    if (!portalB1) portalB1 = hz;
                    else if (!portalB2) portalB2 = hz;
                } else {
                    mctx.fillStyle = 'rgba(0, 245, 212, 0.35)';
                }
            } else if (hz.type === 'boost') {
                mctx.fillStyle = 'rgba(112, 224, 0, 0.32)';
            } else if (hz.type === 'damage') {
                mctx.fillStyle = 'rgba(255, 42, 109, 0.28)';
            } else {
                mctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
            }

            mctx.fillRect(
                Math.floor(hz.x * scale),
                Math.floor(hz.y * scale),
                Math.max(2, Math.ceil(hz.w * scale)),
                Math.max(2, Math.ceil(hz.h * scale))
            );
        }

        // Dotted link lines between paired portals
        if (portalA1 && portalA2) {
            this.drawMinimapPortalLink(mctx, portalA1, portalA2, scale, 'rgba(0, 245, 212, 0.45)');
        }
        if (portalB1 && portalB2) {
            this.drawMinimapPortalLink(mctx, portalB1, portalB2, scale, 'rgba(255, 183, 3, 0.45)');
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

    private drawMinimapPortalLink(
        mctx: CanvasRenderingContext2D,
        p1: HazardZone,
        p2: HazardZone,
        scale: number,
        color: string
    ): void {
        const x1 = (p1.x + p1.w * 0.5) * scale;
        const y1 = (p1.y + p1.h * 0.5) * scale;
        const x2 = (p2.x + p2.w * 0.5) * scale;
        const y2 = (p2.y + p2.h * 0.5) * scale;

        mctx.save();
        mctx.strokeStyle = color;
        mctx.lineWidth = 1;
        mctx.setLineDash([2, 3]);
        mctx.beginPath();
        mctx.moveTo(x1, y1);
        mctx.lineTo(x2, y2);
        mctx.stroke();
        mctx.restore();
    }

    draw(rc: RenderContext): void {
        const {
            ctx,
            dpr,
            width,
            height,
            viewScale,
            alpha,
            camera,
            currentMap,
            player,
            enemies,
            bullets,
            enemyBullets,
            missiles,
            pickups,
            particles,
            damageNumbers,
            supplyCrates,
            terminals,
            shockwaves,
            lightningArcs,
            stars,
            frames,
            simTime,
            timeFreezeTimer,
            inputManager,
            worldWidth,
            worldHeight,
        } = rc;

        if (currentMap !== this.map) {
            this.setMap(currentMap);
        }

        const safeDpr = dpr > 0 ? dpr : 1;
        const safeScale = viewScale > 0 ? viewScale : 1;
        const s = safeDpr * safeScale;
        const rawCamX = camera.getInterpolatedX(alpha) + (camera.shakeOffsetX || 0);
        const rawCamY = camera.getInterpolatedY(alpha) + (camera.shakeOffsetY || 0);
        const camX = Math.round(rawCamX * s) / s;
        const camY = Math.round(rawCamY * s) / s;
        const viewW = camera.viewWorldWidth > 0 ? camera.viewWorldWidth : width / safeScale;
        const viewH = camera.viewWorldHeight > 0 ? camera.viewWorldHeight : height / safeScale;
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

        // 2. World-space Transform (responsive zoom via viewScale)
        ctx.setTransform(s, 0, 0, s, -camX * s, -camY * s);
        ctx.imageSmoothingEnabled = false;

        // Pre-baked 512x512 Tilemap Chunks (only visible chunks blitted)
        this.chunkCache.drawVisibleChunks(ctx, camX, camY, viewW, viewH);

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
        this.drawTerminals(ctx, terminals, camera, frames, simTime);
        this.drawSupplyCrates(ctx, supplyCrates, camera, frames);

        // 4. Entities (interpolated with alpha & frustum-culled)
        PickupRenderer.drawAll(ctx, pickups, alpha, frames, camera);
        BulletRenderer.drawPlayerBullets(ctx, bullets, alpha, camera, s, camX, camY);
        BulletRenderer.drawEnemyBullets(ctx, enemyBullets, alpha, camera, s, camX, camY);
        BulletRenderer.drawMissiles(ctx, missiles, alpha, camera, s, camX, camY);
        EnemyRenderer.drawAll(ctx, enemies, alpha, frames, camera, s, camX, camY);
        this.drawLockOnReticle(ctx, player, frames);
        PlayerRenderer.draw(ctx, player, frames, alpha, s, camX, camY);
        this.drawShockwaves(ctx, shockwaves, camera);
        this.drawLightningArcs(ctx, lightningArcs);
        ParticleRenderer.drawAll(ctx, particles, alpha, camera);
        DamageNumberRenderer.drawAll(ctx, damageNumbers, alpha, camera);

        // 5. Screen-space Overlays & HUD (Time-Freeze, Low-HP Pulse, Edge Indicators, Minimap, Joystick)
        ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
        ctx.imageSmoothingEnabled = false;

        if (timeFreezeTimer > 0) {
            this.drawTimeFreezeOverlay(ctx, width, height, frames);
        }

        if (player.maxHp > 0 && player.hp > 0 && player.hp / player.maxHp < 0.25) {
            this.drawLowHpPulse(ctx, width, height, frames);
        }

        this.drawEdgeIndicators(
            ctx,
            width,
            height,
            camX,
            camY,
            safeScale,
            enemies,
            terminals,
            pickups,
            frames
        );

        this.drawMinimap(
            ctx,
            width,
            height,
            worldWidth,
            worldHeight,
            viewW,
            viewH,
            player,
            enemies,
            supplyCrates,
            terminals,
            camX,
            camY,
            frames,
            alpha
        );

        if (inputManager?.joystick) {
            drawJoystick(ctx, inputManager.joystick);
        }
    }

    private drawSupplyCrates(
        ctx: CanvasRenderingContext2D,
        crates: SupplyCrate[],
        camera: Camera,
        frames: number
    ): void {
        if (!crates || crates.length === 0) return;
        const blink = Math.floor(frames / 12) % 2 === 0;

        for (let i = 0; i < crates.length; i++) {
            const c = crates[i];
            if (!c.active || c.hp <= 0) continue;
            if (!camera.isCircleVisible(c.x, c.y, 24, 24)) continue;

            const sprite =
                c.hitFlashTimer > 0
                    ? spriteManager.getFlash('prop_supply_crate')
                    : spriteManager.get('prop_supply_crate');
            const w = sprite.width;
            const h = sprite.height;
            const dx = Math.round(c.x - w * 0.5);
            const dy = Math.round(c.y - h * 0.5);

            ctx.drawImage(sprite, dx, dy);

            // Subtle pulsing gold corner glints
            ctx.fillStyle = blink ? '#ffb703' : '#ffffff';
            ctx.fillRect(dx - 1, dy - 1, 3, 3);
            ctx.fillRect(dx + w - 2, dy - 1, 3, 3);
            ctx.fillRect(dx - 1, dy + h - 2, 3, 3);
            ctx.fillRect(dx + w - 2, dy + h - 2, 3, 3);

            // Crisp mini HP bar if damaged
            if (c.hp < c.maxHp) {
                const bw = 28;
                const bh = 4;
                const bx = Math.round(c.x - bw * 0.5);
                const by = dy - 7;
                const pct = Math.max(0, Math.min(1, c.hp / c.maxHp));
                const fillW = Math.max(1, Math.round(bw * pct));

                ctx.fillStyle = '#05070e';
                ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(bx, by, bw, bh);
                ctx.fillStyle = '#ffb703';
                ctx.fillRect(bx, by, fillW, bh);
            }
        }
    }

    private drawTerminals(
        ctx: CanvasRenderingContext2D,
        terminals: OverchargeTerminal[],
        camera: Camera,
        frames: number,
        simTime: number
    ): void {
        if (!terminals || terminals.length === 0) return;
        const sprite = spriteManager.get('prop_terminal');
        const tSec = simTime > 0 ? simTime : frames / 60;

        for (let i = 0; i < terminals.length; i++) {
            const term = terminals[i];
            const capR = term.radius || 128;
            if (!camera.isCircleVisible(term.x, term.y, capR + 16, 24)) continue;

            const tx = Math.round(term.x);
            const ty = Math.round(term.y);

            if (term.active) {
                const pulse = 0.5 + 0.5 * Math.sin(tSec * 4.2 + (term.pulsePhase || 0));

                // Capture radius fill + ring
                ctx.fillStyle = 'rgba(0, 245, 212, 0.06)';
                ctx.beginPath();
                ctx.arc(tx, ty, capR, 0, Math.PI * 2);
                ctx.fill();

                ctx.globalAlpha = 0.4 + pulse * 0.35;
                ctx.strokeStyle = '#00f5d4';
                ctx.lineWidth = 2;
                ctx.stroke();

                // Orbiting pixel nodes on capture perimeter
                ctx.fillStyle = '#00f5d4';
                ctx.globalAlpha = 0.85;
                const spin = tSec * 1.4;
                for (let k = 0; k < 8; k++) {
                    const a = spin + (k * Math.PI) / 4;
                    const nx = Math.round(tx + Math.cos(a) * capR) - 2;
                    const ny = Math.round(ty + Math.sin(a) * capR) - 2;
                    ctx.fillRect(nx, ny, 4, 4);
                }

                // Crisp pixel arc charge meter around terminal
                if (term.progress > 0) {
                    const prog = Math.max(0, Math.min(1, term.progress));
                    ctx.globalAlpha = 0.95;
                    ctx.strokeStyle = prog > 0.75 ? '#70e000' : '#00f5d4';
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(tx, ty, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * prog);
                    ctx.stroke();
                }

                ctx.globalAlpha = 1.0;
                ctx.drawImage(sprite, tx - (sprite.width >> 1), ty - (sprite.height >> 1));

                // Floating label
                const labelText =
                    term.progress > 0
                        ? `${term.label || 'NODE'} ${Math.floor(term.progress * 100)}%`
                        : term.label || 'HOLD TO OVERCHARGE';
                const ly = ty - 26;
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';
                ctx.fillStyle = '#05070e';
                ctx.fillText(labelText, tx + 1, ly + 1);
                ctx.fillStyle = term.progress > 0 ? '#70e000' : '#00f5d4';
                ctx.fillText(labelText, tx, ly);
            } else {
                ctx.globalAlpha = 0.42;
                ctx.drawImage(sprite, tx - (sprite.width >> 1), ty - (sprite.height >> 1));
                ctx.globalAlpha = 1.0;
            }
        }
    }

    private drawShockwaves(
        ctx: CanvasRenderingContext2D,
        shockwaves: ShockwaveEffect[],
        camera: Camera
    ): void {
        if (!shockwaves || shockwaves.length === 0) return;

        for (let i = 0; i < shockwaves.length; i++) {
            const sw = shockwaves[i];
            if (sw.life <= 0) continue;
            const ratio = sw.maxLife > 0 ? Math.max(0, Math.min(1, sw.life / sw.maxLife)) : 0;
            const r = sw.radius > 0 ? sw.radius : sw.maxRadius * (1 - ratio);
            if (r <= 1) continue;
            if (!camera.isCircleVisible(sw.x, sw.y, r, 16)) continue;

            const sx = Math.round(sw.x);
            const sy = Math.round(sw.y);

            ctx.globalAlpha = ratio * 0.85;
            ctx.strokeStyle = sw.color || '#00e5ff';
            ctx.lineWidth = sw.lineWidth || 3;
            ctx.beginPath();
            ctx.arc(sx, sy, Math.round(r), 0, Math.PI * 2);
            ctx.stroke();

            if (r > 12) {
                ctx.globalAlpha = ratio * 0.45;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(sx, sy, Math.round(r * 0.84), 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1.0;
    }

    private drawLightningArcs(ctx: CanvasRenderingContext2D, arcs: LightningArc[]): void {
        if (!arcs || arcs.length === 0) return;

        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';

        for (let i = 0; i < arcs.length; i++) {
            const arc = arcs[i];
            if (arc.life <= 0 || !arc.points || arc.points.length < 2) continue;

            const ratio = arc.maxLife > 0 ? Math.max(0, Math.min(1, arc.life / arc.maxLife)) : 1;

            // Pass 1: outer neon cyan 4px
            ctx.globalAlpha = ratio * 0.88;
            ctx.strokeStyle = arc.color || '#00f5d4';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(Math.round(arc.points[0].x), Math.round(arc.points[0].y));
            for (let p = 1; p < arc.points.length; p++) {
                ctx.lineTo(Math.round(arc.points[p].x), Math.round(arc.points[p].y));
            }
            ctx.stroke();

            // Pass 2: inner bright white 2px core
            ctx.globalAlpha = ratio;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.globalAlpha = 1.0;
    }

    private drawLockOnReticle(
        ctx: CanvasRenderingContext2D,
        player: Player,
        frames: number
    ): void {
        if (
            !player.hasLockedTarget ||
            player.lockedTargetX === undefined ||
            player.lockedTargetY === undefined
        ) {
            return;
        }

        const tx = Math.round(player.lockedTargetX);
        const ty = Math.round(player.lockedTargetY);
        const r = 18 + Math.round(Math.sin(frames * 0.2) * 2);
        const arm = 6;
        const blink = Math.floor(frames / 8) % 2 === 0;

        ctx.fillStyle = blink ? '#00f5d4' : '#ffb703';
        // Top-left
        ctx.fillRect(tx - r, ty - r, arm, 2);
        ctx.fillRect(tx - r, ty - r, 2, arm);
        // Top-right
        ctx.fillRect(tx + r - arm, ty - r, arm, 2);
        ctx.fillRect(tx + r - 2, ty - r, 2, arm);
        // Bottom-left
        ctx.fillRect(tx - r, ty + r - 2, arm, 2);
        ctx.fillRect(tx - r, ty + r - arm, 2, arm);
        // Bottom-right
        ctx.fillRect(tx + r - arm, ty + r - 2, arm, 2);
        ctx.fillRect(tx + r - 2, ty + r - arm, 2, arm);
    }

    private drawTimeFreezeOverlay(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        frames: number
    ): void {
        // Subtle icy tint
        ctx.fillStyle = 'rgba(0, 229, 255, 0.07)';
        ctx.fillRect(0, 0, width, height);

        // Lightweight frosty cyan border shimmer
        const pulse = 0.45 + 0.35 * Math.sin(frames * 0.14);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(0, 0, width, 4);
        ctx.fillRect(0, height - 4, width, 4);
        ctx.fillRect(0, 0, 4, height);
        ctx.fillRect(width - 4, 0, 4, height);

        ctx.fillStyle = '#a5f3fc';
        ctx.fillRect(4, 4, 16, 2);
        ctx.fillRect(4, 4, 2, 16);
        ctx.fillRect(width - 20, 4, 16, 2);
        ctx.fillRect(width - 6, 4, 2, 16);
        ctx.fillRect(4, height - 6, 16, 2);
        ctx.fillRect(4, height - 20, 2, 16);
        ctx.fillRect(width - 20, height - 6, 16, 2);
        ctx.fillRect(width - 6, height - 20, 2, 16);
        ctx.globalAlpha = 1.0;
    }

    private drawLowHpPulse(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        frames: number
    ): void {
        const wave = 0.5 + 0.5 * Math.sin(frames * 0.22);
        ctx.globalAlpha = 0.22 + wave * 0.38;
        ctx.fillStyle = '#ff2a6d';
        ctx.fillRect(0, 0, width, 6);
        ctx.fillRect(0, height - 6, width, 6);
        ctx.fillRect(0, 0, 6, height);
        ctx.fillRect(width - 6, 0, 6, height);
        ctx.globalAlpha = 1.0;
    }

    private drawEdgeIndicators(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        camX: number,
        camY: number,
        scale: number,
        enemies: Enemy[],
        terminals: OverchargeTerminal[],
        pickups: Pickup[],
        frames: number
    ): void {
        const margin = width < 520 ? 18 : 24;
        const halfW = width * 0.5;
        const halfH = height * 0.5;
        const boundW = Math.max(20, halfW - margin);
        const boundH = Math.max(20, halfH - margin);
        const blink = Math.floor(frames / 10) % 2 === 0;

        // 1. Off-screen Boss & Elites
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (e.type !== 'boss' && !e.isElite) continue;
            const sx = (e.x - camX) * scale;
            const sy = (e.y - camY) * scale;
            if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) continue;

            this.drawSingleEdgeArrow(
                ctx,
                sx,
                sy,
                halfW,
                halfH,
                boundW,
                boundH,
                e.type === 'boss' ? '#ff2a6d' : '#ffb703',
                e.type === 'boss' ? 'BOSS' : undefined,
                e.type === 'boss' ? 8 : 6
            );
        }

        // 2. Off-screen Active Overcharge Terminals
        if (terminals) {
            for (let i = 0; i < terminals.length; i++) {
                const t = terminals[i];
                if (!t.active) continue;
                const sx = (t.x - camX) * scale;
                const sy = (t.y - camY) * scale;
                if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) continue;

                this.drawSingleEdgeArrow(
                    ctx,
                    sx,
                    sy,
                    halfW,
                    halfH,
                    boundW,
                    boundH,
                    '#00f5d4',
                    'NODE',
                    7
                );
            }
        }

        // 3. Off-screen Dropped Powerups
        for (let i = 0; i < pickups.length; i++) {
            const p = pickups[i];
            if (p.type !== 'powerup') continue;
            const sx = (p.x - camX) * scale;
            const sy = (p.y - camY) * scale;
            if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) continue;

            this.drawSingleEdgeArrow(
                ctx,
                sx,
                sy,
                halfW,
                halfH,
                boundW,
                boundH,
                blink ? '#ffb703' : '#00f5d4',
                undefined,
                6
            );
        }
    }

    private drawSingleEdgeArrow(
        ctx: CanvasRenderingContext2D,
        sx: number,
        sy: number,
        halfW: number,
        halfH: number,
        boundW: number,
        boundH: number,
        color: string,
        label: string | undefined,
        size: number
    ): void {
        const dx = sx - halfW;
        const dy = sy - halfH;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        if (absDx < 0.001 && absDy < 0.001) return;

        const tX = absDx > 0.001 ? boundW / absDx : 1e9;
        const tY = absDy > 0.001 ? boundH / absDy : 1e9;
        const t = tX < tY ? tX : tY;

        const ix = Math.round(halfW + dx * t);
        const iy = Math.round(halfH + dy * t);
        const angle = Math.atan2(dy, dx);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const tipX = ix + cos * size;
        const tipY = iy + sin * size;
        const leftX = ix - cos * size - sin * (size * 0.75);
        const leftY = iy - sin * size + cos * (size * 0.75);
        const rightX = ix - cos * size + sin * (size * 0.75);
        const rightY = iy - sin * size - cos * (size * 0.75);

        ctx.fillStyle = '#05070e';
        ctx.beginPath();
        ctx.moveTo(tipX + cos * 2, tipY + sin * 2);
        ctx.lineTo(leftX - cos * 2, leftY - sin * 2);
        ctx.lineTo(rightX - cos * 2, rightY - sin * 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(leftX, leftY);
        ctx.lineTo(rightX, rightY);
        ctx.closePath();
        ctx.fill();

        if (label) {
            const lx = Math.round(ix - cos * (size + 12));
            const ly = Math.round(iy - sin * (size + 12));
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#05070e';
            ctx.fillText(label, lx + 1, ly + 1);
            ctx.fillStyle = color;
            ctx.fillText(label, lx, ly);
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
                ctx.fillStyle = h.color || 'rgba(255, 42, 109, 0.25)';
                ctx.globalAlpha = 0.22 + wave * 0.25;
                ctx.fillRect(h.x, h.y, h.w, h.h);

                ctx.globalAlpha = 0.85;
                ctx.fillStyle = Math.floor(frames / 15) % 2 === 0 ? '#ff2a6d' : '#ffb703';
                ctx.fillRect(h.x, h.y, h.w, 2);
                ctx.fillRect(h.x, h.y + h.h - 2, h.w, 2);
                ctx.fillRect(h.x, h.y, 2, h.h);
                ctx.fillRect(h.x + h.w - 2, h.y, 2, h.h);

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
                const isPairA = h.pairId === 'A';
                const isPairB = h.pairId === 'B';
                const primaryCol = isPairB ? '#ffb703' : '#00f5d4';
                const secondaryCol = isPairB ? '#fb923c' : '#00e5ff';
                const fillCol = isPairB
                    ? 'rgba(255, 183, 3, 0.25)'
                    : isPairA
                      ? 'rgba(0, 245, 212, 0.25)'
                      : h.color || 'rgba(0, 245, 212, 0.25)';

                ctx.fillStyle = fillCol;
                ctx.globalAlpha = 0.22 + wave * 0.18;
                ctx.fillRect(h.x, h.y, h.w, h.h);

                const cx = Math.round(h.x + h.w * 0.5);
                const cy = Math.round(h.y + h.h * 0.5);
                const outerR = Math.min(h.w, h.h) * 0.38;
                const innerR = outerR * 0.52;

                ctx.globalAlpha = 0.92;
                ctx.fillStyle = primaryCol;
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
                    ctx.fillStyle = k % 2 === 0 ? primaryCol : secondaryCol;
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

                ctx.fillStyle = primaryCol;
                ctx.fillRect(cx - 5, cy - 5, 10, 10);

                if (h.pairId) {
                    ctx.font = 'bold 10px monospace';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = '#05070e';
                    ctx.fillText(h.pairId, cx, cy);
                }
            } else if (h.type === 'boost') {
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
        viewW: number,
        viewH: number,
        player: Player,
        enemies: Enemy[],
        supplyCrates: SupplyCrate[],
        terminals: OverchargeTerminal[],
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

            // Active Supply Crates (gold dots)
            if (supplyCrates) {
                dctx.fillStyle = '#ffb703';
                for (let i = 0; i < supplyCrates.length; i++) {
                    const c = supplyCrates[i];
                    if (!c.active || c.hp <= 0) continue;
                    const cx = Math.max(2, Math.min(MINIMAP_SIZE - 4, Math.round(c.x * scale)));
                    const cy = Math.max(2, Math.min(MINIMAP_SIZE - 4, Math.round(c.y * scale)));
                    dctx.fillRect(cx - 1, cy - 1, 2, 2);
                }
            }

            // Active Overcharge Terminals (pulsing cyan square)
            if (terminals) {
                const termBlink = Math.floor(frames / 12) % 2 === 0;
                dctx.fillStyle = termBlink ? '#00f5d4' : '#ffffff';
                for (let i = 0; i < terminals.length; i++) {
                    const t = terminals[i];
                    if (!t.active) continue;
                    const tx = Math.max(2, Math.min(MINIMAP_SIZE - 6, Math.round(t.x * scale) - 2));
                    const ty = Math.max(2, Math.min(MINIMAP_SIZE - 6, Math.round(t.y * scale) - 2));
                    dctx.fillRect(tx, ty, 4, 4);
                }
            }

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
                Math.max(2, Math.round(viewW * scale)),
                Math.max(2, Math.round(viewH * scale))
            );
        }

        let drawSize = MINIMAP_SIZE;
        let drawX = width - MINIMAP_SIZE - 16;
        let drawY = width >= 640 ? 68 : 56;

        if (height < 460) {
            drawSize = 84;
            drawX = width - 84 - 12;
            drawY = 52;
        } else if (width < 520) {
            drawSize = 88;
            drawX = width - 88 - 8;
            drawY = 62;
        }

        ctx.drawImage(displayCanvas, drawX, drawY, drawSize, drawSize);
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
