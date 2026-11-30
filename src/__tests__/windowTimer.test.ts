import { describe, expect, it, vi } from "vitest";
import { setWindowTimeout } from "../utils/windowTimer";

// A4-06: a timer is started on a given window and cleared on that same window. Timer ids belong to
// one window: clearing id 5 on the main window cancels the main window's timer 5, which may be an
// unrelated one, not the popout's timer 5.

function makeWindow(name: string, log: string[]) {
	let next = 1;
	return {
		setTimeout: vi.fn((_cb: () => void, ms: number) => {
			const id = next++;
			log.push(`${name} set ${id} ${ms}ms`);
			return id;
		}),
		clearTimeout: vi.fn((id: number) => {
			log.push(`${name} clear ${id}`);
		}),
	};
}

describe("setWindowTimeout", () => {
	it("starts the timer on the window it is given", () => {
		const log: string[] = [];
		const win = makeWindow("popout", log);
		const callback = vi.fn();

		setWindowTimeout(win as unknown as Window, callback, 250);

		expect(win.setTimeout).toHaveBeenCalledWith(callback, 250);
		expect(log).toEqual(["popout set 1 250ms"]);
	});

	it("cancel clears the timer on the same window, with the id that window gave", () => {
		const log: string[] = [];
		const main = makeWindow("main", log);
		const popout = makeWindow("popout", log);
		// give the popout an id that is also a valid id in the main window
		main.setTimeout(() => undefined, 1);
		main.setTimeout(() => undefined, 1);
		const timer = setWindowTimeout(popout as unknown as Window, () => undefined, 250);

		timer.cancel();

		expect(popout.clearTimeout).toHaveBeenCalledWith(1);
		expect(main.clearTimeout).not.toHaveBeenCalled();
	});

	it("runs the callback through the window's timer", () => {
		const log: string[] = [];
		let stored: (() => void) | undefined;
		const win = makeWindow("w", log);
		win.setTimeout.mockImplementation((cb: () => void) => {
			stored = cb;
			return 3;
		});
		const callback = vi.fn();

		setWindowTimeout(win as unknown as Window, callback, 10);
		stored!();

		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("cancelling twice, or after the timer ran, is harmless", () => {
		const log: string[] = [];
		const win = makeWindow("w", log);
		const timer = setWindowTimeout(win as unknown as Window, () => undefined, 10);

		timer.cancel();
		timer.cancel();

		expect(() => timer.cancel()).not.toThrow();
	});
});
