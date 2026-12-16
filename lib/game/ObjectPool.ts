export class ObjectPool<T> {
    private pool: T[] = [];
    private factory: () => T;
    private resetFn: (obj: T) => void;
    private maxCapacity: number;

    constructor(factory: () => T, resetFn: (obj: T) => void, maxCapacity: number = Infinity) {
        this.factory = factory;
        this.resetFn = resetFn;
        this.maxCapacity = maxCapacity;
    }

    prewarm(count: number) {
        const target = Math.min(count, this.maxCapacity);
        while (this.pool.length < target) {
            this.pool.push(this.factory());
        }
    }

    acquire(): T {
        if (this.pool.length > 0) {
            const obj = this.pool.pop()!;
            this.resetFn(obj);
            return obj;
        }
        return this.factory();
    }

    release(obj: T) {
        if (this.pool.length < this.maxCapacity) {
            this.pool.push(obj);
        }
    }

    clear() {
        this.pool.length = 0;
    }

    get size(): number {
        return this.pool.length;
    }
}
