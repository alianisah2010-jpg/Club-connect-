import test from 'node:test';
import assert from 'node:assert/strict';
import discover, { config } from '../netlify/functions/discover.mjs';
import { rank } from '../lib/matching.mjs';
import { official, supported, opportunities } from '../lib/opportunities.mjs';
import { embed } from '../lib/openai.mjs';

const answers = ['Painting', 'Math', 'Prototypes', 'Sketching', 'Groups'];
const profile = {
  summary: 'You enjoy making things.',
  explicitInterests: ['Painting'],
  inferredInterests: ['Design'],
  connections: [
    { title: 'Patterns', explanation: 'Try drawing tessellations.' },
  ],
};
const token = 'Bearer fictional-test-session';
const email = 'fictional@example.invalid'.replace(
  'example.invalid',
  'overlake.org',
);
const user = { id: 'fixture', email, email_confirmed_at: '2026-01-01' };
const request = (
  body,
  auth = token,
  method = 'POST',
  type = 'application/json',
) =>
  discover(
    new Request('https://example.invalid/discover', {
      method,
      headers: { authorization: auth, 'content-type': type },
      body: method === 'GET' ? undefined : JSON.stringify(body),
    }),
  );
const completion = (text, annotations = []) =>
  Response.json({
    status: 'completed',
    output: [
      {
        type: 'message',
        content: [{ type: 'output_text', text, annotations }],
      },
    ],
  });
let calls, provider;
test.beforeEach(() => {
  delete process.env.CONTEXT;
  Object.assign(process.env, {
    DISCOVERY_APPROVED: 'true',
    SUPABASE_URL: 'https://fictional.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'mock',
    OPENAI_API_KEY: 'mock',
  });
  calls = [];
  provider = () => {
    throw Error('unexpected provider request');
  };
  globalThis.fetch = async (url, options) => {
    calls.push(url);
    if (url.endsWith('/user')) return Response.json(user);
    return provider(url, options);
  };
});

test('approval and configuration fail closed', async () => {
  delete process.env.DISCOVERY_APPROVED;
  assert.equal((await request({ action: 'send', email })).status, 503);
  process.env.DISCOVERY_APPROVED = 'true';
  delete process.env.OPENAI_API_KEY;
  assert.equal((await request({ action: 'profile', answers })).status, 503);
  assert.deepEqual(calls, []);
});
test('requires JSON POST and bounds body size', async () => {
  assert.equal((await request({}, token, 'GET')).status, 405);
  assert.equal((await request({}, token, 'POST', 'text/plain')).status, 415);
  assert.equal((await request({ x: 'a'.repeat(25000) })).status, 413);
  assert.equal((await request(null)).status, 400);
});
test('OTP only for school accounts, no auto-signup or refresh token return', async () => {
  assert.equal(
    (await request({ action: 'send', email: 'x@overlake.org.invalid' })).status,
    400,
  );
  assert.equal(
    (await request({ action: 'verify', email, code: 'abc' })).status,
    400,
  );
  assert.equal(calls.length, 0);
  provider = (url, options) => {
    const body = JSON.parse(options.body);
    if (url.endsWith('/otp')) {
      assert.deepEqual(body, { email, create_user: false });
      return Response.json({});
    }
    assert.deepEqual(body, { email, token: '123456', type: 'email' });
    return Response.json({ access_token: 'mock', refresh_token: 'unused' });
  };
  assert.equal((await request({ action: 'send', email })).status, 200);
  assert.deepEqual(
    await (await request({ action: 'verify', email, code: '123456' })).json(),
    { token: 'mock' },
  );
});
test('missing, revoked, unconfirmed and off-domain accounts cannot call AI', async () => {
  const body = { action: 'profile', answers };
  assert.equal((await request(body, '')).status, 401);
  for (const result of [
    new Response('', { status: 401 }),
    Response.json({ ...user, email_confirmed_at: null }),
    Response.json({ ...user, email: 'x@example.org' }),
  ]) {
    globalThis.fetch = async (url) => {
      assert.ok(url.endsWith('/user'));
      return result;
    };
    assert.equal((await request(body)).status, 401);
  }
});
test('validates count, contact information, lengths and label types', async () => {
  globalThis.fetch = async () => Response.json({ ...user, id: 'validation' });
  for (const bad of [
    [],
    [...answers, 'more'],
    [{}, ...answers.slice(1)],
    ['a@b.com', ...answers.slice(1)],
    ['a'.repeat(1001), ...answers.slice(1)],
  ]) {
    assert.equal(
      (await request({ action: 'profile', answers: bad })).status,
      400,
    );
  }
  assert.equal(
    (await request({ action: 'match', interests: [42] })).status,
    400,
  );
});
test('structured profile excludes identity and disables storage', async () => {
  provider = (url, options) => {
    assert.ok(url.endsWith('/responses'));
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    assert.deepEqual(JSON.parse(body.input), answers);
    return completion(JSON.stringify(profile));
  };
  const result = await request({ action: 'profile', answers, email });
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await result.json(), profile);
});
test('rejects invalid AI output without echoing provider failures', async () => {
  provider = () => completion('{"summary":"private failure"}');
  const result = await request({ action: 'profile', answers });
  assert.equal(result.status, 502);
  assert.doesNotMatch(await result.text(), /private failure/);
});
test('limits repeated account requests and configures Netlify edge protection', async () => {
  assert.ok(config.rateLimit.aggregateBy.includes('ip'));
  globalThis.fetch = async () => Response.json({ ...user, id: 'rate' });
  for (let i = 0; i < 6; i++) assert.equal((await request({})).status, 400);
  assert.equal((await request({})).status, 429);
});
const directory = [
  { name: 'Fixture A', description: 'Painting' },
  { name: 'Fixture B', description: 'Sketching' },
  { name: 'Fixture C', description: 'Running' },
];
test('hybrid ranking includes semantic neighbors and omits unrelated entries', async () => {
  const result = await rank(['Painting'], directory, async () => [
    [1, 0],
    [1, 0],
    [0.9, 0.2],
    [0, 1],
  ]);
  assert.deepEqual(
    result.matches.map((c) => c.name),
    ['Fixture A', 'Fixture B'],
  );
  assert.equal(result.weak, false);
  assert.match(result.matches[1].reason, /Painting/);
});
test('embedding index order and float format', async () => {
  provider = (url, opts) => {
    assert.equal(JSON.parse(opts.body).encoding_format, 'float');
    return Response.json({
      data: [
        { index: 1, embedding: [2] },
        { index: 0, embedding: [1] },
      ],
    });
  };
  assert.deepEqual(await embed(['a', 'b']), [[1], [2]]);
});
test('bad vector data falls back to keywords and empty directories stay empty', async () => {
  const result = await rank(['Painting'], directory, async () => [
    [0],
    [1],
    [2],
    [3],
  ]);
  assert.equal(result.degraded, true);
  assert.equal(result.matches.length, 1);
  assert.equal((await rank(['Painting'], [], embed)).weak, true);
  assert.deepEqual(calls, []);
});
const url = 'https://www.seattle.gov/fictional-fixture';
const item = {
  name: 'Test fixture',
  eligibility: 'High school students',
  location: 'Seattle',
  activity: 'Practice painting landscapes',
  cost: 'Free',
  deadline: '',
};
const page = Object.values(item).join(' ');
test('rejects untrusted URLs and unsubstantiated details', () => {
  for (const bad of [
    'http://www.seattle.gov/test',
    'https://www.seattle.gov.example.com/test',
    'https://localhost/test',
    url + '?a=b',
    'https://www.seattle.gov@evil.invalid/test',
  ])
    assert.equal(official(bad), false);
  assert.ok(supported(item, page));
  assert.ok(
    !supported({ ...item, deadline: 'May 1, 2020' }, page + ' May 1, 2020'),
  );
  assert.ok(
    !supported(
      { ...item, name: 'Registration closed' },
      page + ' Registration closed',
    ),
  );
  assert.ok(!supported({ ...item, cost: '$8' }, page));
  assert.ok(!supported({ ...item, eligibility: 'Adults' }, page + ' Adults'));
});
test('live lookup logic uses only broad topics and corroborates cited page', async () => {
  provider = (endpoint, options) => {
    if (endpoint === url) {
      assert.equal(options.redirect, 'error');
      return new Response(page, { headers: { 'content-type': 'text/html' } });
    }
    const body = JSON.parse(options.body);
    if (body.model === 'text-embedding-3-small')
      return Response.json({
        data: body.input.map((_, index) => ({ index, embedding: [1, 0] })),
      });
    if (body.tools) {
      assert.doesNotMatch(body.input, /fictional label/);
      return completion('citation', [{ type: 'url_citation', url }]);
    }
    return completion(JSON.stringify(item));
  };
  const results = await opportunities(['Painting fictional label']);
  assert.equal(results[0].url, url);
  assert.equal(results[0].cost, 'Free');
});
test('empty club directory handles search failure', async () => {
  provider = () => new Response('', { status: 503 });
  const result = await request({ action: 'match', interests: ['Painting'] });
  const data = await result.json();
  assert.deepEqual(data.matches, []);
  assert.equal(data.unavailable, true);
});

test('sensitive assertions and contact data in generated profiles fail closed', async () => {
  for (const summary of ['You have ADHD.', 'Contact a@example.invalid']) {
    provider = () => completion(JSON.stringify({ ...profile, summary }));
    assert.equal((await request({ action: 'profile', answers })).status, 502);
  }
});
test('a valid citation alone cannot establish program details', async () => {
  provider = (endpoint, opts) => {
    if (endpoint === url)
      return new Response('<p>Unrelated listing</p>', {
        headers: { 'content-type': 'text/html' },
      });
    const body = JSON.parse(opts.body);
    return body.tools
      ? completion('citation', [{ type: 'url_citation', url }])
      : completion(JSON.stringify(item));
  };
  assert.deepEqual(await opportunities(['Painting']), []);
});
test('semantic match below strong threshold still permits local search', async () => {
  const result = await rank(['Design'], directory.slice(0, 1), async () => [
    [1, 0],
    [0.6, 0.8],
  ]);
  assert.equal(result.weak, true);
  assert.equal(result.matches.length, 1);
});

test('mixed interests use fixed search terms and deduplicate corroborated listings', async () => {
  let prompt;
  provider = (endpoint, options) => {
    if (endpoint.startsWith(url))
      return new Response(page, { headers: { 'content-type': 'text/html' } });
    const body = JSON.parse(options.body);
    if (body.tools) {
      prompt = body.input;
      return completion('sources', [url, url + '-alias'].map((url) => ({
        type: 'url_citation', url,
      })));
    }
    if (body.model === 'text-embedding-3-small')
      return Response.json({
        data: body.input.map((_, index) => ({ index, embedding: [1, 0] })),
      });
    return completion(JSON.stringify(item));
  };
  const results = await opportunities(['Robotics private text', 'Painting']);
  assert.match(prompt, /science and technology/);
  assert.match(prompt, /arts and writing/);
  assert.doesNotMatch(prompt, /private text/);
  assert.equal(results.length, 1);
  assert.match(results[0].reason, /Painting/);
  assert.equal(supported(item, page + ' Registration has closed.'), false);
});

test('one strong club match cannot mask an uncovered interest', async () => {
  const vectors = async () => [[1, 0], [0, 1], [1, 0]];
  const selections = ['Painting', 'Robotics'];
  const club = { name: 'Painting' };
  assert.equal((await rank(selections, [club], vectors)).weak, true);
  club.description = 'Robotics';
  assert.equal((await rank(selections, [club], vectors)).weak, false);
});
