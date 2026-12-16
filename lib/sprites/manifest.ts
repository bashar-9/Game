export const SPRITE_PATHS = {
    player: '/sprites/player.png',
    player_thrust: '/sprites/player_thrust.png',
    enemy_basic: '/sprites/enemy_basic.png',
    enemy_swarm: '/sprites/enemy_swarm.png',
    enemy_tank: '/sprites/enemy_tank.png',
    enemy_dasher: '/sprites/enemy_dasher.png',
    enemy_shooter: '/sprites/enemy_shooter.png',
    enemy_splitter: '/sprites/enemy_splitter.png',
    enemy_boss: '/sprites/enemy_boss.png',
    tile_floor_sandbox: '/sprites/tile_floor_sandbox.png',
    tile_floor_production: '/sprites/tile_floor_production.png',
    tile_floor_void: '/sprites/tile_floor_void.png',
    tile_wall_crate: '/sprites/tile_wall_crate.png',
    tile_wall_server: '/sprites/tile_wall_server.png',
    tile_wall_wall: '/sprites/tile_wall_wall.png',
    tile_wall_monolith: '/sprites/tile_wall_monolith.png',
    tile_wall_glass: '/sprites/tile_wall_glass.png',
    bullet_player: '/sprites/bullet_player.png',
    bullet_crit: '/sprites/bullet_crit.png',
    bullet_enemy: '/sprites/bullet_enemy.png',
    bullet_missile: '/sprites/bullet_missile.png',
    ion_orb: '/sprites/ion_orb.png',
    pickup_xp_1: '/sprites/pickup_xp_1.png',
    pickup_xp_2: '/sprites/pickup_xp_2.png',
    pickup_xp_3: '/sprites/pickup_xp_3.png',
    pickup_double_stats: '/sprites/pickup_double_stats.png',
    pickup_invulnerability: '/sprites/pickup_invulnerability.png',
    pickup_magnet: '/sprites/pickup_magnet.png',
    pickup_emp_nuke: '/sprites/pickup_emp_nuke.png',
    pickup_medkit: '/sprites/pickup_medkit.png',
    pickup_time_freeze: '/sprites/pickup_time_freeze.png',
    prop_supply_crate: '/sprites/prop_supply_crate.png',
    prop_terminal: '/sprites/prop_terminal.png',
    hero_banner: '/sprites/hero_banner.png',
} as const;

export type SpriteKey = keyof typeof SPRITE_PATHS;

export const ATLAS_PATH = '/sprites/atlas.png';

export interface AtlasRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export const ATLAS_RECTS: Record<Exclude<SpriteKey, 'hero_banner'>, AtlasRect> = {
    player: { x: 36, y: 68, w: 32, h: 32 },
    player_thrust: { x: 70, y: 68, w: 32, h: 32 },
    enemy_basic: { x: 156, y: 2, w: 32, h: 32 },
    enemy_swarm: { x: 206, y: 102, w: 24, h: 24 },
    enemy_tank: { x: 68, y: 2, w: 48, h: 48 },
    enemy_dasher: { x: 190, y: 2, w: 32, h: 32 },
    enemy_shooter: { x: 2, y: 68, w: 32, h: 32 },
    enemy_splitter: { x: 118, y: 2, w: 36, h: 36 },
    enemy_boss: { x: 2, y: 2, w: 64, h: 64 },
    tile_floor_sandbox: { x: 206, y: 68, w: 32, h: 32 },
    tile_floor_production: { x: 172, y: 68, w: 32, h: 32 },
    tile_floor_void: { x: 2, y: 102, w: 32, h: 32 },
    tile_wall_crate: { x: 36, y: 102, w: 32, h: 32 },
    tile_wall_server: { x: 138, y: 102, w: 32, h: 32 },
    tile_wall_wall: { x: 172, y: 102, w: 32, h: 32 },
    tile_wall_monolith: { x: 104, y: 102, w: 32, h: 32 },
    tile_wall_glass: { x: 70, y: 102, w: 32, h: 32 },
    bullet_player: { x: 20, y: 162, w: 16, h: 16 },
    bullet_crit: { x: 206, y: 136, w: 16, h: 16 },
    bullet_enemy: { x: 224, y: 136, w: 16, h: 16 },
    bullet_missile: { x: 2, y: 162, w: 16, h: 16 },
    ion_orb: { x: 2, y: 136, w: 24, h: 24 },
    pickup_xp_1: { x: 38, y: 162, w: 16, h: 16 },
    pickup_xp_2: { x: 56, y: 162, w: 16, h: 16 },
    pickup_xp_3: { x: 184, y: 136, w: 20, h: 20 },
    pickup_double_stats: { x: 28, y: 136, w: 24, h: 24 },
    pickup_invulnerability: { x: 80, y: 136, w: 24, h: 24 },
    pickup_magnet: { x: 106, y: 136, w: 24, h: 24 },
    pickup_emp_nuke: { x: 54, y: 136, w: 24, h: 24 },
    pickup_medkit: { x: 132, y: 136, w: 24, h: 24 },
    pickup_time_freeze: { x: 158, y: 136, w: 24, h: 24 },
    prop_supply_crate: { x: 104, y: 68, w: 32, h: 32 },
    prop_terminal: { x: 138, y: 68, w: 32, h: 32 },
};
