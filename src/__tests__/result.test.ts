import { describe, expect, it } from "vitest";
import { errorMessage, type Result } from "../types/result";

describe("errorMessage", () => {
	it("uses the message of an Error", () => {
		expect(errorMessage(new Error("boom"))).toBe("boom");
	});

	it("passes a string through", () => {
		expect(errorMessage("File is locked")).toBe("File is locked");
	});

	it("describes other values", () => {
		expect(errorMessage({ code: 7 })).toBe('{"code":7}');
		expect(errorMessage(42)).toBe("42");
		expect(errorMessage(undefined)).toBe("undefined");
		expect(errorMessage(null)).toBe("null");
	});

	it("does not throw on values JSON cannot print", () => {
		const circular: Record<string, unknown> = {};
		circular.self = circular;
		expect(() => errorMessage(circular)).not.toThrow();
	});
});

describe("Result", () => {
	// Compile-time checks: these only pass `tsc` if narrowing on `success` works.
	it("narrows on success", () => {
		const read = (r: Result<{ newPath?: string }>): string => {
			if (!r.success) return String(r.error);
			return r.newPath ?? "none";
		};
		expect(read({ success: true, newPath: "a" })).toBe("a");
		expect(read({ success: false, error: "no" })).toBe("no");
	});

	it("lets a failed result carry the optional fields", () => {
		const failed: Result<{ invalidFiles?: string[] }> = {
			success: false,
			error: "bad items",
			invalidFiles: ["x.md"],
		};
		expect(failed.success).toBe(false);
	});
});
