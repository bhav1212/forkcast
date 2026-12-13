import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("custom column names yield downloadable out-of-sample results", async ({
	page,
}, info) => {
	await page.goto("/");
	const text =
		"stamp,load,outcome\n" +
		Array.from(
			{ length: 28 },
			(_, i) => `2026-02-${String(i + 1).padStart(2, "0")},${i},${i * i}`,
		).join("\n");
	await page
		.locator("#file")
		.setInputFiles({
			name: "own.csv",
			mimeType: "text/csv",
			buffer: Buffer.from(text),
		});
	await page.locator("#run").click();
	await expect(page.locator("#body tr")).toHaveCount(7);
	const dl = page.waitForEvent("download");
	await page.locator("#export").click();
	const f = info.outputPath("model.csv");
	await (await dl).saveAs(f);
	expect((await readFile(f, "utf8")).split("\n")).toHaveLength(8);
});
