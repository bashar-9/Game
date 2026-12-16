import { Upgrade } from '../types';
import { IPlayer } from '../../types';

export const NovaMissiles: Upgrade = {
    id: 'nova_missiles',
    count: 0,
    name: 'SEEKER SWARM',
    desc: 'Homing micro-missiles with AoE blast. Scales with DMG, HASTE, COUNT, SIZE.',
    stat: '+Volley / +Blast DMG',
    icon: 'nova_missiles',
    maxLevel: 10,
    type: 'weapon',
    scalesWith: ['damage', 'haste', 'multishot', 'size'],
    apply: (p: IPlayer) => {
        if (!p.novaMissilesLevel) p.novaMissilesLevel = 0;
        p.novaMissilesLevel++;
    },
    evoName: 'CLUSTER BARRAGE',
    evoDesc: 'EVOLUTION: Massive Homing Volley & Expanded Blast Radius.',
    evoApply: (p: IPlayer) => {
        if (!p.novaMissilesLevel) p.novaMissilesLevel = 0;
        p.novaMissilesLevel += 3;
    },
    getCurrentStat: (c) => `Level ${c}`,
    isMaxed: () => NovaMissiles.count >= NovaMissiles.maxLevel
};
