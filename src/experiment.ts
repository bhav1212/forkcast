import Papa from "papaparse";
export function table(text: string) {
	const result = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
	if (result.errors.some((e) => e.code !== "UndetectableDelimiter"))
		throw Error("Malformed CSV: check quoting and column delimiters.");
	const [header, ...rows] = result.data;
	if (
		!header ||
		header.length < 3 ||
		new Set(header).size !== header.length ||
		header.some((v) => !v.trim()) ||
		rows.some((r) => r.length !== header.length)
	)
		throw Error("Provide unique timestamp, target and feature columns.");
	if (rows.length < 20 || rows.length > 3000)
		throw Error("Use 20–3,000 observations.");
	return { header, rows };
}
export type Row = { date: string; x: number[]; y: number };
export function observations(
	data: ReturnType<typeof table>,
	date: string,
	target: string,
	features: string[],
): Row[] {
	if (
		!features.length ||
		features.length > 6 ||
		new Set([date, target, ...features]).size !== features.length + 2
	)
		throw Error(
			"Choose a distinct time column, target and 1–6 numeric predictors.",
		);
	const ids = [date, target, ...features].map((c) => data.header.indexOf(c));
	if (ids.includes(-1)) throw Error("Unknown column.");
	const result = data.rows
		.map((r, i) => {
			const stamp = r[ids[0]],
				ms = Date.parse(stamp);
			if (!/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(stamp) || !Number.isFinite(ms))
				throw Error(`Invalid ISO time in record ${i + 1}.`);
			const numbers = ids.slice(1).map((j) => {
				const v = Number(r[j]);
				if (!r[j].trim() || !Number.isFinite(v))
					throw Error(
						`Record ${i + 1}: missing or non-numeric ${data.header[j]}.`,
					);
				return v;
			});
			return {
				date: new Date(ms).toISOString(),
				y: numbers[0],
				x: numbers.slice(1),
			};
		})
		.sort((a, b) => a.date.localeCompare(b.date));
	if (new Set(result.map((r) => r.date)).size !== result.length)
		throw Error("Use one observation per timestamp.");
	return result;
}
const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
function solve(a: number[][], b: number[]) {
	const n = b.length,
		M = a.map((r, i) => [...r, b[i]]);
	for (let i = 0; i < n; i++) {
		let p = i;
		for (let j = i + 1; j < n; j++)
			if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
		[M[i], M[p]] = [M[p], M[i]];
		const div = M[i][i];
		if (Math.abs(div) < 1e-12)
			throw Error("Unstable fit: rescale or remove an extreme column.");
		for (let k = i; k <= n; k++) M[i][k] /= div;
		for (let j = 0; j < n; j++) {
			if (j === i) continue;
			const f = M[j][i];
			for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k];
		}
	}
	return M.map((r) => r[n]);
}
export function experiment(rows: Row[], fraction = 0.75) {
	if (rows.length < 20 || fraction < 0.5 || fraction > 0.9)
		throw Error("Need at least 20 rows and 50–90% training data.");
	const cut = Math.floor(rows.length * fraction),
		train = rows.slice(0, cut),
		held = rows.slice(cut),
		d = train[0].x.length;
	const mu = Array.from({ length: d }, (_, j) =>
			mean(train.map((r) => r.x[j])),
		),
		sd = mu.map(
			(u, j) => Math.sqrt(mean(train.map((r) => (r.x[j] - u) ** 2))) || 1,
		);
	const scale = (x: number[]) => x.map((v, j) => (v - mu[j]) / sd[j]);
	const X = train.map((r) => [1, ...scale(r.x)]),
		gram = Array.from({ length: d + 1 }, (_, j) =>
			Array.from(
				{ length: d + 1 },
				(_, k) =>
					X.reduce((a, r) => a + r[j] * r[k], 0) + (j === k && j > 0 ? 1 : 0),
			),
		),
		beta = solve(
			gram,
			Array.from({ length: d + 1 }, (_, j) =>
				X.reduce((s, r, i) => s + r[j] * train[i].y, 0),
			),
		);
	const predictions = held.map((r) => {
		const z = scale(r.x),
			linear = beta[0] + z.reduce((s, v, j) => s + v * beta[j + 1], 0),
			neighbors = X.map((t, i) => ({
				i,
				dist: z.reduce((s, v, j) => s + (v - t[j + 1]) ** 2, 0),
			}))
				.sort((a, b) => a.dist - b.dist)
				.slice(0, 5),
			weights = neighbors.map((n) => 1 / (0.01 + Math.sqrt(n.dist))),
			local =
				neighbors.reduce((s, n, j) => s + weights[j] * train[n.i].y, 0) /
				weights.reduce((a, b) => a + b, 0);
		if (![linear, local].every(Number.isFinite))
			throw Error(
				"Fit overflowed: check the magnitude of your numeric inputs.",
			);
		return { ...r, linear, local, gap: Math.abs(linear - local) };
	});
	return {
		cut,
		predictions,
		linearMAE: mean(predictions.map((r) => Math.abs(r.linear - r.y))),
		localMAE: mean(predictions.map((r) => Math.abs(r.local - r.y))),
		cutoff: train.at(-1)!.date,
	};
}
export function example() {
	return (
		"date,temperature,occupied,demand\n" +
		Array.from({ length: 90 }, (_, i) => {
			const t = 10 + 12 * Math.sin(i / 9) + i * 0.09,
				o = i % 7 < 5 ? 1 : 0;
			return `${new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10)},${t.toFixed(2)},${o},${(110 + o * 12 + Math.max(0, 11 - t) * 4 + Math.max(0, t - 18) ** 2 * 0.6 + Math.sin(i) * 2).toFixed(2)}`;
		}).join("\n")
	);
}
