import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { MetaAdapter } from "../../io/folderMetaStore";

/** The store's adapter interface over a real directory (the fake vault's temp folder). */
export function diskAdapter(base: string): MetaAdapter {
	const abs = (p: string) => join(base, p);
	return {
		exists: (p) => Promise.resolve(existsSync(abs(p))),
		read: (p) => Promise.resolve(readFileSync(abs(p), "utf-8")),
		write: (p, d) => Promise.resolve(writeFileSync(abs(p), d, "utf-8")),
		mkdir: (p) => Promise.resolve(void mkdirSync(abs(p), { recursive: true })),
		rename: (a, b) => Promise.resolve(renameSync(abs(a), abs(b))),
		remove: (p) => Promise.resolve(rmSync(abs(p))),
		list: (p) =>
			Promise.resolve({
				files: readdirSync(abs(p)).map((n) => `${p}/${n}`),
				folders: [],
			}),
	};
}
