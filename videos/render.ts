// usage: node --import tsx? no: run with bun. bun render.ts still <comp> <outdir> f1 f2 ... | bun render.ts video <comp> <out.mp4>
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
const [mode, comp, out, ...rest] = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const c = await selectComposition({ serveUrl, id: comp });
if (mode === 'still') {
  fs.mkdirSync(out, { recursive: true });
  for (const f of rest) await renderStill({ serveUrl, composition: c, frame: Number(f), output: path.join(out, `${comp}-${String(f).padStart(5, '0')}.png`) });
} else {
  await renderMedia({ serveUrl, composition: c, codec: 'h264', crf: 14, pixelFormat: 'yuv420p', muted: true, outputLocation: out, concurrency: 8, onProgress: (p) => process.stdout.write(`\r${(p.progress * 100).toFixed(0)}%`) });
}
