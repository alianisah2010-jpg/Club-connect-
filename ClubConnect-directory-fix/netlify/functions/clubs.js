const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbx7iSl_QkYHxyD1a46zXg7mBsxduArwlmgsGcF6pa9_gVkKcQxQlElJkKcQxQlElJkQimolCFmJAzvg/exec';

// Read only the verified public projection from the spreadsheet-bound Code.gs.
// Never log signed redirects, upstream response bodies or private spreadsheet fields.
export const config = {
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip'] },
};
export default async function handler(request) {
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  try {
    const callback = 'clubconnect_cb_' + Date.now();
    const url = new URL(APPS_SCRIPT_URL);
    url.searchParams.set('callback', callback);
    let response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const target = new URL(response.headers.get('location'));
      if (
        target.origin !== 'https://script.googleusercontent.com' ||
        target.username ||
        target.password
      )
        throw Error();
      response = await fetch(target, {
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
      });
    }
    if (!response.ok) throw Error();
    const text = (await response.text()).trim();
    const prefix = callback + '(';
    if (!text.startsWith(prefix) || !/[)];?$/.test(text)) throw Error();
    const data = JSON.parse(text.slice(prefix.length).replace(/[)];?$/, ''));
    if (!Array.isArray(data.clubs) || data.error) throw Error();
    const fields = [
      'name',
      'category',
      'description',
      'days',
      'time',
      'location',
      'join',
      'featuredStatus',
    ];
    const clubs = data.clubs
      .filter((c) => typeof c?.name === 'string' && c.name.trim())
      .map((c) =>
        Object.fromEntries(
          fields.map((k) => [
            k,
            typeof c[k] === 'string' ? c[k].slice(0, 800) : '',
          ]),
        ),
      );
    return Response.json(
      { clubs },
      { headers: { 'Cache-Control': 'public, max-age=60' } },
    );
  } catch {
    return Response.json({ error: 'Club feed unavailable' }, { status: 502 });
  }
}
