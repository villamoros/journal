import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const paths = process.argv.slice(2);
if (!paths.length) throw new Error("Pass saved journal probe JSON files or a directory of downloaded artifacts.");
const files = (await Promise.all(paths.map(async (path) => {
  if (!(await stat(path)).isDirectory()) return [path];
  const entries = await readdir(path, { withFileTypes: true, recursive: true });
  return entries.filter((entry) => entry.isFile() && entry.name === "journal-probe.json")
    .map((entry) => join(entry.parentPath, entry.name));
}))).flat();
const since = Date.now() - 30 * 86_400_000;
const reports = new Map();
for (const file of files) {
  const report = JSON.parse(await readFile(file, "utf8"));
  const time = Date.parse(report.checkedAt);
  if (time >= since && time <= Date.now()) reports.set(report.checkedAt, report);
}
if (!reports.size) throw new Error("No probe reports were collected in the last 30 days.");

const byRoute = new Map();
const ordered = Array.from(reports.values()).sort((a, b) => Date.parse(a.checkedAt) - Date.parse(b.checkedAt));
for (const { results } of ordered) {
  for (const { label, attempts } of results) {
    const samples = byRoute.get(label) ?? { count: 0, failures: 0, recovered: 0, durations: [], latestAgeHours: null };
    samples.count++;
    const first = attempts[0];
    if (first.failure) {
      samples.failures++;
      if (!attempts.at(-1).failure) samples.recovered++;
    } else {
      samples.durations.push(first.durationMs);
    }
    const ageHours = attempts.at(-1).ageHours;
    if (typeof ageHours === "number") samples.latestAgeHours = ageHours;
    byRoute.set(label, samples);
  }
}

const summary = Array.from(byRoute, ([route, { count, failures, recovered, durations, latestAgeHours }]) => {
  durations.sort((a, b) => a - b);
  const availability = Math.round(10_000 * (count - failures) / count) / 100;
  return { route, samples: count, availability, p95Ms: durations[Math.ceil(0.95 * durations.length) - 1] ?? null,
    recoveredOnRetry: recovered, latestAgeHours };
});
console.log(JSON.stringify({ firstSample: ordered[0].checkedAt, lastSample: ordered.at(-1).checkedAt, summary }, null, 2));
