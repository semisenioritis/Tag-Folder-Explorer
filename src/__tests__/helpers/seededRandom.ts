/**
 * A small seeded random generator for property-style tests. fast-check is not a dependency of this
 * project, so the preservation tests draw their inputs from this. The same seed gives the same
 * inputs, so a failing run can be repeated.
 */
export interface Rng {
	/** A number in [0, 1). */
	next(): number;
	/** An integer in [min, max], both included. */
	int(min: number, max: number): number;
	bool(): boolean;
	pick<T>(items: readonly T[]): T;
	/** `count` different items, in random order (fewer when there are not enough). */
	sample<T>(items: readonly T[], count: number): T[];
}

/** mulberry32 */
export function makeRng(seed: number): Rng {
	let state = seed >>> 0;
	const next = (): number => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
	return {
		next,
		int,
		bool: () => next() < 0.5,
		pick: (items) => items[int(0, items.length - 1)],
		sample: (items, count) => {
			const pool = [...items];
			const out: typeof pool = [];
			while (out.length < count && pool.length > 0) {
				out.push(pool.splice(int(0, pool.length - 1), 1)[0]);
			}
			return out;
		},
	};
}
