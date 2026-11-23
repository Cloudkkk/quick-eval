import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const outFile = path.join(rootDir, 'index.html');

const jsResult = await build({
  entryPoints: [path.join(rootDir, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
});

const bundleCode = jsResult.outputFiles[0].text;
const cssCode = fs.readFileSync(path.join(rootDir, 'src/ui/styles.css'), 'utf8');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <title>PLANET COIL! — 3D Comic Planet Snake</title>
  <style>${cssCode}</style>
</head>
<body>
  <div id="app"></div>
  <script>${bundleCode}</script>
</body>
</html>
`;

fs.writeFileSync(outFile, html, 'utf8');
const stats = fs.statSync(outFile);
console.log(`Built ${outFile} (${(stats.size / 1024).toFixed(1)} KB)`);
