import { describe, expect, it, vi } from "vitest";
import { startPointerDrag } from "../utils/pointerDrag";

// A4-06: a drag (resizing a sidebar or a table column) listens on the handle that was pressed, with
// the pointer captured. It never listens on `window` or `document`: in a popout window those are
// the main window's, which never sees the popout's mouse events. These tests run in plain Node,
// where there is no `window` or `document` at all, so any use of them would throw.

type Listener = (event: unknown) => void;

function makeHandle() {
	const listeners = new Map<string, Set<Listener>>();
	let captured: number | null = null;
	const handle = {
		addEventListener: vi.fn((type: string, fn: Listener) => {
			if (!listeners.has(type)) listeners.set(type, new Set());
			listeners.get(type)!.add(fn);
		}),
		removeEventListener: vi.fn((type: string, fn: Listener) => {
			listeners.get(type)?.delete(fn);
		}),
		setPointerCapture: vi.fn((id: number) => {
			captured = id;
		}),
		hasPointerCapture: vi.fn((id: number) => captured === id),
		releasePointerCapture: vi.fn((id: number) => {
			if (captured === id) captured = null;
		}),
	};
	return {
		handle: handle as unknown as HTMLElement,
		raw: handle,
		fire: (type: string, event: unknown) => {
			for (const fn of [...(listeners.get(type) ?? [])]) fn(event);
		},
		count: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
		captured: () => captured,
		/** What the browser does before it fires lostpointercapture. */
		browserReleases: () => {
			captured = null;
		},
	};
}

const down = (pointerId = 1) => ({ pointerId }) as unknown as PointerEvent;
const move = (clientX: number, pointerId = 1) =>
	({ pointerId, clientX }) as unknown as PointerEvent;

describe("startPointerDrag", () => {
	it("captures the pointer on the handle and listens on the handle only", () => {
		const h = makeHandle();

		startPointerDrag(h.handle, down(7), { onMove: () => undefined });

		expect(h.raw.setPointerCapture).toHaveBeenCalledWith(7);
		expect(h.captured()).toBe(7);
		expect(h.count()).toBe(4);
	});

	it("passes the moves of that pointer on, and ignores another pointer", () => {
		const h = makeHandle();
		const onMove = vi.fn();
		startPointerDrag(h.handle, down(1), { onMove });

		h.fire("pointermove", move(10, 1));
		h.fire("pointermove", move(99, 2));
		h.fire("pointermove", move(20, 1));

		expect(onMove.mock.calls.map((c) => (c[0] as { clientX: number }).clientX)).toEqual([
			10, 20,
		]);
	});

	it("ends once on pointerup: listeners removed, capture released, no more moves", () => {
		const h = makeHandle();
		const onMove = vi.fn();
		const onEnd = vi.fn();
		startPointerDrag(h.handle, down(), { onMove, onEnd });

		h.fire("pointerup", move(5));

		expect(onEnd).toHaveBeenCalledTimes(1);
		expect(h.count()).toBe(0);
		expect(h.captured()).toBeNull();
		h.fire("pointermove", move(50));
		expect(onMove).not.toHaveBeenCalled();
	});

	it.each(["pointercancel", "lostpointercapture"])("ends on %s", (type) => {
		const h = makeHandle();
		const onEnd = vi.fn();
		startPointerDrag(h.handle, down(), { onMove: () => undefined, onEnd });

		h.fire(type, {});

		expect(onEnd).toHaveBeenCalledTimes(1);
		expect(h.count()).toBe(0);
	});

	it("the pointerup and the lostpointercapture that follows it end the drag once", () => {
		const h = makeHandle();
		const onEnd = vi.fn();
		startPointerDrag(h.handle, down(), { onMove: () => undefined, onEnd });

		h.fire("pointerup", {});
		h.fire("lostpointercapture", {});

		expect(onEnd).toHaveBeenCalledTimes(1);
	});

	it("the returned function ends the drag, as when the component is removed in the middle of it", () => {
		const h = makeHandle();
		const onEnd = vi.fn();
		const stop = startPointerDrag(h.handle, down(), { onMove: () => undefined, onEnd });

		stop();
		stop();

		expect(onEnd).toHaveBeenCalledTimes(1);
		expect(h.count()).toBe(0);
		expect(h.captured()).toBeNull();
	});

	it("works without an onEnd", () => {
		const h = makeHandle();
		startPointerDrag(h.handle, down(), { onMove: () => undefined });

		expect(() => h.fire("pointerup", {})).not.toThrow();
		expect(h.count()).toBe(0);
	});

	it("does not release a capture the browser already took away", () => {
		const h = makeHandle();
		startPointerDrag(h.handle, down(), { onMove: () => undefined });

		h.browserReleases();
		h.fire("lostpointercapture", {});

		expect(h.raw.releasePointerCapture).not.toHaveBeenCalled();
	});

	it("two drags on one handle after each other do not interfere", () => {
		const h = makeHandle();
		const first = vi.fn();
		const second = vi.fn();
		startPointerDrag(h.handle, down(1), { onMove: first });
		h.fire("pointerup", {});
		startPointerDrag(h.handle, down(2), { onMove: second });

		h.fire("pointermove", move(5, 2));

		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});
});
