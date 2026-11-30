import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TFile, TFolder } from "obsidian";
import { EventListener, SYNC_DEBOUNCE_MS } from "../eventlistener";

// A4-04: external file events reach the orchestrator through the listener. Creation, rename and
// deletion are handled at once. Modifications (the vault's `modify` and the metadata cache's
// `changed`) are collected per path, and handled together after SYNC_DEBOUNCE_MS of quiet. Events
// that arrive before the orchestrator exists are held, so a note edited while the tree is being
// built is not missed.

type Handler = (...args: unknown[]) => unknown;

function makeFile(path: string, extension = "md"): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path.slice(path.lastIndexOf("/") + 1);
	file.extension = extension;
	file.basename = file.name.replace(/\.[^.]+$/, "");
	return file;
}

function makeEnv() {
	const vaultHandlers = new Map<string, Handler>();
	const cacheHandlers = new Map<string, Handler>();
	const files = new Map<string, TFile>();
	const app = {
		vault: {
			on: vi.fn((name: string, cb: Handler) => {
				vaultHandlers.set(name, cb);
				return { name };
			}),
			getAbstractFileByPath: (path: string) => files.get(path) ?? null,
		},
		metadataCache: {
			on: vi.fn((name: string, cb: Handler) => {
				cacheHandlers.set(name, cb);
				return { name };
			}),
		},
	};
	const plugin = { app, registerEvent: vi.fn() };

	const calls: string[] = [];
	const orchestrator = {
		syncExternalFileCreation: vi.fn((file: TFile) => {
			calls.push(`create ${file.path}`);
			return Promise.resolve();
		}),
		syncExternalFileRename: vi.fn((file: TFile, oldPath: string) => {
			calls.push(`rename ${oldPath} -> ${file.path}`);
			return Promise.resolve();
		}),
		syncExternalFileModify: vi.fn((file: TFile) => {
			calls.push(`modify ${file.path}`);
			return Promise.resolve();
		}),
		syncExternalFileDelete: vi.fn((file: TFile) => {
			calls.push(`delete ${file.path}`);
			return Promise.resolve();
		}),
		batchTreeUpdates: vi.fn(async (work: () => Promise<void>) => {
			calls.push("batch start");
			await work();
			calls.push("batch end");
		}),
	};

	const listener = new EventListener(plugin as never);
	listener.registerListeners();

	/** Adds the note to the fake vault, as Obsidian would have it. */
	const add = (path: string, extension = "md") => {
		const f = makeFile(path, extension);
		files.set(path, f);
		return f;
	};
	return {
		listener,
		plugin,
		app,
		orchestrator,
		calls,
		files,
		add,
		vault: (name: string, ...args: unknown[]) => vaultHandlers.get(name)!(...args),
		changed: (file: TFile) => cacheHandlers.get("changed")!(file, "", {}),
	};
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("window", globalThis);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

const settle = () => vi.advanceTimersByTimeAsync(0);
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("registering", () => {
	it("listens to create, rename, modify and delete on the vault, and to changed on the metadata cache", () => {
		const env = makeEnv();

		expect(env.app.vault.on.mock.calls.map((c) => c[0]).sort()).toEqual([
			"create",
			"delete",
			"modify",
			"rename",
		]);
		expect(env.app.metadataCache.on.mock.calls.map((c) => c[0])).toEqual(["changed"]);
		// every subscription goes through the plugin, so Obsidian removes it on unload
		expect(env.plugin.registerEvent).toHaveBeenCalledTimes(5);
	});
});

describe("modifications are debounced", () => {
	it("three changed events for one note make one sync, after the quiet period", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const note = env.add("n.md");

		env.changed(note);
		await wait(100);
		env.changed(note);
		await wait(100);
		env.changed(note);
		await wait(SYNC_DEBOUNCE_MS - 1);
		expect(env.calls).toEqual([]);

		await wait(1);
		expect(env.calls).toEqual(["batch start", "modify n.md", "batch end"]);
	});

	it("a modify and a changed for the same save count as one", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const note = env.add("n.md");

		env.vault("modify", note);
		env.changed(note);
		await wait(SYNC_DEBOUNCE_MS);

		expect(env.orchestrator.syncExternalFileModify).toHaveBeenCalledTimes(1);
	});

	it("two saves further apart than the quiet period are two syncs", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const note = env.add("n.md");

		env.changed(note);
		await wait(SYNC_DEBOUNCE_MS);
		env.changed(note);
		await wait(SYNC_DEBOUNCE_MS);

		expect(env.orchestrator.syncExternalFileModify).toHaveBeenCalledTimes(2);
	});

	it("several notes in one burst are handled in one batch, so the views refresh once", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		for (const p of ["a.md", "b.md", "c.md"]) env.changed(env.add(p));

		await wait(SYNC_DEBOUNCE_MS);

		expect(env.orchestrator.batchTreeUpdates).toHaveBeenCalledTimes(1);
		expect(env.calls).toEqual([
			"batch start",
			"modify a.md",
			"modify b.md",
			"modify c.md",
			"batch end",
		]);
	});

	it("ignores notes that are not markdown, and folders", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const image = env.add("pic.png", "png");
		const folder = new TFolder();
		folder.path = "Some folder";

		env.changed(image);
		env.vault("modify", image);
		env.vault("modify", folder);
		env.vault("create", image);
		env.vault("delete", folder);
		await wait(SYNC_DEBOUNCE_MS);

		expect(env.calls).toEqual([]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("skips a note that is gone when the quiet period ends", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const note = env.add("n.md");
		env.changed(note);
		env.files.delete("n.md");

		await wait(SYNC_DEBOUNCE_MS);

		expect(env.orchestrator.syncExternalFileModify).not.toHaveBeenCalled();
	});

	it("handles the note by the object the vault has now, not the one the event carried", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const old = env.add("n.md");
		env.changed(old);
		const current = makeFile("n.md");
		env.files.set("n.md", current);

		await wait(SYNC_DEBOUNCE_MS);

		expect(env.orchestrator.syncExternalFileModify).toHaveBeenCalledWith(current);
	});
});

describe("creation, rename and deletion are handled at once", () => {
	it("create", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);

		env.vault("create", env.add("n.md"));
		await settle();

		expect(env.calls).toEqual(["create n.md"]);
	});

	it("delete cancels a modification that is still waiting for that note", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const note = env.add("n.md");
		env.changed(note);

		env.vault("delete", note);
		await wait(SYNC_DEBOUNCE_MS);

		expect(env.calls).toEqual(["delete n.md"]);
	});

	it("rename hands a waiting modification over to the new path", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		const note = env.add("old.md");
		env.changed(note);

		env.files.delete("old.md");
		const renamed = env.add("new.md");
		env.vault("rename", renamed, "old.md");
		await settle();
		expect(env.calls).toEqual(["rename old.md -> new.md"]);

		await wait(SYNC_DEBOUNCE_MS);
		expect(env.calls).toEqual([
			"rename old.md -> new.md",
			"batch start",
			"modify new.md",
			"batch end",
		]);
	});

	it("rename of a note with nothing waiting does not schedule a modification", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		env.files.delete("old.md");
		const renamed = env.add("new.md");

		env.vault("rename", renamed, "old.md");
		await wait(SYNC_DEBOUNCE_MS);

		expect(env.calls).toEqual(["rename old.md -> new.md"]);
	});
});

describe("before the orchestrator exists", () => {
	it("holds create, rename and delete, and runs them in order once it is attached", async () => {
		const env = makeEnv();
		const a = env.add("a.md");
		const b = env.add("b.md");
		const c = env.add("c.md");

		env.vault("create", a);
		env.vault("rename", b, "old-b.md");
		env.vault("delete", c);
		await settle();
		expect(env.calls).toEqual([]);

		env.listener.attach(env.orchestrator as never);
		await settle();

		expect(env.calls).toEqual(["create a.md", "rename old-b.md -> b.md", "delete c.md"]);
	});

	it("holds a change reported while the tree is being built, and syncs it after the attach", async () => {
		const env = makeEnv();
		const note = env.add("edited-while-closed.md");

		env.changed(note);
		await wait(SYNC_DEBOUNCE_MS * 3);
		expect(env.calls).toEqual([]);

		env.listener.attach(env.orchestrator as never);
		await settle();

		expect(env.calls).toEqual(["batch start", "modify edited-while-closed.md", "batch end"]);
	});

	it("dispose before the attach drops everything and leaves nothing pending", async () => {
		const env = makeEnv();
		env.vault("create", env.add("a.md"));
		env.changed(env.add("b.md"));

		env.listener.dispose();
		await wait(SYNC_DEBOUNCE_MS * 3);

		expect(env.calls).toEqual([]);
		expect(vi.getTimerCount()).toBe(0);
	});
});

describe("dispose", () => {
	it("clears waiting modifications and leaves no timer", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		env.changed(env.add("n.md"));
		expect(vi.getTimerCount()).toBe(1);

		env.listener.dispose();

		expect(vi.getTimerCount()).toBe(0);
		await wait(SYNC_DEBOUNCE_MS * 3);
		expect(env.calls).toEqual([]);
	});

	it("events that still arrive afterwards do nothing", async () => {
		const env = makeEnv();
		env.listener.attach(env.orchestrator as never);
		env.listener.dispose();

		env.vault("create", env.add("a.md"));
		env.changed(env.add("b.md"));
		await wait(SYNC_DEBOUNCE_MS * 3);

		expect(env.calls).toEqual([]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("an attach after dispose is ignored", async () => {
		const env = makeEnv();
		env.listener.dispose();
		env.listener.attach(env.orchestrator as never);
		env.vault("create", env.add("a.md"));
		await settle();

		expect(env.calls).toEqual([]);
	});
});

describe("errors", () => {
	it("a handler that rejects is logged and does not become an unhandled rejection", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const env = makeEnv();
		env.orchestrator.syncExternalFileCreation.mockRejectedValueOnce(new Error("boom"));
		env.listener.attach(env.orchestrator as never);

		env.vault("create", env.add("a.md"));
		await settle();
		env.vault("create", env.add("b.md"));
		await settle();

		expect(error).toHaveBeenCalled();
		expect(env.calls).toEqual(["create b.md"]);
		error.mockRestore();
	});

	it("a note that fails does not skip the other notes of the same batch", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const env = makeEnv();
		env.orchestrator.syncExternalFileModify.mockRejectedValueOnce(new Error("boom"));
		env.listener.attach(env.orchestrator as never);

		env.changed(env.add("a.md"));
		env.changed(env.add("b.md"));
		await wait(SYNC_DEBOUNCE_MS);

		expect(env.orchestrator.syncExternalFileModify).toHaveBeenCalledTimes(2);
		expect(env.calls).toEqual(["batch start", "modify b.md", "batch end"]);
		error.mockRestore();
	});

	it("a failing modification does not stop the next one", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const env = makeEnv();
		env.orchestrator.syncExternalFileModify.mockRejectedValueOnce(new Error("boom"));
		env.listener.attach(env.orchestrator as never);

		env.changed(env.add("a.md"));
		await wait(SYNC_DEBOUNCE_MS);
		env.changed(env.add("b.md"));
		await wait(SYNC_DEBOUNCE_MS);

		expect(env.orchestrator.syncExternalFileModify).toHaveBeenCalledTimes(2);
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});
});
