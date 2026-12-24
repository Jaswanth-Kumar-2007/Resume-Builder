// Bundles generate-resume.jsx (JSX + app modules) with rolldown and runs it in Node.
import { rolldown } from 'rolldown';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'scripts', '.generate-resume.bundle.mjs');
const b = await rolldown({ input: path.join(root, 'scripts/generate-resume.jsx'), platform: 'node',
  external: [/^node:/, /^@react-pdf/, /^react($|\/)/], transform: { jsx: { runtime: 'automatic' } } });
await b.write({ file: out, format: 'esm' });
const r = spawnSync(process.execPath, [out, root, path.join(root, '..', 'Jaswanth_Kumar_Resume.pdf')], { stdio: 'inherit' });
process.exit(r.status ?? 1);
