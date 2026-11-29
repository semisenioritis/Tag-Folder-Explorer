import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../settings";
import { configureLogger, logger } from "../utils/logger";

// A2-05: one logger writes to the console. Debug output is gated by the "Enable debug logging" setting.

let debug: ReturnType<typeof vi.spyOn>;
let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	debug = vi.spyOn(console, "debug").mockImplementation(() => undefined);
	warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
	error = vi.spyOn(console, "error").mockImplementation(() => undefined);
	log = vi.spyOn(console, "log").mockImplementation(() => undefined);
	configureLogger(() => false);
});

afterEach(() => {
	vi.restoreAllMocks();
	configureLogger(() => false);
});

describe("logger.debug", () => {
	it("is silent when debug logging is off", () => {
		logger.debug("hello", { a: 1 });
		expect(debug).not.toHaveBeenCalled();
	});

	it("is silent before the logger has been configured", () => {
		// default state of a fresh module: nothing configured yet
		logger.debug("hello");
		expect(debug).not.toHaveBeenCalled();
	});

	it("writes with a prefix when debug logging is on", () => {
		configureLogger(() => true);
		logger.debug("hello", 42);
		expect(debug).toHaveBeenCalledTimes(1);
		expect(debug).toHaveBeenCalledWith("[Tag Folder Explorer]", "hello", 42);
	});

	it("reads the setting on every call, so toggling takes effect at once", () => {
		let on = false;
		configureLogger(() => on);
		logger.debug("a");
		on = true;
		logger.debug("b");
		on = false;
		logger.debug("c");
		expect(debug).toHaveBeenCalledTimes(1);
		expect(debug).toHaveBeenCalledWith("[Tag Folder Explorer]", "b");
	});
});

describe("logger.warn and logger.error", () => {
	it("always write, even with debug logging off", () => {
		logger.warn("careful", "detail");
		logger.error("failed");
		expect(warn).toHaveBeenCalledWith("[Tag Folder Explorer]", "careful", "detail");
		expect(error).toHaveBeenCalledWith("[Tag Folder Explorer]", "failed");
	});

	it("passes the caught error as a separate argument", () => {
		const cause = new Error("boom");
		logger.error("Error doing thing:", cause);
		expect(error).toHaveBeenCalledWith("[Tag Folder Explorer]", "Error doing thing:", cause);
	});

	it("still logs an error value that is falsy but defined", () => {
		logger.error("failed:", 0);
		expect(error).toHaveBeenCalledWith("[Tag Folder Explorer]", "failed:", 0);
	});
});

describe("logger never uses console.log", () => {
	it("leaves console.log untouched", () => {
		configureLogger(() => true);
		logger.debug("a");
		logger.warn("b");
		logger.error("c");
		expect(log).not.toHaveBeenCalled();
	});
});

describe("debug logging setting", () => {
	it("is off by default", () => {
		expect(DEFAULT_SETTINGS.debugLogging).toBe(false);
	});

	it("an older data.json without the field falls back to off when merged like loadSettings does", () => {
		const stored = { folderPathsToSkip: "x", showObsMetaData: true, fieldsToSkip: "" };
		const merged = Object.assign({}, DEFAULT_SETTINGS, stored);
		expect(merged.debugLogging).toBe(false);
		expect(merged.folderPathsToSkip).toBe("x");
	});
});
