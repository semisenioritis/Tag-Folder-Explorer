import { describe, expect, it, vi } from "vitest";
import { ConfirmationModal, InputModal, SingleSelectModal } from "../modals";

// A2-03: modal titles use Modal.setTitle, containers use createDiv, and the select modal body uses
// a CSS class instead of an inline style.

type Call = { name: string; args: unknown[] };

/** A recording stand-in for an HTMLElement: every method call is logged and returns another stand-in. */
function fakeEl(calls: Call[]): Record<string, unknown> {
	const target: Record<string, unknown> = {};
	return new Proxy(target, {
		get(t, prop) {
			if (typeof prop !== "string") return undefined;
			if (prop in t) return t[prop];
			return (...args: unknown[]) => {
				calls.push({ name: prop, args });
				return fakeEl(calls);
			};
		},
		set(t, prop, value) {
			t[prop as string] = value;
			return true;
		},
	});
}

function open<T extends { onOpen(): void }>(modal: T) {
	const calls: Call[] = [];
	const setTitle = vi.fn();
	Object.assign(modal, { contentEl: fakeEl(calls), setTitle });
	modal.onOpen();
	return { calls, setTitle };
}

const noop = () => undefined;
const app = {} as never;

describe("modals", () => {
	it("InputModal sets its title and builds containers with createDiv", () => {
		const { calls, setTitle } = open(
			new InputModal(app, { confirmText: "Rename file", onConfirm: noop, onCancel: noop }),
		);
		expect(setTitle).toHaveBeenCalledWith("Rename file");
		expect(calls.some((c) => c.name === "createDiv")).toBe(true);
		expect(calls.some((c) => c.name === "createEl" && c.args[0] === "h2")).toBe(false);
		expect(calls.some((c) => c.name === "createEl" && c.args[0] === "div")).toBe(false);
	});

	it("ConfirmationModal sets its title and builds containers with createDiv", () => {
		const { calls, setTitle } = open(
			new ConfirmationModal(app, {
				confirmText: "Delete this file?",
				onConfirm: noop,
				onCancel: noop,
			}),
		);
		expect(setTitle).toHaveBeenCalledWith("Delete this file?");
		expect(calls.some((c) => c.name === "createDiv")).toBe(true);
		expect(calls.some((c) => c.name === "createEl" && c.args[0] === "h2")).toBe(false);
	});

	it("SingleSelectModal sets its title and uses a class for the body, not an inline style", () => {
		const { calls, setTitle } = open(
			new SingleSelectModal(app, {
				title: "Pick one",
				body: "Choose a color",
				options: ["Red", "Blue"],
				onConfirm: noop,
				onCancel: noop,
			} as never),
		);
		expect(setTitle).toHaveBeenCalledWith("Pick one");
		const body = calls.find(
			(c) =>
				c.name === "createDiv" &&
				(c.args[0] as { text?: string } | undefined)?.text === "Choose a color",
		);
		expect(body).toBeDefined();
		const opts = body!.args[0] as { cls?: string; attr?: unknown };
		expect(opts.cls).toBe("tag-folder-modal-body");
		expect(opts.attr).toBeUndefined();
	});

	it("SingleSelectModal falls back to the default title", () => {
		const { setTitle } = open(
			new SingleSelectModal(app, { options: [], onConfirm: noop, onCancel: noop } as never),
		);
		expect(setTitle).toHaveBeenCalledWith("Select an option");
	});
});
