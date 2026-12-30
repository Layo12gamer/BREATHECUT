import { build } from 'esbuild';
import path from 'node:path';

const root = process.cwd();

async function run() {
  await Promise.all([
    build({
      entryPoints: [path.join(root, 'electron/main/index.ts')],
      outfile: path.join(root, 'dist-electron/main/index.cjs'),
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node20',
      external: ['electron'],
    }),
    build({
      entryPoints: [path.join(root, 'electron/preload/index.ts')],
      outfile: path.join(root, 'dist-electron/preload/index.cjs'),
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node20',
      external: ['electron'],
    }),
  ]);
  console.log('Electron CommonJS main and preload bundles built in dist-electron/.');
}

run().catch((err) => {
  console.error('Failed to build Electron bundles:', err);
  process.exit(1);
});
