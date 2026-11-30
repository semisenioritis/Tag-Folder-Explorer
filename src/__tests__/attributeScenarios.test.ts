import { afterEach, describe, expect, it } from "vitest";
import { createAttrEnv, orchestratorDriver, type AttrEnv } from "./helpers/attributeHarness";
import { scenarios } from "./helpers/attributeScenarios";

// A7-03: runs the scenario table against today's Orchestrator. See attributeScenarios.ts.

let env: AttrEnv | undefined;

afterEach(() => {
	env?.dispose();
	env = undefined;
});

describe.each(scenarios)("$target $kind: $name", (scenario) => {
	it("gives the recorded outcome and state after every step", async () => {
		env = await createAttrEnv();
		const driver = orchestratorDriver(env, scenario.kind, scenario.target);
		for (const [i, step] of scenario.steps.entries()) {
			const label = `step ${i + 1} (${step.op}${step.color ? " " + step.color : ""})`;
			const outcome = await driver.run(step.op, step.color);
			expect(outcome.success, `${label}: success`).toBe(step.ok);
			if (!step.ok) expect(outcome.error, `${label}: error`).toBe(step.error);
			expect(driver.state(), `${label}: state`).toEqual(step.state);
			expect(env.flag(), `${label}: flag released`).toBe(false);
		}
	});
});
