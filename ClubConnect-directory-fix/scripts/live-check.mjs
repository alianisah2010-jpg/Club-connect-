import './proxy.mjs';
// Integration smoke check, strictly limited to fictional examples.
// A local fallback is useful in the demo but must never count as a passing live test.
import assert from 'node:assert/strict';
import demo from '../netlify/functions/demo.mjs';
import { official } from '../lib/opportunities.mjs';
if (!process.env.OPENAI_API_KEY) {
  console.error(
    'Live provider check blocked: OPENAI_API_KEY is not configured.',
  );
  process.exit(2);
}
process.env.CONTEXT = 'dev';
process.env.DEMO_AI_ENABLED = 'true';
async function call(payload) {
  const response = await demo(
    new Request('http://localhost/.netlify/functions/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  );
  assert.equal(response.status, 200);
  return response.json();
}
const profile = await call({ action: 'profile', story: 'observer' });
assert.match(profile.source, /OpenAI/, 'Provider profile unavailable');
console.log('Live fictional profile passed.');
const result = await call({ action: 'match', ids: ['photography', 'wildlife', 'biology'] });
assert.match(result.source, /OpenAI/, 'Provider embeddings unavailable');
console.log('Live embedding check passed.');
assert.ok(
  result.external.length,
  'No current external program could be independently corroborated.',
);
for (const entry of result.external) {
  assert.ok(
    official(entry.url) && entry.name && entry.location && entry.eligibility,
  );
  console.log(entry.name, entry.url, entry.reason);
}
