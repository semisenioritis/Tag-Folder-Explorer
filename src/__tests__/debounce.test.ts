import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBatchDebouncer } from "../utils/debounce";

// A4-04: events for many notes are collected, and handled together once things have been quiet for
// `delayMs`, or after `maxWaitMs` at the latest when changes never stop. The debouncer reads the
// clock and the timers through `window`, so the tests give it the fake ones.

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("window", globalThis);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function make(
	run: (keys: string[]) => Promise<void> | void = () => undefined,
	delayMs = 400,
	maxWaitMs = 2000,
) {
	const batches: string[][] = [];
	const debouncer = createBatchDebouncer<string>({
		delayMs,
		maxWaitMs,
		run: (keys) => {
			batches.push(keys);
			return run(keys);
		},
	});
	return { debouncer, batches };
}

describe("createBatchDebouncer", () => {
	it("runs once with the key, after the delay and not before", async () => {
		const { debouncer, batches } = make();
		debouncer.schedule("a.md");

		await vi.advanceTimersByTimeAsync(399);
		expect(batches).toEqual([]);
		await vi.advanceTimersByTimeAsync(1);
		expect(batches).toEqual([["a.md"]]);
	});

	it("every new event for a key restarts the wait, and the key runs once", async () => {
		const { debouncer, batches } = make();
		debouncer.schedule("a.md");
		await vi.advanceTimersByTimeAsync(300);
		debouncer.schedule("a.md");
		await vi.advanceTimersByTimeAsync(300);
		debouncer.schedule("a.md");
		await vi.advanceTimersByTimeAsync(399);
		expect(batches).toEqual([]);

		await vi.advanceTimersByTimeAsync(1);
		expect(batches).toEqual([["a.md"]]);
	});

	it("collects different keys of one burst into one batch, in the order they first arrived", async () => {
		const { debouncer, batches } = make();
		debouncer.schedule("b.md");
		debouncer.schedule("a.md");
		debouncer.schedule("b.md");
		debouncer.schedule("c.md");

		await vi.advanceTimersByTimeAsync(400);
		expect(batches).toEqual([["b.md", "a.md", "c.md"]]);
	});

	it("starts a new batch for events after the last one ran", async () => {
		const { debouncer, batches } = make();
		debouncer.schedule("a.md");
		await vi.advanceTimersByTimeAsync(400);
		debouncer.schedule("a.md");
		await vi.advanceTimersByTimeAsync(400);

		expect(batches).toEqual([["a.md"], ["a.md"]]);
	});

	it("does not starve: with events that never stop it still runs after maxWait", async () => {
		const start = Date.now();
		const ranAt: number[] = [];
		const { debouncer, batches } = make(
			() => {
				ranAt.push(Date.now() - start);
			},
			400,
			1000,
		);
		// an event every 300 ms for 3 seconds, so the 400 ms quiet period never comes
		for (let t = 0; t < 3000; t += 300) {
			debouncer.schedule(`n${t}.md`);
			await vi.advanceTimersByTimeAsync(300);
		}

		// the first key arrived at 0 ms and waited at most 1000 ms; the next batch starts with the
		// key at 1200 ms and ends at 2200 ms
		expect(ranAt).toEqual([1000, 2200]);
		expect(batches[0]).toEqual(["n0.md", "n300.md", "n600.md", "n900.md"]);
		expect(batches[1]).toEqual(["n1200.md", "n1500.md", "n1800.md", "n2100.md"]);
	});

	it("cancel removes a key and says whether it was waiting", async () => {
		const { debouncer, batches } = make();
		debouncer.schedule("a.md");
		debouncer.schedule("b.md");

		expect(debouncer.cancel("a.md")).toBe(true);
		expect(debouncer.cancel("a.md")).toBe(false);
		expect(debouncer.cancel("never.md")).toBe(false);

		await vi.advanceTimersByTimeAsync(400);
		expect(batches).toEqual([["b.md"]]);
	});

	it("cancelling the last key leaves no timer and no run", async () => {
		const { debouncer, batches } = make();
		debouncer.schedule("a.md");
		debouncer.cancel("a.md");

		expect(vi.getTimerCount()).toBe(0);
		await vi.advanceTimersByTimeAsync(5000);
		expect(batches).toEqual([]);
	});

	it("reports how many keys are waiting", () => {
		const { debouncer } = make();
		expect(debouncer.size).toBe(0);
		debouncer.schedule("a.md");
		debouncer.schedule("a.md");
		debouncer.schedule("b.md");
		expect(debouncer.size).toBe(2);
		debouncer.cancel("a.md");
		expect(debouncer.size).toBe(1);
	});

	it("flush runs the waiting keys at once and resolves when the run has finished", async () => {
		let finished = false;
		const { debouncer, batches } = make(async () => {
			await Promise.resolve();
			finished = true;
		});
		debouncer.schedule("a.md");

		await debouncer.flush();

		expect(batches).toEqual([["a.md"]]);
		expect(finished).toBe(true);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("flush with nothing waiting resolves and runs nothing", async () => {
		const { debouncer, batches } = make();
		await debouncer.flush();
		expect(batches).toEqual([]);
	});

	it("never runs two batches at the same time: the next one waits for the one in progress", async () => {
		let release!: () => void;
		let active = 0;
		let maxActive = 0;
		const { debouncer, batches } = make(async (keys) => {
			active++;
			maxActive = Math.max(maxActive, active);
			if (keys[0] === "slow.md") {
				await new Promise<void>((resolve) => (release = resolve));
			}
			active--;
		});

		debouncer.schedule("slow.md");
		await vi.advanceTimersByTimeAsync(400);
		expect(batches).toEqual([["slow.md"]]);

		debouncer.schedule("next.md");
		await vi.advanceTimersByTimeAsync(400);
		// due, but the first batch is still running
		expect(batches).toEqual([["slow.md"]]);

		release();
		await vi.advanceTimersByTimeAsync(0);
		expect(batches).toEqual([["slow.md"], ["next.md"]]);
		expect(maxActive).toBe(1);
	});

	it("keys that arrive while a batch runs go into the next batch, not the running one", async () => {
		let release!: () => void;
		const { debouncer, batches } = make(async (keys) => {
			if (keys[0] === "first.md") await new Promise<void>((resolve) => (release = resolve));
		});

		debouncer.schedule("first.md");
		await vi.advanceTimersByTimeAsync(400);
		debouncer.schedule("late.md");
		release();
		await vi.advanceTimersByTimeAsync(400);

		expect(batches).toEqual([["first.md"], ["late.md"]]);
	});

	it("a batch that throws is logged and does not stop the next one", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const { debouncer, batches } = make((keys) => {
			if (keys[0] === "bad.md") throw new Error("boom");
		});

		debouncer.schedule("bad.md");
		await vi.advanceTimersByTimeAsync(400);
		debouncer.schedule("good.md");
		await vi.advanceTimersByTimeAsync(400);

		expect(batches).toEqual([["bad.md"], ["good.md"]]);
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});

	it("dispose leaves no timer, runs nothing, and ignores later events", async () => {
		const { debouncer, batches } = make();
		debouncer.schedule("a.md");

		debouncer.dispose();
		debouncer.schedule("b.md");

		expect(vi.getTimerCount()).toBe(0);
		await vi.advanceTimersByTimeAsync(5000);
		expect(batches).toEqual([]);
		expect(debouncer.size).toBe(0);
	});
});
