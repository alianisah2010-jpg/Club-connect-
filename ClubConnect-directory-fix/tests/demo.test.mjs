import test from 'node:test';
import assert from 'node:assert/strict';
import demo, { config, resolveStage } from '../netlify/functions/demo.mjs';
import feed from '../netlify/functions/clubs.js';
import { stories, interests } from '../demo/data.mjs';
import { matchDemo, localProfile } from '../demo/engine.mjs';
import { supported } from '../lib/opportunities.mjs';

const profile = { action: 'profile', story: 'maker' };
const request = (data, headers = {}, query = '') =>
  new Request('https://example.invalid/.netlify/functions/demo' + query, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(data),
  });
test.beforeEach(() => {
  process.env.CONTEXT = 'dev';
  delete process.env.DEMO_AI_ENABLED;
  delete process.env.OPENAI_API_KEY;
  globalThis.fetch = async () => {
    throw Error('Unexpected live traffic');
  };
});
test('production and unknown contexts cannot enable development API', async () => {
  assert.ok(config.rateLimit.windowLimit <= 12);
  assert.equal(
    (await demo(request(profile), { deploy: { context: 'production' } }))
      .status,
    404,
  );
  delete process.env.CONTEXT;
  assert.equal((await demo(request(profile))).status, 404);
});
test('only exact story and label choices are accepted, even with provider enabled', async () => {
  let called = false;
  process.env.DEMO_AI_ENABLED = 'true';
  process.env.OPENAI_API_KEY = 'fixture';
  globalThis.fetch = async () => {
    called = true;
    throw Error();
  };
  for (const body of [
    { ...profile, answers: ['personal response'] },
    { ...profile, story: 'constructor' },
    { ...profile, story: '__proto__' },
    { ...profile, story: 42 },
    null,
    [],
    { action: 'match', ids: ['my private answer'] },
    { action: 'match', ids: ['biology', 'biology'] },
    { action: 'match', ids: ['biology'], email: 'name@example.invalid' },
    { action: 'match', ids: Array(9).fill('music') },
    { action: 'match', ids: [{ id: 'music' }] },
    { action: 'match', ids: [] },
  ])
    assert.equal((await demo(request(body))).status, 400);
  assert.equal(
    (await demo(request(profile, { Authorization: 'Bearer fictional' })))
      .status,
    400,
  );
  assert.equal((await demo(request(profile, {}, '?answers=bad'))).status, 400);
  assert.equal(
    (await demo(request(profile, { 'sec-fetch-site': 'cross-site' }))).status,
    403,
  );
  assert.equal((await demo(request('x'.repeat(513)))).status, 413);
  assert.equal(called, false);
});
test('every fictional profile can be generated without a login or live service', async () => {
  for (const story of Object.keys(stories)) {
    const response = await demo(request({ action: 'profile', story }));
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result, {
      ...localProfile(story),
      fallback: 'configuration',
    });
    assert.ok(result.stated.length >= 3);
    assert.ok(result.adjacent.every((x) => !result.stated.includes(x)));
  }
});
test('actual local vectors find a semantic-only project for poetry', async () => {
  const result = await matchDemo(['poetry']);
  assert.equal(result.projects[0].name, 'Stage a short play');
  assert.equal(result.projects[0].keyword, false);
  assert.ok(result.projects[0].score > 0.4);
});
test('every selectable interest has a lead and a working hybrid scorer', async () => {
  for (const id of Object.keys(interests)) {
    const result = await matchDemo([id]);
    assert.match(result.source, /embeddings/);
    assert.ok(result.suggestions.length, id);
  }
});
test('no school matches or invented programs for the fictional nature profile', async () => {
  const result = await (
    await demo(
      request({ action: 'match', ids: localProfile('observer').stated }),
    )
  ).json();
  assert.equal(result.weak, true);
  assert.deepEqual(result.projects, []);
  assert.deepEqual(result.school, []);
  assert.deepEqual(result.external, []);
  assert.deepEqual(result.suggestions.map((l) => l.city).sort(), [
    'Bellevue',
    'Redmond',
    'Seattle',
  ]);
});
test('development AI profile uses only fixed answers and caches the public sample', async () => {
  process.env.DEMO_AI_ENABLED = 'true';
  process.env.OPENAI_API_KEY = 'fixture';
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push(JSON.parse(init.body));
    return Response.json({
      status: 'completed',
      output: [
        {
          type: 'message',
          content: [
            {
              type: 'output_text',
              text: JSON.stringify({
                stated: ['drawing'],
                adjacent: ['animation'],
                summary: 'Draw.',
                connection: 'Animate a sketch.',
              }),
            },
          ],
        },
      ],
    });
  };
  for (let i = 0; i < 2; i++) {
    const result = await (await demo(request(profile))).json();
    assert.match(result.source, /OpenAI/);
  }
  assert.equal(seen.length, 1);
  assert.equal(seen[0].store, false);
  assert.deepEqual(JSON.parse(seen[0].input), stories.maker.answers);
});
test('provider failure recovers with local word vectors and no invented listings', async () => {
  process.env.DEMO_AI_ENABLED = 'true';
  process.env.OPENAI_API_KEY = 'fixture';
  globalThis.fetch = async () => new Response('failure', { status: 503 });
  const result = await (
    await demo(request({ action: 'match', ids: ['poetry'] }))
  ).json();
  assert.match(result.source, /local word/);
  assert.equal(result.projects[0].keyword, false);
  assert.deepEqual(result.external, []);
});
test('club feed redacts extra columns and refuses non-Google redirects', async () => {
  const req = new Request('https://example.invalid/clubs');
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(null, {
      status: 302,
      headers: { location: 'https://example.invalid/other' },
    });
  };
  assert.equal((await feed(req)).status, 502);
  assert.equal(calls, 1);
  globalThis.fetch = async (url) =>
    new Response(
      url.searchParams.get('callback') +
        '(' +
        JSON.stringify({
          clubs: [{ name: 'Fixture', privateContact: 'excluded' }],
        }) +
        ');',
    );
  const result = await (await feed(req)).json();
  assert.equal(result.clubs[0].name, 'Fixture');
  assert.equal(result.clubs[0].privateContact, undefined);
});
test('source verification rejects details from unrelated or closed listings', () => {
  const item = {
    name: 'Test listing',
    activity: 'Read a novel',
    eligibility: 'High school students',
    location: 'Seattle',
    cost: '',
    deadline: '',
  };
  const page = Object.values(item).join(' ');
  assert.equal(supported(item, page + ' Registration is closed'), false);
  assert.equal(
    supported(item, page.replace('Seattle', 'x'.repeat(2200) + 'Seattle')),
    false,
  );
});
test('development previews keep the student handler closed even with inherited secrets', async () => {
  const { default: discover } =
    await import('../netlify/functions/discover.mjs');
  process.env.DISCOVERY_APPROVED = 'true';
  process.env.OPENAI_API_KEY = 'fixture';
  process.env.SUPABASE_URL = 'https://fictional.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'fixture';
  let count = 0;
  globalThis.fetch = async () => {
    count++;
    throw Error();
  };
  const response = await discover(
    request({ action: 'send', email: 'fictional@overlake.org' }),
    { deploy: { context: 'deploy-preview' } },
  );
  assert.equal(response.status, 503);
  assert.equal(count, 0);
});

test('rejects a program when the source says applications are now closed', () => {
  const item = {
    name: 'Sample internship',
    activity: 'Restore ecosystems',
    eligibility: 'High school students',
    location: 'Redmond',
    cost: '',
    deadline: '',
  };
  const page = Object.values(item).join(' ');
  assert.equal(supported(item, page), true);
  assert.equal(supported(item, page + ' Applications are now closed.'), false);
});

test('Bellevue listings must include the complete youth attendance conditions', async () => {
  const { cityProgram } = await import('../lib/opportunities.mjs');
  const page =
    'Various Bellevue parks Park Rangers Registration will close one day prior to the project. Stewardship Saturdays Volunteers plant trees and shrubs, renovate hiking trails and remove noxious weeds. High school students age 14+ may attend volunteer projects alone, provided they bring appropriate paperwork signed by a parent or legal guardian and have preregistered.';
  assert.match(cityProgram(page).eligibility, /parent or legal guardian/);
  assert.equal(cityProgram(page.split(', provided')[0]), null);
  assert.equal(cityProgram(page + ' Registration is closed.'), null);
});
test('empty Netlify context uses only trusted runtime or matching build metadata', () => {
  const metadata = () => ({ stage: 'branch-deploy', id: 'a' });
  const deploy = { context: '', id: 'a' };
  assert.equal(
    resolveStage(deploy, { CONTEXT: 'deploy-preview' }, metadata),
    'deploy-preview',
  );
  assert.equal(resolveStage(deploy, {}, metadata), 'branch-deploy');
  assert.equal(resolveStage({ ...deploy, id: 'b' }, {}, metadata), undefined);
  assert.equal(
    resolveStage(deploy, { CONTEXT: 'production' }, metadata),
    'production',
  );
  assert.equal(
    resolveStage(
      { ...deploy, context: 'production' },
      { CONTEXT: 'dev' },
      metadata,
    ),
    'production',
  );
});

test('search and cache use the complete selection, regardless of order', async () => {
  process.env.DEMO_AI_ENABLED = 'true';
  process.env.OPENAI_API_KEY = 'fixture';
  const prompts = [];
  globalThis.fetch = async (url, options) => {
    if (url.includes('bellevuewa.gov')) {
      return new Response(
        'Various Bellevue parks Park Rangers Registration will close one day prior to the project. Stewardship Saturdays Volunteers plant trees and shrubs, renovate hiking trails and remove noxious weeds. High school students age 14+ may attend volunteer projects alone, provided they bring appropriate paperwork signed by a parent or legal guardian and have preregistered.',
        { headers: { 'content-type': 'text/html' } },
      );
    }
    const body = JSON.parse(options.body);
    if (body.tools) {
      prompts.push(body.input);
      if (body.input.includes('Wildlife')) return new Response('', { status: 503 });
      return Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: '' }] }],
      });
    }
    return Response.json({
      data: body.input.map((_, index) => ({ index, embedding: [1, 0] })),
    });
  };
  const run = async (...ids) =>
    (await demo(request({ action: 'match', ids }))).json();
  assert.deepEqual((await run('poetry')).external, []);
  const mixed = await run('poetry', 'wildlife');
  assert.match(mixed.external[0].reason, /Wildlife/);
  assert.deepEqual((await run('wildlife', 'poetry')).external, mixed.external);
  assert.equal(prompts.length, 2);
  assert.doesNotMatch(prompts[0], /Wildlife/);
  assert.match(prompts[1], /Poetry/);
  assert.match(prompts[1], /conservation/);
});
