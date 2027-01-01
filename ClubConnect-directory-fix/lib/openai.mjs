export async function api(endpoint, body) {
  const response = await fetch('https://api.openai.com/v1/' + endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(body.tools ? 22000 : 14000),
    headers: {
      Authorization: 'Bearer ' + process.env.OPENAI_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error();
  return response.json();
}

export async function generate(params) {
  const result = await api('responses', {
    model: process.env.DISCOVERY_MODEL || 'gpt-4.1-mini',
    store: false,
    max_output_tokens: 1400,
    ...params,
  });
  if (result.status !== 'completed') throw Error();
  const parts = result.output
    .filter((o) => o.type === 'message')
    .flatMap((o) => o.content);
  if (!parts.length || parts.some((p) => p.type !== 'output_text'))
    throw Error();
  return parts;
}

export async function structured(name, schema, instructions, input) {
  const parts = await generate({
    instructions,
    input: JSON.stringify(input),
    text: { format: { type: 'json_schema', name, strict: true, schema } },
  });
  return JSON.parse(parts.map((p) => p.text).join(''));
}

export async function embed(input) {
  const { data } = await api('embeddings', {
    model: 'text-embedding-3-small',
    encoding_format: 'float',
    input,
  });
  return data
    .sort((a, b) => a.index - b.index)
    .map((item, i) => {
      if (item.index !== i) throw Error();
      return item.embedding;
    });
}
