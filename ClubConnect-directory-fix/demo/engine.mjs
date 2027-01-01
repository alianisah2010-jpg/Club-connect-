import vectors from './vectors.mjs';
import { interests, stories, projects, leads } from './data.mjs';
import { rank } from '../lib/matching.mjs';

const normalize = (v) => {
  const scale = Math.hypot(...v) || 1;
  return v.map((x) => x / scale);
};
const similarity = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);

export function localVectors(texts) {
  return texts.map((text) => {
    const list = (text.toLowerCase().match(/[a-z]+/g) || [])
      .filter((w) => Object.hasOwn(vectors, w))
      .map((w) => normalize(vectors[w]));
    return normalize(
      list.reduce((sum, v) => sum.map((x, i) => x + v[i]), Array(100).fill(0)),
    );
  });
}

export function localProfile(id) {
  const story = stories[id];
  const text = story.answers.join(' ').toLowerCase();
  const tokens = new Set(text.match(/[a-z]+/g));
  const stated = Object.keys(interests).filter(
    (key) => tokens.has(key) && !story.adjacent.includes(key),
  );
  const [center, ...options] = localVectors([text, ...story.adjacent]);
  const adjacent = story.adjacent
    .map((key, i) => ({ key, score: similarity(center, options[i]) }))
    .sort((a, b) => b.score - a.score)
    .map((o) => o.key);
  return {
    stated,
    adjacent,
    summary: story.summary,
    connection: story.connection,
    source: 'Fictional profile · local word embeddings',
  };
}

export function validRequest(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== 2
  )
    return false;
  if (input.action === 'profile')
    return (
      typeof input.story === 'string' && Object.hasOwn(stories, input.story)
    );
  return (
    input.action === 'match' &&
    Array.isArray(input.ids) &&
    input.ids.length > 0 &&
    input.ids.length <= 8 &&
    new Set(input.ids).size === input.ids.length &&
    input.ids.every(
      (id) => typeof id === 'string' && Object.hasOwn(interests, id),
    )
  );
}

export async function matchDemo(ids, embed = localVectors) {
  const labels = ids.map((id) => interests[id]);
  const results = await rank(
    labels,
    projects.map((p) => ({ name: p.name, searchText: p.terms })),
    embed,
  );
  const relevant = (m) =>
    m.keyword || m.score >= (embed === localVectors ? 0.4 : 0.3);
  const examples = results.matches
    .filter(relevant)
    .map((m) => ({ ...m, ...projects.find((p) => p.name === m.name) }));
  // Sample projects are illustrative only. Always keep actual Overlake results separate.
  const local = await rank(
    labels,
    leads.map((l) => ({ name: l.name, description: l.terms })),
    embed,
  );
  const suggestions = local.matches
    .filter(relevant)
    .map((m) => ({
      ...leads.find((l) => l.name === m.name),
      interest: m.interest,
    }))
    .filter((lead, i, all) => all.findIndex((l) => l.city === lead.city) === i);
  return {
    projects: examples.slice(0, 3),
    suggestions,
    weak: !examples.length || results.weak,
    source:
      results.degraded || local.degraded
        ? 'Keyword fallback'
        : 'Keywords + ' +
          (embed === localVectors
            ? 'local word embeddings'
            : 'OpenAI embeddings'),
  };
}
