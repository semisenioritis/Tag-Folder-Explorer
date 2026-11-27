/**
 * The outcome of an operation. `T` holds the extra fields of a successful result, for example
 * `Result<{ newPath: string }>`. `error` is `unknown` because it is often a caught value.
 */
export type Result<T extends object = Record<never, never>> =
	({ success: true } & T) | { success: false; error: unknown };
