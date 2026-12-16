import { Enemy } from '../Enemy';
import { DifficultyMode } from '../../types';

export class BasicEnemy extends Enemy {
    constructor(
        spawnX: number = 0,
        spawnY: number = 0,
        playerLevel: number = 1,
        diffMode: DifficultyMode = 'easy',
        gameTime: number = 0,
        isElite: boolean = false
    ) {
        super('basic', spawnX, spawnY, playerLevel, diffMode, gameTime, isElite);
    }
}
