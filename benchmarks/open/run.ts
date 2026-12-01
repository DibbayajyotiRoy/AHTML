/**
 * Open benchmark entry point.   npm run benchmark:open [-- --llm] [-- --runs 3] [-- --fixtures a,b] [-- --out dir] [-- --date YYYY-MM-DD]
 * Default mode is fully deterministic and offline. See docs/benchmark.md.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { _setTelemetryTransport } from '@ahtmljs/schema';
import { runDeterministic } from './lib/deterministic.js';
import { runLlm } from './lib/llm.js';
import { renderDeterministic, renderLlm } from './lib/report.js';

// The benchmark must not phone home: swallow the library's anonymous usage counters.
_setTelemetryTransport(() => {});

const argv = process.argv.slice(2);
const flag = (n: string) => argv.includes(`--${n}`);
const val = (n: string) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const date = val('date') ?? new Date().toISOString().slice(0, 10);
const outDir = (val('out') ?? fileURLToPath(new URL('./results', import.meta.url))).replace(/\/$/, '');
const only = val('fixtures')?.split(',');
mkdirSync(outDir, { recursive: true });

const det = await runDeterministic(only);
const md = renderDeterministic(det);
writeFileSync(`${outDir}/${date}.json`, JSON.stringify(det, null, 2) + '\n');
writeFileSync(`${outDir}/${date}.md`, `## AHTML open benchmark: deterministic results (${date})\n\n${md}\n`);
process.stdout.write(md + '\n');
process.stderr.write(`\nwrote ${outDir}/${date}.json and ${date}.md\n`);

if (flag('llm')) {
  const llm = await runLlm({ runs: Number(val('runs') ?? 1), fixtures: only, log: (s) => process.stderr.write(s + '\n') });
  for (const r of llm) {
    const tag = `${date}.llm.${r.meta.provider}`;
    writeFileSync(`${outDir}/${tag}.json`, JSON.stringify(r, null, 2) + '\n');
    writeFileSync(`${outDir}/${tag}.md`, `## AHTML open benchmark: LLM results (${date})\n\n${renderLlm(r)}\n`);
    process.stdout.write('\n' + renderLlm(r) + '\n');
    process.stderr.write(`wrote ${outDir}/${tag}.json and .md\n`);
  }
}
