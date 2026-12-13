import { it, expect } from "vitest";
import { table, observations, experiment, example } from "../src/experiment";
it("holds later timestamps out of both fits and returns observed scenarios", () => {
	const r = observations(table(example()), "date", "demand", [
			"temperature",
			"occupied",
		]),
		a = experiment(r);
	const changed = r.map((v, i) => (i >= a.cut ? { ...v, y: v.y + 10000 } : v)),
		b = experiment(changed);
	expect(b.predictions.map((p) => p.linear)).toEqual(
		a.predictions.map((p) => p.linear),
	);
	expect(b.predictions.map((p) => p.local)).toEqual(
		a.predictions.map((p) => p.local),
	);
	expect(b.linearMAE).toBeGreaterThan(9000);
	expect(a.predictions[0].x).toEqual(r[a.cut].x);
});
it("rejects leakage and missing numeric cells", () => {
	const t = table(example());
	expect(() => observations(t, "date", "demand", ["demand"])).toThrow(
		/distinct/,
	);
	t.rows[0][1] = "";
	expect(() => observations(t, "date", "demand", ["temperature"])).toThrow(
		/missing/,
	);
});
