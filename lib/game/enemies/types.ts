export type EnemyType =
    | 'basic'
    | 'swarm'
    | 'tank'
    | 'dasher'
    | 'shooter'
    | 'splitter'
    | 'boss';

export type EnemyAIState = 'chase' | 'windup' | 'dash' | 'aim' | 'cooldown';

export interface IEnemy {
    uid: number;
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    rotation: number;
    prevRotation: number;
    radius: number;
    hp: number;
    maxHp: number;
    takeHit: (amount: number, isCrit?: boolean) => void;
    pushX: number;
    pushY: number;
    mass: number;
    type: EnemyType;
    isElite: boolean;
    hitFlashTimer: number;
    aiState: EnemyAIState;
    telegraphProgress: number;
}
