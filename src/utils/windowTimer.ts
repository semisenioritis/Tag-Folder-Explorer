/** A running timer that can be cancelled. */
export interface WindowTimeout {
	cancel(): void;
}

/**
 * Starts a timeout on `win` and remembers that window, so `cancel` clears it on the same one.
 *
 * Use it with the window the user is working in (`activeWindow`, or `element.win`). A timer that
 * belongs to a popout window stops when that window closes, so it cannot call back into a view
 * that is gone. Timer ids are per window: clearing a popout's id on the main window would cancel
 * an unrelated timer there, which is why the window is kept next to the id.
 */
export function setWindowTimeout(
	win: Window,
	callback: () => void,
	delayMs: number,
): WindowTimeout {
	const id = win.setTimeout(callback, delayMs);
	return {
		cancel: () => win.clearTimeout(id),
	};
}
