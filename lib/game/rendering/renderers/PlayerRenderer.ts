import { BASE_STATS, CONFIG, POWERUP_DURATIONS } from '../../../config';
import { SpriteKey } from '../../../sprites/manifest';
import { spriteManager } from '../../AssetCache';
import { Player } from '../../Player';

type TimedPowerupKey = keyof Player['powerups'];
const POWERUP_KEYS: readonly TimedPowerupKey[] = ['double_stats', 'invulnerability', 'magnet', 'time_freeze'];
const POWERUP_COLORS: Record<string, string> = {
    double_stats: '#ff2a6d',
    invulnerability: '#ffb703',
    magnet: '#00f5d4',
    time_freeze: '#00e5ff',
};

function lerpAngle(prev: number, curr: number, alpha: number): number {
    let diff = curr - prev;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return prev + diff * alpha;
}

export class PlayerRenderer {
    static draw(
        ctx: CanvasRenderingContext2D,
        player: Player,
        frames: number,
        alpha: number = 1,
        dpr?: number,
        camX?: number,
        camY?: number
    ): void {
        const px = player.prevX + (player.x - player.prevX) * alpha;
        const py = player.prevY + (player.y - player.prevY) * alpha;
        const prot = lerpAngle(player.prevRotation, player.rotation, alpha);
        const shipSize = player.radius < 10 ? 24 : 32;
        const halfShip = shipSize * 0.5;
        const hasTransformArgs = dpr !== undefined && camX !== undefined && camY !== undefined;

        // 1. Repulsion Field (crisp pixel ring, zero shadowBlur)
        if (player.repulsionLevel > 0) {
            const stats = BASE_STATS.player;
            const levelCapArea = Math.min(player.repulsionLevel, 8);
            const radiusGrowth = levelCapArea * 20;
            const sizeBonus = (player.bulletSize || 0) * 4;
            const baseRange = CONFIG.IS_MOBILE
                ? stats.repulsionBaseRangeMobile
                : stats.repulsionBaseRange;
            const range = baseRange + radiusGrowth + sizeBonus;

            const pulse = 0.08 + Math.sin(frames * 0.1) * 0.03;
            ctx.fillStyle = '#00f5d4';
            ctx.globalAlpha = pulse;
            ctx.beginPath();
            ctx.arc(px, py, range, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 0.35;
            ctx.strokeStyle = '#00f5d4';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Rotating pixel ring pips
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = '#00f5d4';
            const pipCount = 24;
            const rotOffset = frames * 0.025;
            for (let i = 0; i < pipCount; i++) {
                const a = rotOffset + (i * Math.PI * 2) / pipCount;
                const rx = Math.round(px + Math.cos(a) * range) - 1;
                const ry = Math.round(py + Math.sin(a) * range) - 1;
                ctx.fillRect(rx, ry, 3, 3);
            }
            ctx.globalAlpha = 1.0;
        }

        // 2. Invulnerability Shield (crisp pixel ring + orbiting nodes, zero shadowBlur)
        if (player.powerups.invulnerability > 0) {
            const shieldRadius = player.radius * 4.5;
            const pulse = 1 + Math.sin(frames * 0.15) * 0.08;
            const effectiveRadius = shieldRadius * pulse;

            ctx.fillStyle = '#ffb703';
            ctx.globalAlpha = 0.09 + Math.sin(frames * 0.12) * 0.03;
            ctx.beginPath();
            ctx.arc(px, py, effectiveRadius, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 0.78;
            ctx.strokeStyle = '#ffee00';
            ctx.lineWidth = 2;
            ctx.stroke();

            const nodeCount = 12;
            const spin = frames * 0.08;
            for (let i = 0; i < nodeCount; i++) {
                const a = spin + (i * Math.PI * 2) / nodeCount;
                const nx = Math.round(px + Math.cos(a) * effectiveRadius) - 2;
                const ny = Math.round(py + Math.sin(a) * effectiveRadius) - 2;
                ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ffb703';
                ctx.fillRect(nx, ny, 4, 4);
            }
            ctx.globalAlpha = 1.0;
        }

        // 3. Speed Boost Aura
        if (player.speedBoostTimer > 0) {
            const boostRadius = player.radius + 10 + (frames % 6);
            ctx.fillStyle = '#70e000';
            ctx.globalAlpha = 0.7;
            for (let i = 0; i < 6; i++) {
                const a = frames * 0.16 + (i * Math.PI) / 3;
                const bx = Math.round(px + Math.cos(a) * boostRadius) - 1;
                const by = Math.round(py + Math.sin(a) * boostRadius) - 1;
                ctx.fillRect(bx, by, 3, 3);
            }
            ctx.globalAlpha = 1.0;
        }

        // 4. Phase Dash Afterimages
        const trail = player.dashTrail;
        if (trail && trail.length > 0) {
            const ghostSprite = spriteManager.get('player');
            for (let i = 0; i < trail.length; i++) {
                const ghost = trail[i];
                if (ghost.alpha <= 0.02) continue;
                ctx.globalAlpha = ghost.alpha * 0.55;
                if (hasTransformArgs) {
                    const cos = Math.cos(ghost.rotation);
                    const sin = Math.sin(ghost.rotation);
                    ctx.setTransform(
                        dpr * cos,
                        dpr * sin,
                        -dpr * sin,
                        dpr * cos,
                        dpr * (ghost.x - camX),
                        dpr * (ghost.y - camY)
                    );
                    ctx.drawImage(ghostSprite, -halfShip, -halfShip, shipSize, shipSize);
                } else {
                    ctx.save();
                    ctx.translate(ghost.x, ghost.y);
                    ctx.rotate(ghost.rotation);
                    ctx.drawImage(ghostSprite, -halfShip, -halfShip, shipSize, shipSize);
                    ctx.restore();
                }
            }
            if (hasTransformArgs) {
                ctx.setTransform(dpr, 0, 0, dpr, -camX * dpr, -camY * dpr);
            }
            ctx.globalAlpha = 1.0;
        }

        // 5. Ion Orbs
        if (player.ionOrbsLevel && player.ionOrbsLevel > 0) {
            const count = 1 + player.ionOrbsLevel + (player.projectileCount - 1);
            const orbRadius = 12 + player.bulletSize * 1.5;
            const orbitRadius = player.radius + 100 + orbRadius * 3;
            const orbSprite = spriteManager.get('ion_orb');
            const orbDrawSize = Math.max(20, Math.round(orbRadius * 1.6));
            const halfOrb = orbDrawSize * 0.5;
            const angleBase = player.weaponManager ? player.weaponManager.ionOrbs.angle : 0;

            for (let i = 0; i < count; i++) {
                const angle = angleBase + (i * Math.PI * 2) / count;
                const ox = px + Math.cos(angle) * orbitRadius;
                const oy = py + Math.sin(angle) * orbitRadius;
                const orbRot = angle + Math.PI / 2;

                if (hasTransformArgs) {
                    const cos = Math.cos(orbRot);
                    const sin = Math.sin(orbRot);
                    ctx.setTransform(
                        dpr * cos,
                        dpr * sin,
                        -dpr * sin,
                        dpr * cos,
                        dpr * (ox - camX),
                        dpr * (oy - camY)
                    );
                    ctx.drawImage(orbSprite, -halfOrb, -halfOrb, orbDrawSize, orbDrawSize);
                } else {
                    ctx.save();
                    ctx.translate(ox, oy);
                    ctx.rotate(orbRot);
                    ctx.drawImage(orbSprite, -halfOrb, -halfOrb, orbDrawSize, orbDrawSize);
                    ctx.restore();
                }
            }

            if (hasTransformArgs) {
                ctx.setTransform(dpr, 0, 0, dpr, -camX * dpr, -camY * dpr);
            }
        }

        // 6. Player Ship Sprite (player vs player_thrust)
        const moveDistSq =
            (player.x - player.prevX) * (player.x - player.prevX) +
            (player.y - player.prevY) * (player.y - player.prevY);
        const isMoving = moveDistSq > 0.04;
        const thrustActive =
            player.dashActiveTimer > 0 ||
            player.speedBoostTimer > 0 ||
            (isMoving && Math.floor(frames / 3) % 2 === 0);
        const spriteKey: SpriteKey = thrustActive ? 'player_thrust' : 'player';
        const shipSprite = spriteManager.get(spriteKey);

        if (player.invincibilityTimer > 0 && Math.floor(frames / 4) % 2 === 0) {
            ctx.globalAlpha = 0.45;
        }

        if (hasTransformArgs) {
            const cos = Math.cos(prot);
            const sin = Math.sin(prot);
            ctx.setTransform(
                dpr * cos,
                dpr * sin,
                -dpr * sin,
                dpr * cos,
                dpr * (px - camX),
                dpr * (py - camY)
            );
            ctx.drawImage(shipSprite, -halfShip, -halfShip, shipSize, shipSize);
            ctx.setTransform(dpr, 0, 0, dpr, -camX * dpr, -camY * dpr);
        } else {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(prot);
            ctx.drawImage(shipSprite, -halfShip, -halfShip, shipSize, shipSize);
            ctx.restore();
        }
        ctx.globalAlpha = 1.0;

        // 7. Crisp Pixel Powerup Timer Bars above Player
        let barYOffset = 0;
        const barWidth = 40;
        const barHeight = 4;
        const barX = Math.round(px - barWidth * 0.5);

        for (let i = 0; i < POWERUP_KEYS.length; i++) {
            const key = POWERUP_KEYS[i];
            const timeLeft = player.powerups[key];
            if (!timeLeft || timeLeft <= 0) continue;

            const maxTime = player.activeMaxDurations[key] || POWERUP_DURATIONS[key] || 1;
            const pct = Math.max(0, Math.min(1, timeLeft / maxTime));
            const barY = Math.round(py - player.radius - 18 - barYOffset);
            const fillWidth = Math.max(1, Math.round(barWidth * pct));

            ctx.fillStyle = '#05070e';
            ctx.fillRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2);

            ctx.fillStyle = '#141a26';
            ctx.fillRect(barX, barY, barWidth, barHeight);

            ctx.fillStyle = POWERUP_COLORS[key];
            ctx.fillRect(barX, barY, fillWidth, barHeight);

            barYOffset += 6;
        }
    }
}
