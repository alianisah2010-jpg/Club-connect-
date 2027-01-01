const stop = new Set(
  'and the for with club clubs school high team activities learn learning enjoy like'.split(
    ' ',
  ),
);
function words(text) {
  return new Set(
    (text.toLowerCase().match(/[\p{L}\d+#]+/gu) || [])
      .filter((w) => w.length > 1 && !stop.has(w))
      .map((w) => w.replace(/s$/, '')),
  );
}

function unit(vector) {
  if (!Array.isArray(vector) || !vector.every(Number.isFinite)) throw Error();
  const length = Math.hypot(...vector);
  if (!length || !Number.isFinite(length)) throw Error();
  return vector.map((x) => x / length);
}

export async function rank(interests, directory, embed) {
  const clubs = directory.filter(
    (c) => typeof c?.name === 'string' && c.name.trim(),
  );
  const documents = clubs.map((c) =>
    (c.searchText || [c.name, c.category, c.description].join(' ')).slice(
      0,
      800,
    ),
  );
  const inputs = [...interests, ...documents];
  let vectors = [];
  let degraded = false;
  if (clubs.length) {
    try {
      for (let i = 0; i < inputs.length; i += 64) {
        const batch = inputs.slice(i, i + 64);
        const data = await embed(batch);
        if (data.length !== batch.length) throw Error();
        vectors.push(...data.map(unit));
      }
      if (vectors.some((v) => v.length !== vectors[0].length)) throw Error();
    } catch {
      degraded = true;
      vectors = [];
    }
  }
  const queries = interests.map(words);
  // Measure coverage before picking each club’s best explanation.
  const covered = new Set();
  const matches = clubs
    .map((club, i) => {
      const terms = words(documents[i]);
      const best = queries
        .map((query, j) => {
          const hits = [...query].filter((w) => terms.has(w));
          const lexical = hits.length / Math.max(1, query.size);
          const doc = vectors[interests.length + i];
          const semantic = doc
            ? doc.reduce((s, x, k) => s + x * vectors[j][k], 0)
            : 0;
          const score = 0.45 * lexical + 0.55 * Math.max(0, semantic);
          if (score >= 0.4) covered.add(j);
          return {
            score,
            hits,
            interest: interests[j],
          };
        })
        .sort((a, b) => b.score - a.score)[0];
      const reason = best.hits.length
        ? 'Your interest in ' +
          best.interest +
          ' overlaps with the club listing (' +
          best.hits.join(', ') +
          ').'
        : 'The description of ' +
          club.name +
          ' is related in meaning to your interest in ' +
          best.interest +
          '.';
      const { name, description, category, days, time, location, join } = club;
      return {
        name,
        description,
        category,
        days,
        time,
        location,
        join,
        score: best.score,
        interest: best.interest,
        keyword: best.hits.length > 0,
        reason,
      };
    })
    .filter((c) => c.score >= 0.24)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  return { matches, degraded, weak: !matches.length || covered.size < interests.length };
}
