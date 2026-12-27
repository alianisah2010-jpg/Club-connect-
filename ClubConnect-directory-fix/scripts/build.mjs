import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const out = '.site';
await mkdir(out, { recursive: true });
const bundle = await build({
  entryPoints: ['demo/ui.mjs'],
  bundle: true,
  write: false,
  format: 'iife',
  legalComments: 'inline',
  minify: true,
});
const js = bundle.outputFiles[0].text;
const html = (await readFile('demo.html', 'utf8')).replace(/\s+\/>/g, '>');
const css = await readFile('demo/demo.css', 'utf8');
const common = await readFile('styles.css', 'utf8');
const selfContained = html
  .replace('<html lang="en">', '<html lang="en" data-offline>')
  .replace(
    '<link rel="stylesheet" href="styles.css">',
    () => '<style>' + common + css + '</style>',
  )
  .replace('<link rel="stylesheet" href="demo/demo.css">', '')
  .replace(
    '<script type="module" src="demo/ui.mjs"></script>',
    () => '<script>' + js + '</script>',
  )
  .replace(
    '<meta charset="utf-8">',
    `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${createHash('sha256').update(js).digest('base64')}'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">`,
  );
if (
  !selfContained.includes("connect-src 'none'") ||
  !selfContained.includes('<style>') ||
  !selfContained.includes('<script>') ||
  /<link |<script [^>]*src=/.test(selfContained)
)
  throw Error('Standalone demo contains a missing or external resource');
await writeFile(out + '/ClubConnect-Demo.html', selfContained);
await writeFile(out + '/demo.js', js);
await writeFile(out + '/demo.css', css);
await writeFile(
  out + '/demo.html',
  html.replace('demo/demo.css', 'demo.css').replace('demo/ui.mjs', 'demo.js'),
);
for (const file of [
  'app.js',
  'styles.css',
  'config.js',
  'clubs.json',
  '_headers',
])
  await copyFile(file, out + '/' + file);
// No registration collection in a development preview.
let main = await readFile('index.html', 'utf8');
if (process.env.CONTEXT !== 'production') {
  main = main
    .replace('<html lang="en">', '<html lang="en" data-preview>')
    .replace('data-netlify="true"', 'hidden')
    .replace(
      'Please use your Overlake school email.',
      'Registration is closed in the development preview.',
    );
  if (!main.includes('data-preview') || main.includes('data-netlify="true"'))
    throw Error('Preview controls missing');
}
await writeFile(out + '/index.html', main);

// Only non-secret Netlify metadata. Bind fallback context to this exact deploy.
await writeFile(
  'demo-build.json',
  JSON.stringify({
    id: process.env.DEPLOY_ID || '',
    stage: process.env.CONTEXT || '',
  }),
);
