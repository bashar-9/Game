import { Upgrade } from '../types';
import { IPlayer } from '../../types';

export const ArcCoil: Upgrade = {
    id: 'arc_coil',
    count: 0,
    name: 'ARC COIL',
    desc: 'Chain lightning that arcs across enemies. Scales with DMG, HASTE, COUNT, CRIT.',
    stat: '+1 Chain / +14% Arc DMG',
    icon: 'arc_coil',
    maxLevel: 10,
    type: 'weapon',
    scalesWith: ['damage', 'haste', 'multishot', 'critChance'],
    apply: (p: IPlayer) => {
        if (!p.arcCoilLevel) p.arcCoilLevel = 0;
        p.arcCoilLevel++;
    },
    evoName: 'TESLA OVERLOAD',
    evoDesc: 'EVOLUTION: High-Voltage Overload (+3 Chains & Surge DMG).',
    evoApply: (p: IPlayer) => {
        if (!p.arcCoilLevel) p.arcCoilLevel = 0;
        p.arcCoilLevel += 3;
    },
    getCurrentStat: (c) => `Level ${c}`,
    isMaxed: () => ArcCoil.count >= ArcCoil.maxLevel
};
