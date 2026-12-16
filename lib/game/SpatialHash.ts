export class SpatialHash<T extends { x: number; y: number; radius: number }> {
    readonly cellSize: number;
    cols: number = 1;
    rows: number = 1;
    head: Int32Array;
    next: Int32Array;
    items: T[] = [];
    count: number = 0;
    private capacity: number;
    private maxItemRadius: number = 0;

    constructor(
        cellSize: number = 96,
        worldWidth: number = 4096,
        worldHeight: number = 4096,
        initialCapacity: number = 1024
    ) {
        this.cellSize = cellSize;
        this.capacity = Math.max(64, initialCapacity);
        this.next = new Int32Array(this.capacity);
        this.head = new Int32Array(1);
        this.resetBounds(worldWidth, worldHeight);
    }

    resetBounds(worldWidth: number, worldHeight: number): void {
        this.cols = Math.max(1, Math.ceil(worldWidth / this.cellSize));
        this.rows = Math.max(1, Math.ceil(worldHeight / this.cellSize));
        const totalCells = this.cols * this.rows;
        if (this.head.length < totalCells) {
            this.head = new Int32Array(totalCells);
        }
        this.head.fill(-1);
        this.count = 0;
        this.maxItemRadius = 0;
    }

    clear(): void {
        this.head.fill(-1);
        this.count = 0;
        this.maxItemRadius = 0;
    }

    add(item: T): void {
        let cx = Math.floor(item.x / this.cellSize);
        let cy = Math.floor(item.y / this.cellSize);
        if (cx < 0) cx = 0;
        else if (cx >= this.cols) cx = this.cols - 1;
        if (cy < 0) cy = 0;
        else if (cy >= this.rows) cy = this.rows - 1;

        const idx = this.count;
        if (idx >= this.capacity) {
            const newCapacity = this.capacity * 2;
            const grown = new Int32Array(newCapacity);
            grown.set(this.next);
            this.next = grown;
            this.capacity = newCapacity;
        }

        if (item.radius > this.maxItemRadius) {
            this.maxItemRadius = item.radius;
        }

        const cellIdx = cy * this.cols + cx;
        this.items[idx] = item;
        this.next[idx] = this.head[cellIdx];
        this.head[cellIdx] = idx;
        this.count = idx + 1;
    }

    queryInto(x: number, y: number, radius: number, out: T[], maxEntityPad: number = 48): number {
        out.length = 0;
        if (this.count === 0) return 0;

        const pad = Math.max(maxEntityPad, this.maxItemRadius);
        const searchRadius = radius + pad;
        let startX = Math.floor((x - searchRadius) / this.cellSize);
        let endX = Math.floor((x + searchRadius) / this.cellSize);
        let startY = Math.floor((y - searchRadius) / this.cellSize);
        let endY = Math.floor((y + searchRadius) / this.cellSize);

        if (startX < 0) startX = 0;
        if (endX >= this.cols) endX = this.cols - 1;
        if (startY < 0) startY = 0;
        if (endY >= this.rows) endY = this.rows - 1;

        if (startX > endX || startY > endY) return 0;

        for (let cy = startY; cy <= endY; cy++) {
            const rowOffset = cy * this.cols;
            for (let cx = startX; cx <= endX; cx++) {
                let idx = this.head[rowOffset + cx];
                while (idx !== -1) {
                    const item = this.items[idx];
                    const dx = item.x - x;
                    const dy = item.y - y;
                    const maxDist = radius + item.radius;
                    if (dx * dx + dy * dy <= maxDist * maxDist) {
                        out.push(item);
                    }
                    idx = this.next[idx];
                }
            }
        }

        return out.length;
    }

    findNearest(x: number, y: number, maxRadius: number, predicate?: (item: T) => boolean): T | null {
        if (this.count === 0) return null;

        const centerCx = Math.floor(x / this.cellSize);
        const centerCy = Math.floor(y / this.cellSize);
        const maxRing = Math.ceil(maxRadius / this.cellSize) + 1;

        let best: T | null = null;
        let bestDistSq = maxRadius * maxRadius;

        for (let ring = 0; ring <= maxRing; ring++) {
            if (ring === 0) {
                if (centerCx >= 0 && centerCx < this.cols && centerCy >= 0 && centerCy < this.rows) {
                    let idx = this.head[centerCy * this.cols + centerCx];
                    while (idx !== -1) {
                        const item = this.items[idx];
                        const dx = item.x - x;
                        const dy = item.y - y;
                        const dSq = dx * dx + dy * dy;
                        if (dSq < bestDistSq && (!predicate || predicate(item))) {
                            bestDistSq = dSq;
                            best = item;
                        }
                        idx = this.next[idx];
                    }
                }
            } else {
                const topY = centerCy - ring;
                const botY = centerCy + ring;
                const leftX = centerCx - ring;
                const rightX = centerCx + ring;
                const minX = Math.max(0, leftX);
                const maxX = Math.min(this.cols - 1, rightX);
                const minY = Math.max(0, topY + 1);
                const maxY = Math.min(this.rows - 1, botY - 1);

                // Top row
                if (topY >= 0 && topY < this.rows) {
                    const rowOffset = topY * this.cols;
                    for (let cx = minX; cx <= maxX; cx++) {
                        let idx = this.head[rowOffset + cx];
                        while (idx !== -1) {
                            const item = this.items[idx];
                            const dx = item.x - x;
                            const dy = item.y - y;
                            const dSq = dx * dx + dy * dy;
                            if (dSq < bestDistSq && (!predicate || predicate(item))) {
                                bestDistSq = dSq;
                                best = item;
                            }
                            idx = this.next[idx];
                        }
                    }
                }

                // Bottom row
                if (botY >= 0 && botY < this.rows) {
                    const rowOffset = botY * this.cols;
                    for (let cx = minX; cx <= maxX; cx++) {
                        let idx = this.head[rowOffset + cx];
                        while (idx !== -1) {
                            const item = this.items[idx];
                            const dx = item.x - x;
                            const dy = item.y - y;
                            const dSq = dx * dx + dy * dy;
                            if (dSq < bestDistSq && (!predicate || predicate(item))) {
                                bestDistSq = dSq;
                                best = item;
                            }
                            idx = this.next[idx];
                        }
                    }
                }

                // Left column (excluding corners)
                if (leftX >= 0 && leftX < this.cols) {
                    for (let cy = minY; cy <= maxY; cy++) {
                        let idx = this.head[cy * this.cols + leftX];
                        while (idx !== -1) {
                            const item = this.items[idx];
                            const dx = item.x - x;
                            const dy = item.y - y;
                            const dSq = dx * dx + dy * dy;
                            if (dSq < bestDistSq && (!predicate || predicate(item))) {
                                bestDistSq = dSq;
                                best = item;
                            }
                            idx = this.next[idx];
                        }
                    }
                }

                // Right column (excluding corners)
                if (rightX >= 0 && rightX < this.cols) {
                    for (let cy = minY; cy <= maxY; cy++) {
                        let idx = this.head[cy * this.cols + rightX];
                        while (idx !== -1) {
                            const item = this.items[idx];
                            const dx = item.x - x;
                            const dy = item.y - y;
                            const dSq = dx * dx + dy * dy;
                            if (dSq < bestDistSq && (!predicate || predicate(item))) {
                                bestDistSq = dSq;
                                best = item;
                            }
                            idx = this.next[idx];
                        }
                    }
                }

                if (best !== null) {
                    const minNextRingDist = ring * this.cellSize;
                    if (bestDistSq <= minNextRingDist * minNextRingDist) {
                        break;
                    }
                }
            }
        }

        return best;
    }
}
