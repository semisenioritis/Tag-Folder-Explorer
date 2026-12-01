import { Notice } from "obsidian";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmationModal, InputModal, SingleSelectModal } from "../modals";
import { BUSY_ERROR } from "../types/result";
import { MESSAGES } from "../utils/messages";
import { InvalidNameError } from "../utils/nameValidation";

// A3-04: a confirm handler may be async. The modal closes after it succeeds. When it fails the
// modal stays open, shows a notice and lets the user try again. The confirm button is disabled
// while the work runs, so a second click cannot start it twice.

/** The Notice in the mock remembers what was shown; the real obsidian types do not know that. */
const notices = () => Notice as unknown as { shown: string[]; reset(): void };

class FakeEl {
	children: FakeEl[] = [];
	classes = new Set<string>();
	disabled = false;
	value = "";
	selected = false;
	onclick: (() => void) | null = null;
	listeners = new Map<string, (event: unknown) => void>();

	constructor(
		public tag: string,
		public text = "",
	) {}

	createEl(tag: string, options: { text?: string; value?: string } = {}): FakeEl {
		const child = new FakeEl(tag, options.text ?? "");
		child.value = options.value ?? "";
		this.children.push(child);
		return child;
	}
	createDiv(options: { text?: string } = {}): FakeEl {
		return this.createEl("div", options);
	}
	focus(): void {}
	select(): void {}
	addClass(name: string): void {
		this.classes.add(name);
	}
	addEventListener(type: string, listener: (event: unknown) => void): void {
		this.listeners.set(type, listener);
	}
	/** Like a real button, a disabled one ignores clicks. */
	click(): void {
		if (!this.disabled) this.onclick?.();
	}
	empty(): void {
		this.children = [];
	}
	find(tag: string, text?: string): FakeEl {
		const stack = [...this.children];
		while (stack.length) {
			const el = stack.shift()!;
			if (el.tag === tag && (text === undefined || el.text === text)) return el;
			stack.push(...el.children);
		}
		throw new Error(`no <${tag}>${text ? ` "${text}"` : ""} found`);
	}
}

const noop = () => undefined;
const app = {} as never;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

interface Kind {
	name: string;
	make(onConfirm: (value?: string) => void | Promise<void>, onCancel?: () => void): unknown;
	/** Fill in the field the user would fill in. Returns the value `onConfirm` should receive. */
	prepare(root: FakeEl): string | undefined;
}

const kinds: Kind[] = [
	{
		name: "InputModal",
		make: (onConfirm, onCancel = noop) => new InputModal(app, { onConfirm, onCancel }),
		prepare: (root) => {
			root.find("input").value = "typed";
			return "typed";
		},
	},
	{
		name: "ConfirmationModal",
		make: (onConfirm, onCancel = noop) => new ConfirmationModal(app, { onConfirm, onCancel }),
		prepare: () => undefined,
	},
	{
		name: "SingleSelectModal",
		make: (onConfirm, onCancel = noop) =>
			new SingleSelectModal(app, {
				options: ["/a"],
				onConfirm: (value: string) => onConfirm(value),
				onCancel,
			}),
		prepare: (root) => {
			root.find("select").value = "/a";
			return "/a";
		},
	},
];

function open(kind: Kind, onConfirm: (value?: string) => void | Promise<void>, onCancel?: () => void) {
	const modal = kind.make(onConfirm, onCancel) as { onOpen(): void };
	const contentEl = new FakeEl("root");
	const close = vi.fn();
	Object.assign(modal, { contentEl, setTitle: vi.fn(), close });
	modal.onOpen();
	const expected = kind.prepare(contentEl);
	return {
		contentEl,
		close,
		expected,
		confirm: contentEl.find("button", "Confirm"),
		cancel: contentEl.find("button", "Cancel"),
	};
}

beforeEach(() => {
	notices().reset();
});

describe.each(kinds)("$name confirm handling", (kind) => {
	it("closes only after an async confirm has finished, and disables the button meanwhile", async () => {
		let finish!: () => void;
		const work = new Promise<void>((resolve) => (finish = resolve));
		const m = open(kind, () => work);

		m.confirm.click();
		await flush();
		expect(m.close).not.toHaveBeenCalled();
		expect(m.confirm.disabled).toBe(true);

		finish();
		await flush();
		expect(m.close).toHaveBeenCalledTimes(1);
		expect(notices().shown).toEqual([]);
	});

	it("keeps the dialog open, shows a notice and re-enables the button when the confirm fails", async () => {
		const m = open(kind, () => Promise.reject(new Error("name exists")));

		m.confirm.click();
		await flush();

		expect(m.close).not.toHaveBeenCalled();
		expect(notices().shown).toEqual(["Action failed: name exists"]);
		expect(m.confirm.disabled).toBe(false);
	});

	it("shows an invalid-name message exactly as written, without the 'Action failed' prefix, and keeps the dialog open", async () => {
		const message = 'These characters are not allowed in names: \\ / : * ? " < > | # ^ [ ]';
		const m = open(kind, () => Promise.reject(new InvalidNameError(message)));

		m.confirm.click();
		await flush();

		expect(notices().shown).toEqual([message]);
		expect(m.close).not.toHaveBeenCalled();
		expect(m.confirm.disabled).toBe(false);
	});

	it("says another action is still running when the lock refused the operation, and keeps the dialog open", async () => {
		const m = open(kind, () => Promise.reject(new Error(BUSY_ERROR)));

		m.confirm.click();
		await flush();

		expect(notices().shown).toEqual([MESSAGES.busy]);
		expect(m.close).not.toHaveBeenCalled();
		expect(m.confirm.disabled).toBe(false);
	});

	it("treats a confirm that throws before returning a promise the same way", async () => {
		const m = open(kind, () => {
			throw new Error("sync failure");
		});

		m.confirm.click();
		await flush();

		expect(m.close).not.toHaveBeenCalled();
		expect(notices().shown).toEqual(["Action failed: sync failure"]);
	});

	it("lets the user try again after a failure", async () => {
		const onConfirm = vi
			.fn<(value?: string) => Promise<void>>()
			.mockRejectedValueOnce(new Error("first"))
			.mockResolvedValueOnce(undefined);
		const m = open(kind, onConfirm);

		m.confirm.click();
		await flush();
		m.confirm.click();
		await flush();

		expect(onConfirm).toHaveBeenCalledTimes(2);
		expect(m.close).toHaveBeenCalledTimes(1);
	});

	it("ignores a second click while the first is still running", async () => {
		let finish!: () => void;
		const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
		const m = open(kind, onConfirm);

		m.confirm.click();
		m.confirm.click();
		await flush();
		finish();
		await flush();

		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it("still works with a plain synchronous confirm", async () => {
		const onConfirm = vi.fn();
		const m = open(kind, onConfirm);

		m.confirm.click();
		await flush();

		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(m.close).toHaveBeenCalledTimes(1);
	});

	it("hands the entered value to the confirm handler", async () => {
		const onConfirm = vi.fn();
		const m = open(kind, onConfirm);

		m.confirm.click();
		await flush();

		if (m.expected === undefined) {
			expect(onConfirm).toHaveBeenCalledWith();
		} else {
			expect(onConfirm).toHaveBeenCalledWith(m.expected);
		}
	});

	it("cancel calls onCancel and closes without confirming", () => {
		const onConfirm = vi.fn();
		const onCancel = vi.fn();
		const m = open(kind, onConfirm, onCancel);

		m.cancel.click();

		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(m.close).toHaveBeenCalledTimes(1);
		expect(onConfirm).not.toHaveBeenCalled();
	});
});

describe("InputModal keyboard", () => {
	it("pressing Enter in the field confirms", async () => {
		const onConfirm = vi.fn();
		const m = open(kinds[0], onConfirm);
		const enter = m.contentEl.find("input").listeners.get("keydown");

		enter?.({ key: "Enter" });
		await flush();

		expect(onConfirm).toHaveBeenCalledWith("typed");
		expect(m.close).toHaveBeenCalledTimes(1);
	});
});
