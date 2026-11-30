import { Notice } from "obsidian";
import { BUSY_ERROR, errorMessage, UserMessageError, type Result } from "../types/result";
import { logger } from "./logger";
import { MESSAGES } from "./messages";

/**
 * The one place that tells the user something.
 *
 * - A failure of something the user started shows a notice. A normal success shows nothing.
 * - A failure the user did not start (a change made outside the plugin) is only logged.
 * - A message written for the user is shown as written.
 *
 * Technical detail goes to the log through `notifyError`, not into the notice.
 */

/** Show a message that is not a fault, such as a hint or a refused name. */
export function notifyInfo(message: string): void {
	new Notice(message);
}

/** Show a message about a fault and write the real error to the log. */
export function notifyError(message: string, error?: unknown): void {
	logger.error(message, error);
	new Notice(message);
}

/** True for the error an operation returns while another one holds the lock flag. */
function isBusy(error: unknown): boolean {
	return error === BUSY_ERROR || (error instanceof Error && error.message === BUSY_ERROR);
}

/** What a paste reports about the items it skipped. */
interface PasteOutcome {
	invalidFiles?: string[];
	invalidFolders?: string[];
}

/**
 * Like `reportResult`, for a paste. A failure shows its message. A success shows nothing, except a
 * one-line summary when some items were skipped because they no longer exist or cannot be pasted
 * into the destination.
 */
export function reportPasteResult(result: Result<PasteOutcome> | undefined): void {
	if (!result) return;
	if (!result.success) {
		reportFailure(result.error);
		return;
	}
	const skipped = (result.invalidFiles?.length ?? 0) + (result.invalidFolders?.length ?? 0);
	if (skipped > 0) {
		notifyInfo(MESSAGES.pasteSkipped(skipped));
	}
}

/**
 * Tell the user that an action they started failed. `error` is a caught value or the `error` of a
 * failed result.
 */
export function reportFailure(error: unknown): void {
	if (error instanceof UserMessageError) {
		notifyInfo(error.message);
		return;
	}
	if (isBusy(error)) {
		notifyInfo(MESSAGES.busy);
		return;
	}
	notifyError(MESSAGES.actionFailed(errorMessage(error)), error);
}

/**
 * Show a notice if `result` is a failure, and nothing if it is a success. A missing result (the
 * optional controller was not there) is ignored.
 */
export function reportResult(result: Result | undefined): void {
	if (result && !result.success) {
		reportFailure(result.error);
	}
}
