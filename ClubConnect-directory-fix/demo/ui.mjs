import { interests, questions, stories } from './data.mjs';
import { localProfile, matchDemo } from './engine.mjs';
const $ = (id) => document.getElementById(id);
const stage = $('stage');
let story, profile, selected, source;
const offline =
  location.protocol === 'file:' ||
  document.documentElement.hasAttribute('data-offline');
if (offline) $('directory').setAttribute('href', '#');
$('directory').onclick = (e) => {
  if (offline) {
    e.preventDefault();
    home();
  }
};
function element(tag, text, style) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (style) el.className = style;
  return el;
}
function button(text, handler, style = 'button') {
  const b = element('button', text, style);
  b.type = 'button';
  b.onclick = handler;
  return b;
}
function start(step, title, copy, kicker) {
  stage.replaceChildren();
  $('controls').replaceChildren();
  $('notice').textContent = '';
  document.querySelectorAll('.steps span').forEach((s, i) => {
    s.classList.toggle('active', i <= step);
    if (i === step) s.setAttribute('aria-current', 'step');
    else s.removeAttribute('aria-current');
  });
  const intro = element('div', '', 'intro');
  intro.append(
    element('div', kicker, 'eyebrow'),
    element('h1', title),
    element('p', copy),
  );
  stage.append(intro);
  stage.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
}
const art = {
  maker:
    'M6 12h28v21H6z M20 12V5 M17 5h6 M13 20v3 M27 20v3 M16 28h8 M2 19v7 M38 19v7',
  observer:
    'M5 10h8l3-4h8l3 4h8v23H5z M28 21a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M29 14h2',
  storyteller:
    'M20 12Q12 7 3 9v22q9-2 17 3 8-5 17-3V9q-9-2-17 3v22 M8 16l7 1 M8 22l7 1 M25 17l7-1 M25 23l7-1',
};
function home() {
  start(
    0,
    'Where could your interests take you?',
    'Choose a fictional student. Explore five sample answers, refine the interest profile and see how the recommendations change.',
    'CLUBCONNECT  /  DISCOVERY LAB',
  );
  const grid = element('div', '', 'grid');
  for (const [key, item] of Object.entries(stories)) {
    const b = button(
      '',
      () => {
        story = key;
        answers();
      },
      'persona',
    );
    const icon = element('span', '', 'art');
    icon.innerHTML =
      '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="' +
      art[key] +
      '"/></svg>';
    b.append(
      icon,
      element('strong', item.title),
      element('small', item.caption),
      element('b', 'Try this story →'),
    );
    grid.append(b);
  }
  stage.append(
    grid,
    element(
      'p',
      'Only sample choices are available. No personal responses are requested. Project examples are separate from approved Overlake clubs.',
      'muted',
    ),
  );
}
function answers() {
  const person = stories[story];
  start(
    1,
    person.title,
    'Read the five fictional answers below. You can change the suggested interests in the next step.',
    'SAMPLE QUESTIONNAIRE',
  );
  const sheet = element('div', '', 'sheet');
  person.answers.forEach((text, i) => {
    const row = element('div', '', 'answer');
    row.append(element('h3', i + 1 + '. ' + questions[i]), element('p', text));
    sheet.append(row);
  });
  stage.append(sheet);
  $('controls').append(
    button('← Choose another story', home, 'button outline'),
    button('Discover interests →', () => run({ action: 'profile', story })),
  );
}
async function run(body) {
  document
    .querySelectorAll('main button,main select')
    .forEach((b) => (b.disabled = true));
  $('notice').textContent =
    body.action === 'profile'
      ? 'Analyzing sample interests…'
      : 'Comparing activities and looking for local options…';
  let result;
  let failure = 'Could not connect to the demo service.';
  if (!offline) {
    try {
      const response = await fetch('/.netlify/functions/demo', {
        method: 'POST',
        credentials: 'same-origin',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
      });
      failure = response.ok
        ? 'The demo service returned an unexpected response.'
        : 'Demo service returned HTTP ' + response.status + '.';
      if (response.ok) {
        const data = await response.json();
        const valid =
          body.action === 'profile'
            ? Array.isArray(data.stated) &&
              Array.isArray(data.adjacent) &&
              typeof data.summary === 'string'
            : Array.isArray(data.projects) && Array.isArray(data.suggestions);
        if (valid) result = data;
      }
    } catch (error) {
      if (error.name === 'TimeoutError')
        failure = 'The demo service timed out.';
    }
  }
  const local = !result;
  if (body.action === 'profile') {
    profile = result || localProfile(story);
    selected = new Set(profile.stated);
    edit();
  } else {
    const data = result || (await matchDemo(body.ids));
    source = data.source;
    matches(data);
  }
  if (local && !offline)
    $('notice').textContent =
      failure + ' Using the on-device demo. Live search is unavailable.';
  else if (result && body.action === 'profile')
    $('notice').textContent = result.source?.includes('OpenAI')
      ? 'OpenAI generated this profile from the fictional answers.'
      : result.fallback === 'configuration'
        ? 'Live AI is not configured for this deployment. Showing the sample profile.'
        : 'The AI provider did not return a usable profile. Showing the sample profile.';
}
function edit() {
  start(2, 'Make the profile yours', profile.summary, profile.source);
  const sheet = element('div', '', 'sheet');
  const list = element('div', '', 'choices');
  const suggestions = element('div', '', 'choices');
  const select = element('select');
  select.setAttribute('aria-label', 'Choose an interest to add');
  const add = button(
    'Add interest',
    () => {
      if (select.value && selected.size < 8) {
        selected.add(select.value);
        refresh();
      }
    },
    'button outline small',
  );
  const confirm = button('Find matches →', () =>
    run({ action: 'match', ids: [...selected] }),
  );
  const status = element('p', '', 'muted');
  status.setAttribute('role', 'status');
  function refresh() {
    list.replaceChildren();
    suggestions.replaceChildren();
    select.replaceChildren();
    for (const key of selected) {
      const b = button(
        '✓ ' + interests[key] + '  ×',
        () => {
          selected.delete(key);
          refresh();
        },
        'choice',
      );
      b.setAttribute('aria-label', 'Remove ' + interests[key]);
      b.setAttribute('aria-pressed', 'true');
      list.append(b);
    }
    for (const key of new Set([...profile.adjacent, ...profile.stated])) {
      if (!selected.has(key)) {
        const b = button(
          '+ ' + interests[key],
          () => {
            selected.add(key);
            refresh();
          },
          'choice',
        );
        b.disabled = selected.size >= 8;
        suggestions.append(b);
      }
    }
    if (!suggestions.childElementCount)
      suggestions.append('All suggested interests selected.');
    for (const [key, label] of Object.entries(interests))
      if (!selected.has(key)) select.add(new Option(label, key));
    add.disabled = select.disabled = selected.size >= 8;
    confirm.disabled = !selected.size;
    status.textContent =
      selected.size +
      ' of 8 selected. ' +
      (selected.size
        ? 'Remove a label and add its replacement to correct it.'
        : 'Choose at least one activity.');
  }
  const line = element('div', '', 'edit-line');
  line.append(select, add);
  sheet.append(
    element('h2', 'Selected interests'),
    status,
    list,
    element('h2', 'Other interests to explore'),
    suggestions,
    element(
      'p',
      'Project idea from the original story · ' + profile.connection,
      'tip',
    ),
    element('h3', 'Add or correct an interest'),
    line,
  );
  stage.append(sheet);
  $('controls').append(
    button('← Review answers', answers, 'button outline'),
    confirm,
  );
  refresh();
}
function cards(title, rows, draw) {
  if (!rows?.length) return;
  const grid = element('div', '', 'grid');
  for (const item of rows) {
    const article = element('article');
    draw(article, item);
    grid.append(article);
  }
  stage.append(element('h2', title), grid);
}
function link(article, url, label) {
  const a = element('a', label + ' ↗');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  article.append(a);
}
function matches(data) {
  start(
    3,
    'Your activity matches',
    [...selected].map((k) => interests[k]).join(' · '),
    source,
  );
  if (data.school?.length)
    cards('Overlake clubs', data.school, (el, c) =>
      el.append(
        element('h3', c.name),
        element('p', c.description),
        element('p', c.reason, 'tip'),
      ),
    );
  else
    stage.append(
      element(
        'p',
        'No approved Overlake match is available in this demo. The sample projects below illustrate matching only.',
        'tip',
      ),
    );
  cards('Sample projects · fictional', data.projects, (el, p) => {
    el.append(
      element('div', p.category, 'eyebrow'),
      element('h3', p.name),
      element('p', p.description),
      element(
        'p',
        p.keyword
          ? 'Matches ' + p.interest + ' through ' + p.practice + '.'
          : p.interest === 'Poetry' && p.category === 'Performance'
            ? 'Poetry and theater both use rhythm, voice and timing. Try performing a verse as dialogue.'
            : 'This activity is related to ' +
              p.interest +
              ' through ' +
              p.practice +
              '.',
        'tip',
      ),
    );
  });
  cards(
    'External opportunities · official page excerpts',
    data.external,
    (el, p) => {
      el.append(element('h3', p.name), element('p', p.reason));
      for (const key of ['location', 'eligibility', 'cost', 'deadline'])
        el.append(
          element(
            'p',
            key[0].toUpperCase() +
              key.slice(1) +
              ': ' +
              (p[key] || 'Check with organizer'),
          ),
        );
      link(el, p.url, 'Check official details');
    },
  );
  if (!data.external?.length)
    stage.append(
      element(
        'p',
        'No specific external program was verified. The links below are starting points. Check age, fees, availability and dates directly with each organization.',
        'muted',
      ),
    );
  cards('Nearby ideas · research leads', data.suggestions, (el, p) => {
    el.append(
      element('div', p.city + ' · ' + p.interest, 'eyebrow'),
      element('h3', p.name),
      element('p', p.activity),
    );
    link(el, 'https://' + p.host + '/' + (p.path || ''), p.host);
  });
  if (!data.suggestions.length && !data.projects.length)
    stage.append(
      element('p', 'Try adding a related activity for more suggestions.'),
    );
  $('controls').append(
    button('← Edit interests', edit, 'button outline'),
    button('Try another story', home),
  );
}
home();
