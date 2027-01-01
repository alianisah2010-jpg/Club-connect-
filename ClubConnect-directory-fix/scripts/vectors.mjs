// Regenerate only the vocabulary needed by the local demo, with wink-embeddings-sg-100d 1.1.0.
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { interests, stories, projects, leads } from '../demo/data.mjs';
const require = createRequire(import.meta.url);
const name = 'wink-embeddings-sg-100d';
const { vectors, dimensions } = require(name);
const terms = [
  ...Object.values(interests),
  ...Object.values(stories).flatMap((s) => s.answers),
  ...[...projects, ...leads].map((x) => x.terms),
];
const words = [
  ...new Set(
    terms
      .join(' ')
      .toLowerCase()
      .match(/[a-z]+/g),
  ),
].sort();
const selected = Object.fromEntries(
  words
    .filter((w) => vectors[w])
    .map((w) => [
      w,
      vectors[w].slice(0, dimensions).map((v) => Math.round(v * 10000)),
    ]),
);
const dir = dirname(require.resolve(name));
const license = ['LICENSE', 'ACKNOWLEDGEMENT.md']
  .map((f) => readFileSync(dir + '/' + f, 'utf8'))
  .join('\n');
writeFileSync(
  new URL('../demo/vectors.mjs', import.meta.url),
  '/*! wink-embeddings-sg-100d 1.1.0\n' +
    license +
    '\n*/\nexport default ' +
    JSON.stringify(selected) +
    ';\n',
);
console.log(
  'Vocabulary',
  Object.keys(selected).length,
  'missing',
  Object.keys(interests).filter((k) => !selected[k]),
);
