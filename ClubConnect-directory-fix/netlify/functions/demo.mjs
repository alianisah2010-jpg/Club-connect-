import { readFileSync } from 'node:fs';
import {
  localProfile,
  matchDemo,
  validRequest,
  localVectors,
} from '../../demo/engine.mjs';
import { interests, stories } from '../../demo/data.mjs';
import { structured, embed } from '../../lib/openai.mjs';
import { opportunities } from '../../lib/opportunities.mjs';
import { rank } from '../../lib/matching.mjs';
import directory from '../../clubs.json' with { type: 'json' };

export const config = {
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip'] },
};
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
// Never cache student or auth data. Limit selection sets separately from vectors.
const cache = new Map();
const searches = new Map();
function memo(key, load, entries = cache) {
  const old = entries.get(key);
  if (old && old.until > Date.now()) return old.promise;
  const promise = load().catch((e) => {
    if (entries.get(key)?.promise === promise) entries.delete(key);
    throw e;
  });
  if (entries === searches && entries.size >= 64)
    entries.delete(entries.keys().next().value);
  entries.set(key, { promise, until: Date.now() + 900000 });
  return promise;
}
async function demoEmbeddings(texts) {
  // All text is server-owned, including the bundled directory.
  const missing = [...new Set(texts)].filter(
    (t) => !(cache.get('v:' + t)?.until > Date.now()),
  );
  if (missing.length) {
    const batch = embed(missing);
    await Promise.all(
      missing.map((t, i) => memo('v:' + t, async () => (await batch)[i])),
    );
  }
  return Promise.all(texts.map((t) => cache.get('v:' + t).promise));
}
async function analyze(key) {
  const story = stories[key];
  const keys = Object.keys(interests);
  const labels = { type: 'array', items: { type: 'string', enum: keys } };
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['summary', 'connection', 'stated', 'adjacent'],
    properties: {
      summary: { type: 'string' },
      connection: { type: 'string' },
      stated: labels,
      adjacent: labels,
    },
  };
  const result = await structured(
    'fictional_profile',
    schema,
    'Summarize the activities in the fixed fictional questionnaire in two short sentences. Choose two to four stated interests and two adjacent activities from the allowed labels. Suggest one concrete, safe project combining activities in connection. Never infer personal characteristics or mention schools, clubs, names or external providers.',
    story.answers,
  );
  const stated = [...new Set(result.stated)];
  const adjacent = [...new Set(result.adjacent)].filter(
    (x) => !stated.includes(x),
  );
  if (
    !Array.isArray(result.stated) ||
    !Array.isArray(result.adjacent) ||
    !stated.length ||
    stated.length > 4 ||
    !adjacent.length ||
    adjacent.length > 4 ||
    ![...stated, ...adjacent].every((x) => keys.includes(x)) ||
    ![result.summary, result.connection].every(
      (t) =>
        typeof t === 'string' &&
        t.trim() &&
        t.length < 520 &&
        !/https?:|@/i.test(t),
    )
  )
    throw Error();
  return {
    summary: result.summary,
    connection: result.connection,
    stated,
    adjacent,
    source: 'OpenAI · fictional answers only',
  };
}
// Netlify may provide an empty string when deployment metadata is missing.
// A request URL or a client header must never select the deployment context.
export function resolveStage(
  deploy,
  env,
  readBuild = () => JSON.parse(readFileSync('demo-build.json', 'utf8')),
) {
  if (deploy?.context === 'production' || env.CONTEXT === 'production')
    return 'production';
  const stage = deploy?.context || env.CONTEXT;
  if (stage) return stage;
  const id = deploy?.id || env.DEPLOY_ID;
  if (!id) return;
  try {
    const build = readBuild();
    if (
      build.id === id &&
      ['branch-deploy', 'deploy-preview'].includes(build.stage)
    )
      return build.stage;
  } catch {
    /* Missing metadata keeps the endpoint closed. */
  }
}

export default async function demo(request, context) {
  // This endpoint cannot be unlocked by a browser flag, token or alternate payload.
  if (
    !['dev', 'deploy-preview', 'branch-deploy'].includes(
      resolveStage(context?.deploy, process.env),
    )
  )
    return reply({ error: 'Development only' }, 404);
  if (request.method !== 'POST') return reply({ error: 'POST required' }, 405);
  if (
    request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    request.headers.has('authorization') ||
    new URL(request.url).search
  )
    return reply({ error: 'Only predefined demo choices are accepted' }, 400);
  if (request.headers.get('sec-fetch-site') === 'cross-site')
    return reply({ error: 'Same site only' }, 403);
  let body;
  try {
    if (Number(request.headers.get('content-length')) > 512)
      return reply({}, 413);
    const reader = request.body.getReader();
    let raw = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (raw.length + value.length > 512) {
        await reader.cancel();
        return reply({}, 413);
      }
      raw += String.fromCharCode(...value);
    }
    body = JSON.parse(raw);
    if (!validRequest(body)) throw Error();
  } catch {
    return reply({ error: 'Choose a fictional sample' }, 400);
  }
  const live =
    process.env.DEMO_AI_ENABLED === 'true' && !!process.env.OPENAI_API_KEY;
  if (body.action === 'profile') {
    if (live)
      try {
        return reply(
          await memo('profile:' + body.story, () => analyze(body.story)),
        );
      } catch {}
    return reply({
      ...localProfile(body.story),
      fallback: live ? 'provider' : 'configuration',
    });
  }
  const labels = body.ids.map((id) => interests[id]);
  let result = await matchDemo(body.ids, live ? demoEmbeddings : undefined);
  if (result.source === 'Keyword fallback') result = await matchDemo(body.ids);
  const school = await rank(
    labels,
    directory,
    live ? demoEmbeddings : localVectors,
  );
  let external = [];
  if (school.weak && live) {
    // Canonicalize fixed IDs so edits invalidate results but reordering does not.
    const ids = [...body.ids].sort();
    try {
      external = await memo(
        ids.join(','),
        () => opportunities(ids.map((id) => interests[id])),
        searches,
      );
    } catch {}
  }
  return reply({ ...result, school: school.matches, external });
}
