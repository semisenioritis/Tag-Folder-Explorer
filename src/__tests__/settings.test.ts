import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, normalizeSettings } from "../settings";

describe("normalizeSettings", () => {
	it("returns the defaults for missing or non-object data", () => {
		for (const raw of [undefined, null, 5, "text", [], true]) {
			expect(normalizeSettings(raw)).toEqual(DEFAULT_SETTINGS);
		}
	});

	it("keeps valid stored values", () => {
		const stored = {
			folderPathsToSkip: "A\nB/C",
			fieldsToSkip: "tags",
			showObsMetaData: true,
			debugLogging: true,
		};
		expect(normalizeSettings(stored)).toEqual(stored);
	});

	it("fills in fields an older data.json does not have", () => {
		const result = normalizeSettings({ folderPathsToSkip: "A" });
		expect(result).toEqual({ ...DEFAULT_SETTINGS, folderPathsToSkip: "A" });
	});

	it("uses the default for a value of the wrong type, and keeps the valid ones", () => {
		const result = normalizeSettings({
			folderPathsToSkip: 7,
			fieldsToSkip: ["tags"],
			showObsMetaData: "yes",
			debugLogging: true,
		});
		expect(result).toEqual({ ...DEFAULT_SETTINGS, debugLogging: true });
	});

	it("drops unknown fields", () => {
		const result = normalizeSettings({ somethingNew: 1, debugLogging: true });
		expect(Object.keys(result).sort()).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
	});

	it("never returns the shared defaults object, and mutating the result leaves it alone", () => {
		const before = { ...DEFAULT_SETTINGS };
		const result = normalizeSettings(undefined);
		expect(result).not.toBe(DEFAULT_SETTINGS);
		result.folderPathsToSkip = "changed";
		result.debugLogging = true;
		expect(DEFAULT_SETTINGS).toEqual(before);
	});
});
