import Papa from "papaparse";
import { table, observations, experiment, example } from "./experiment";
import "./style.css";
const el = <T extends HTMLElement>(id: string) =>
		document.getElementById(id) as T,
	sel = (id: string) => el<HTMLSelectElement>(id);
let data: ReturnType<typeof table>,
	csv = "";
function invalidate() {
	el("results").hidden = true;
	csv = "";
}
function set(text: string) {
	invalidate();
	data = table(text);
	for (const id of ["date", "target"]) {
		const s = sel(id);
		s.replaceChildren(...data.header.map((v) => new Option(v, v)));
	}
	sel("target").value = data.header.at(-1)!;
	el("features").replaceChildren();
	const legend = document.createElement("legend");
	legend.textContent = "Predictors";
	el("features").append(legend);
	for (const c of data.header) {
		const l = document.createElement("label"),
			b = document.createElement("input");
		b.type = "checkbox";
		b.value = c;
		b.checked = c !== sel("date").value && c !== sel("target").value;
		l.append(b, c);
		el("features").append(l);
	}
	el("config").hidden = false;
	el("status").textContent =
		`Loaded ${data.rows.length} rows. Check the column roles.`;
}
function guard(fn: () => void | Promise<void>) {
	return () =>
		Promise.resolve()
			.then(fn)
			.catch((e: Error) => {
				invalidate();
				el("status").textContent = e.message;
			});
}
function run() {
	const features = Array.from(
			el("features").querySelectorAll<HTMLInputElement>("input:checked"),
		).map((b) => b.value),
		r = experiment(
			observations(data, sel("date").value, sel("target").value, features),
			Number(sel("fraction").value),
		),
		rows = r.predictions;
	el("results").hidden = false;
	el("status").textContent =
		`Fit on ${r.cut} earlier records through ${r.cutoff.slice(0, 10)}. Evaluated on ${rows.length} later records.`;
	el("scores").textContent =
		`Mean absolute error: linear ${r.linearMAE.toFixed(2)} / neighbourhood ${r.localMAE.toFixed(2)} (target units).`;
	const vals = rows.flatMap((p) => [p.y, p.linear, p.local]),
		lo = Math.min(...vals),
		hi = Math.max(...vals);
	el("plot").replaceChildren();
	for (const [k, color] of [
		["y", "#1c2528"],
		["linear", "#2457b0"],
		["local", "#b8571d"],
	] as const) {
		const line = document.createElementNS(
			"http://www.w3.org/2000/svg",
			"polyline",
		);
		line.setAttribute(
			"points",
			rows
				.map(
					(p, i) =>
						`${8 + (744 * i) / Math.max(1, rows.length - 1)},${210 - (200 * (p[k] - lo)) / (hi - lo || 1)}`,
				)
				.join(" "),
		);
		line.setAttribute("stroke", color);
		line.setAttribute("fill", "none");
		line.setAttribute("stroke-width", "2.5");
		el("plot").append(line);
	}
	const columns = [
		"Time",
		...features,
		"Observed",
		"Ridge",
		"Neighbours",
		"Gap",
	];
	const ordered = [...rows].sort((a, b) => b.gap - a.gap);
	const values = ordered.map((p) => [
		p.date,
		...p.x,
		p.y,
		p.linear,
		p.local,
		p.gap,
	]);
	csv = Papa.unparse(
		{ fields: columns, data: values },
		{ escapeFormulae: true },
	);
	el("head").replaceChildren();
	el("body").replaceChildren();
	for (const [i, row] of [columns, ...values.slice(0, 8)].entries()) {
		const tr = document.createElement("tr");
		for (const v of row) {
			const cell = document.createElement(i ? "td" : "th");
			cell.textContent = typeof v === "number" ? v.toFixed(2) : v;
			tr.append(cell);
		}
		el(i ? "body" : "head").append(tr);
	}
}
el("demo").onclick = guard(() => {
	set(example());
	run();
});
el("run").onclick = guard(run);
el("config").onchange = invalidate;
el<HTMLInputElement>("file").onchange = guard(async () => {
	el("config").hidden = true;
	const f = el<HTMLInputElement>("file").files?.[0];
	if (!f) return;
	if (f.size > 2e6) throw Error("CSV must be under 2 MB.");
	set(await f.text());
});
el("export").onclick = () => {
	const a = document.createElement("a"),
		u = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
	a.href = u;
	a.download = "forkcast-predictions.csv";
	a.click();
	setTimeout(() => URL.revokeObjectURL(u), 1500);
};
