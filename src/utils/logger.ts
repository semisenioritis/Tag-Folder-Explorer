const PREFIX = "[Tag Folder Explorer]";

let isDebugEnabled: () => boolean = () => false;

/**
 * Tells the logger how to read the "Enable debug logging" setting. The plugin calls this once in
 * `onload`. The getter runs on every `debug` call, so changing the setting takes effect at once.
 */
export function configureLogger(getDebug: () => boolean): void {
	isDebugEnabled = getDebug;
}

/**
 * The only place that writes to the developer console.
 *
 * - `debug`: diagnostic traces. Silent unless the user turns on debug logging.
 * - `warn`: something recoverable went wrong. Always written.
 * - `error`: an operation failed. Always written, with the caught error as a separate argument.
 */
export const logger = {
	debug(...args: unknown[]): void {
		if (isDebugEnabled()) {
			console.debug(PREFIX, ...args);
		}
	},

	warn(...args: unknown[]): void {
		console.warn(PREFIX, ...args);
	},

	error(message: string, error?: unknown): void {
		if (error === undefined) {
			console.error(PREFIX, message);
		} else {
			console.error(PREFIX, message, error);
		}
	},
};
