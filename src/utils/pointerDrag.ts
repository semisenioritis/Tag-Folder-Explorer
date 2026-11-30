export interface PointerDragOptions {
	/** Called for every move of the pointer that started the drag. */
	onMove(event: PointerEvent): void;
	/** Called once when the drag is over, however it ended. */
	onEnd?(): void;
}

/**
 * Follows a drag that started with a `pointerdown` on `handle`, for example the handle between two
 * sidebars.
 *
 * It captures the pointer on the handle, so the handle keeps receiving the moves wherever the
 * pointer goes, and it listens on the handle only. Listening on `window` or `document` would break
 * in a popout window, because those are the main window's and never see the popout's mouse events.
 * The listeners are on an element of the component, so they cannot outlive it.
 *
 * Returns a function that ends the drag. Call it when the component is removed in the middle of a
 * drag. Ending twice is harmless.
 */
export function startPointerDrag(
	handle: HTMLElement,
	event: PointerEvent,
	options: PointerDragOptions,
): () => void {
	const pointerId = event.pointerId;
	let ended = false;

	const onMove = (moved: PointerEvent): void => {
		if (moved.pointerId === pointerId) options.onMove(moved);
	};

	const end = (): void => {
		if (ended) return;
		ended = true;
		handle.removeEventListener("pointermove", onMove);
		handle.removeEventListener("pointerup", end);
		handle.removeEventListener("pointercancel", end);
		handle.removeEventListener("lostpointercapture", end);
		if (handle.hasPointerCapture(pointerId)) {
			handle.releasePointerCapture(pointerId);
		}
		options.onEnd?.();
	};

	handle.setPointerCapture(pointerId);
	handle.addEventListener("pointermove", onMove);
	handle.addEventListener("pointerup", end);
	handle.addEventListener("pointercancel", end);
	handle.addEventListener("lostpointercapture", end);

	return end;
}
