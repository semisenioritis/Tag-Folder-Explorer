/**
 * The outcome of an operation. `T` holds the extra fields of the result, for example
 * `Result<{ newPath?: string }>`.
 *
 * `success` tells the two cases apart, so checking it narrows the type: after
 * `if (!result.success)`, `result.error` is available. `error` is `unknown` because it is often a
 * caught value. A failed result may also carry the optional fields of `T` (for example a paste
 * that reports which items were invalid).
 */
export type Result<T extends object = Record<never, never>> =
	({ success: true } & T) | ({ success: false; error: unknown } & Partial<T>);

/** Turns a caught value or a result's `error` into text for a `Notice` or a log line. */
export function errorMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	if (typeof error === "string") return error;
	try {
		return JSON.stringify(error) ?? String(error);
	} catch {
		return String(error);
	}
}
