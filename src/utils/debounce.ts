import { logger } from "./logger";

export interface BatchDebouncerOptions<K> {
	/** How long things must stay quiet before the waiting keys are handled. */
	delayMs: number;
	/** The longest a key waits while new events keep arriving. */
	maxWaitMs: number;
	/** Handles one batch. Batches never overlap. */
	run: (keys: K[]) => Promise<void> | void;
}

export interface BatchDebouncer<K> {
	/** Adds the key to the waiting batch (once) and restarts the quiet period. */
	schedule(key: K): void;
	/** Removes a waiting key. Returns whether it was waiting. */
	cancel(key: K): boolean;
	/** Handles the waiting keys now. Resolves when that batch, and any earlier one, has finished. */
	flush(): Promise<void>;
	/** Drops the waiting keys and every timer. Later events are ignored. A batch in progress finishes. */
	dispose(): void;
	/** How many keys are waiting. */
	readonly size: number;
}

/**
 * Collects keys and hands them over together, once events have stopped for `delayMs`. A key that
 * is scheduled again while it waits is not added twice. Under a steady stream of events the batch
 * is still run after `maxWaitMs`, so nothing waits forever.
 *
 * Used for file events: saving a note fires several events for it (`modify`, then `changed`, and
 * more while the user types), and a sync tool can touch hundreds of notes at once. One batch means
 * one pass over the notes and one refresh of the views.
 *
 * Batches run one after another: if a batch is still running when the next is due, the next waits.
 * An error in a batch is logged and does not stop later batches.
 *
 * Timers come from `window`, as the plugin guidelines ask.
 */
export function createBatchDebouncer<K>(options: BatchDebouncerOptions<K>): BatchDebouncer<K> {
	const { delayMs, maxWaitMs, run } = options;
	const waiting = new Set<K>();
	let timer: number | undefined;
	/** When the oldest waiting key arrived. */
	let firstAt = 0;
	let disposed = false;
	let chain: Promise<void> = Promise.resolve();

	function clearTimer(): void {
		if (timer !== undefined) {
			window.clearTimeout(timer);
			timer = undefined;
		}
	}

	function start(): void {
		if (waiting.size === 0) return;
		const keys = [...waiting];
		waiting.clear();
		firstAt = 0;
		chain = chain.then(async () => {
			try {
				await run(keys);
			} catch (error) {
				logger.error("A batch of file changes could not be handled:", error);
			}
		});
	}

	function onTimer(): void {
		timer = undefined;
		start();
	}

	return {
		schedule(key: K): void {
			if (disposed) return;
			const now = Date.now();
			if (waiting.size === 0) firstAt = now;
			waiting.add(key);
			clearTimer();
			const untilMax = Math.max(0, firstAt + maxWaitMs - now);
			timer = window.setTimeout(onTimer, Math.min(delayMs, untilMax));
		},

		cancel(key: K): boolean {
			const had = waiting.delete(key);
			if (waiting.size === 0) {
				clearTimer();
				firstAt = 0;
			}
			return had;
		},

		flush(): Promise<void> {
			clearTimer();
			start();
			return chain;
		},

		dispose(): void {
			disposed = true;
			clearTimer();
			waiting.clear();
			firstAt = 0;
		},

		get size(): number {
			return waiting.size;
		},
	};
}
