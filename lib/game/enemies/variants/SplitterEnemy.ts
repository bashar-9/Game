import { Enemy } from '../Enemy';
import { DifficultyMode } from '../../types';

export class SplitterEnemy extends Enemy {
    constructor(
        spawnX: number = 0,
        spawnY: number = 0,
        playerLevel: number = 1,
        diffMode: DifficultyMode = 'easy',
        gameTime: number = 0,
        isElite: boolean = false
    ) {
        super('splitter', spawnX, spawnY, playerLevel, diffMode, gameTime, isElite);
    }
}
