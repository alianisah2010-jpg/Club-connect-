
// ======================================
// CLUBCONNECT - MAIN APPLICATION
// ======================================

const categories = [
  'Academic',
  'Arts & Culture',
  'Community Service',
  'Sports & Fitness',
  'STEM',
  'Business',
  'Other'
];

const icons = {
  'Academic': '🎓',
  'Arts & Culture': '🎨',
  'Community Service': '💜',
  'Sports & Fitness': '⚽',
  'STEM': '🔬',
  'Business': '💼',
  'Other': '✨'
};

const $ = id => document.getElementById(id);

let clubs = [];
let clubsLoaded = false;
let answers = [];
let currentQuestion = 0;

// ======================================
// OPEN-ENDED QUIZ QUESTIONS
// ======================================

const questions = [
  {
    question: 'What do you enjoy doing in your free time?',
    placeholder: 'For example, playing sports, coding, drawing, reading, or building things...'
  },
  {
    question: 'Which school subjects or topics interest you most, and why?',
    placeholder: 'For example, math because I enjoy solving challenging problems...'
  },
  {
    question: 'What types of activities or projects do you enjoy?',
    placeholder: 'For example, designing things, organizing events, or competing with a team...'
  },
  {
    question: 'What skills or new interests would you like to develop?',
    placeholder: 'For example, leadership, public speaking, engineering, or creative writing...'
  },
  {
    question: 'How do you prefer to learn and work with others?',
    placeholder: 'For example, hands-on projects, teamwork, discussions, or independent research...'
  }
];

// ======================================
// HTML SAFETY
// ======================================

function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character])
  );
}

// ======================================
// CLUB CARDS
// ======================================

function card(club) {
  return `
    <article class="club-card">

      <span class="pill">
        ${escapeHtml(club.category || 'Other')}
      </span>

      <h3>${escapeHtml(club.name)}</h3>

      <p>
        ${escapeHtml(
          club.description || 'Details coming soon.'
        )}
      </p>

      <div class="details">

        ${club.days
          ? '<div>📅 ' + escapeHtml(club.days) + '</div>'
          : ''}

        ${club.time
          ? '<div>🕒 ' + escapeHtml(club.time) + '</div>'
          : ''}

        ${club.location
          ? '<div>📍 ' + escapeHtml(club.location) + '</div>'
          : ''}

        ${typeof club.join === 'string' && club.join
          ? '<div>How to join: ' + escapeHtml(club.join) + '</div>'
          : ''}

      </div>

    </article>
  `;
}

// ======================================
// DISPLAY CLUB DIRECTORY
// ======================================

function render() {

  const query = $('search').value
    .trim()
    .toLowerCase();

  const category = $('categoryFilter').value;

  const filtered = clubs.filter(club => {

    const matchesCategory =
      !category || club.category === category;

    const searchableText = [
      club.name,
      club.description,
      club.category,
      club.days,
      club.time,
      club.location,
      club.join
    ].join(' ').toLowerCase();

    return matchesCategory &&
      searchableText.includes(query);

  });

  $('clubCards').innerHTML = filtered.length
    ? filtered.map(card).join('')
    : '<div class="empty">No matching clubs yet.</div>';

  // Display approved featured clubs.

  if ($('featuredCards')) {

    const featured = clubs.filter(
      club => club.featuredStatus === 'Approved'
    );

    $('featuredCards').innerHTML = featured.length
      ? featured.map(card).join('')
      : '<div class="empty">No featured clubs yet.</div>';

  }

}

// ======================================
// LOAD CLUBS FROM GITHUB
// ======================================

async function loadClubs() {

  try {

    const response = await fetch('/clubs.json', {
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(
        'clubs.json returned HTTP ' + response.status
      );
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('Invalid clubs.json format.');
    }

    clubs = data.filter(club =>
      club &&
      typeof club === 'object' &&
      !Array.isArray(club) &&
      typeof club.name === 'string'
    );

    clubsLoaded = true;

    render();

  } catch (error) {

    clubsLoaded = false;

    console.error(error);

    $('clubCards').innerHTML =
      '<div class="empty">Could not load clubs. ' +
      escapeHtml(error.message) +
      '</div>';

    if ($('featuredCards')) {
      $('featuredCards').innerHTML =
        '<div class="empty">Could not load clubs.</div>';
    }

  }

}

// ======================================
// OPEN-ENDED QUESTIONNAIRE
// ======================================

function showQuestion() {

  $('clubQuiz').hidden = false;
  $('interestProfile').hidden = true;
  $('quizResults').hidden = true;

  $('quizProgressText').textContent =
    `Question ${currentQuestion + 1} of ${questions.length}`;

  $('quizProgressBar').style.width =
    `${((currentQuestion + 1) / questions.length) * 100}%`;

  $('quizQuestion').textContent =
    questions[currentQuestion].question;

  $('quizOptions').innerHTML = '';

  const textarea = document.createElement('textarea');

  textarea.id = 'quizAnswer';
  textarea.rows = 5;
  textarea.maxLength = 1000;

  textarea.setAttribute(
    'aria-labelledby',
    'quizQuestion'
  );

  textarea.placeholder =
    questions[currentQuestion].placeholder;

  textarea.value =
    answers[currentQuestion] || '';

  textarea.addEventListener('input', () => {

    answers[currentQuestion] = textarea.value;

    $('quizMessage').textContent = '';

  });

  $('quizOptions').appendChild(textarea);

  $('quizBack').hidden = currentQuestion === 0;

  $('quizNext').hidden = false;

  $('quizNext').textContent =
    currentQuestion === questions.length - 1
      ? 'Discover my interests'
      : 'Next question';

  $('quizMessage').textContent = '';

}

// ======================================
// NEXT QUESTION
// ======================================

function nextQuestion() {

  const answer = $('quizAnswer').value.trim();

  if (!answer) {

    $('quizMessage').textContent =
      'Please enter an answer before continuing.';

    $('quizAnswer').focus();

    return;

  }

  answers[currentQuestion] = answer;

  if (currentQuestion < questions.length - 1) {

    currentQuestion++;

    showQuestion();

  } else {

    showQuizResults();

  }

}

// ======================================
// QUESTIONNAIRE COMPLETION
// ======================================

let accessToken = '';
let generation = 0;

async function discovery(payload) {
  const active = generation;
  const response = await fetch('/.netlify/functions/discover', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(55000),
  });
  const data = await response.json().catch(() => ({}));
  if (active !== generation) throw Error('Session closed.');
  if (!response.ok) {
    if (response.status === 401 && accessToken)
      closeSession('Session expired. Please sign in again.');
    throw Error(
      data.error ||
        (response.status === 429
          ? 'Please wait a minute and retry.'
          : 'Discovery unavailable. Try again later.'),
    );
  }
  return data;
}

function closeSession(message) {
  generation++;
  accessToken = '';
  $('retakeQuiz').click();
  $('quizOptions').replaceChildren();
  $('quizMessage').textContent = '';
  $('clubQuiz').hidden = true;
  $('signOut').hidden = true;
  $('discoveryLogin').reset();
  $('discoveryLogin').hidden = false;
  $('codeLabel').hidden = $('verifyCode').hidden = true;
  $('loginStatus').textContent = message;
}

async function busy(area, status, message, work) {
  const controls = [...$(area).querySelectorAll('input,textarea,button')];
  controls.forEach((el) => (el.disabled = true));
  $(status).textContent = message;
  const active = generation;
  try {
    await work();
    $(status).textContent = '';
  } catch (error) {
    if (active === generation)
      $(status).textContent = error.message || 'Please try again.';
  } finally {
    controls.forEach((el) => (el.disabled = false));
  }
}

async function initDiscovery() {
  $('schoolCode').onkeydown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      $('verifyCode').click();
    }
  };
  window.addEventListener('pagehide', () => {
    if (accessToken) closeSession('Signed out.');
  });
  $('signOut').onclick = () =>
    closeSession('Signed out. Your answers have been cleared.');
  $('discoveryLogin').onsubmit = async (event) => {
    event.preventDefault();
    const email = $('schoolEmail').value.trim();
    const code = $('schoolCode').value.trim();
    const verify = event.submitter === $('verifyCode');
    let sent = false;
    await busy(
      'discoveryLogin',
      'loginStatus',
      verify ? 'Checking code…' : 'Requesting code…',
      async () => {
        const result = await discovery(
          verify
            ? { action: 'verify', email, code }
            : { action: 'send', email },
        );
        if (!verify) {
          $('schoolCode').value = '';
          $('codeLabel').hidden = $('verifyCode').hidden = false;
          sent = true;
          return;
        }
        if (!result.token) throw Error('Please check your code.');
        accessToken = result.token;
        $('discoveryLogin').reset();
        $('discoveryLogin').hidden = true;
        $('signOut').hidden = false;
        showQuestion();
      },
    );
    if (sent) {
      $('loginStatus').textContent =
        'If enrolled, check your school email for a code.';
      $('schoolCode').focus();
    }
  };
  try {
    const status = await discovery({ action: 'status' });
    if (!status.enabled) throw Error();
    $('loginStatus').textContent = 'Sign in with your school account to start.';
    $('discoveryLogin').hidden = false;
  } catch {
    $('loginStatus').textContent =
      'Interest discovery is currently closed. You can still browse all clubs.';
  }
}

function node(tag, text, style) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (style) el.className = style;
  return el;
}

function addLabel(value, inferred = false) {
  const row = node(
    'div',
    '',
    inferred ? 'interest-tag inferred' : 'interest-tag',
  );
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = !inferred;
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 60;
  input.value = value;
  input.setAttribute('aria-label', 'Edit ' + value);
  check.setAttribute('aria-label', 'Select ' + value);
  const remove = node('button', '×');
  remove.type = 'button';
  remove.setAttribute('aria-label', 'Remove ' + value);
  input.oninput = () => {
    check.setAttribute('aria-label', 'Select ' + input.value);
    remove.setAttribute('aria-label', 'Remove ' + input.value);
  };
  remove.onclick = () => row.remove();
  row.append(check, input, remove);
  $(inferred ? 'inferredInterests' : 'explicitInterests').append(row);
}

function addTyped() {
  const items = $('interestCorrection')
    .value.split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.some((s) => s.length > 60) || items.length > 15) {
    $('profileMessage').textContent =
      'Add up to 15 interests, each 60 characters or fewer.';
    return false;
  }
  items.forEach((s) => addLabel(s));
  $('interestCorrection').value = '';
  $('profileMessage').textContent = '';
  return true;
}

function showQuizResults() {
  busy(
    'clubQuiz',
    'quizMessage',
    'Finding connections between your interests…',
    async () => {
      const profile = await discovery({ action: 'profile', answers });
      $('profileSummary').textContent = profile.summary;
      profile.explicitInterests.forEach((s) => addLabel(s));
      profile.inferredInterests.forEach((s) => addLabel(s, true));
      for (const c of profile.connections) {
        const item = node('article', '', 'connection-card');
        item.append(node('h5', c.title), node('p', c.explanation));
        $('interestConnections').append(item);
      }
      answers = [];
      $('quizAnswer').value = '';
      $('clubQuiz').hidden = true;
      $('interestProfile').hidden = false;
      $('interestProfile').scrollIntoView({ block: 'start' });
    },
  );
}

function displayMatches(data) {
  const notes = [];
  if (data.degraded)
    notes.push('Using keyword matches while semantic search is unavailable.');
  if (data.weak)
    notes.push(
      'Some interests have no strong school match yet. Nearby programs are listed separately when available.',
    );
  $('quizSummary').textContent = notes.join(' ');
  $('quizMatches').replaceChildren();
  if (!data.matches.length)
    $('quizMatches').textContent = 'No matching Overlake clubs found.';
  for (const club of data.matches) {
    $('quizMatches').insertAdjacentHTML('beforeend', card(club));
    $('quizMatches').lastElementChild.append(
      node('p', club.reason, 'connection-card'),
    );
  }
  $('externalOpportunities').hidden = !data.weak;
  $('opportunityCards').replaceChildren();
  if (!data.external.length)
    $('opportunityCards').textContent = data.unavailable
      ? 'Local search unavailable. Try again later.'
      : 'No nearby programs could be verified.';
  for (const program of data.external) {
    const article = node('article', '', 'club-card');
    article.append(
      node('span', 'External opportunity', 'pill'),
      node('h4', program.name),
      node('p', program.reason),
    );
    for (const key of ['eligibility', 'location', 'cost', 'deadline']) {
      article.append(
        node(
          'p',
          key[0].toUpperCase() +
            key.slice(1) +
            ': ' +
            (program[key] || 'Check official site'),
        ),
      );
    }
    const link = node('a', 'Check official details ↗', 'button outline');
    link.href = program.url;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    article.append(link);
    $('opportunityCards').append(article);
  }
  $('interestProfile').hidden = true;
  $('quizResults').hidden = false;
  $('quizResults').scrollIntoView({ block: 'start' });
}

$('addInterest').onclick = addTyped;
$('editProfile').onclick = () => {
  $('quizResults').hidden = true;
  $('interestProfile').hidden = false;
};
$('confirmInterests').onclick = () => {
  if (!addTyped()) return;
  const interests = [
    ...new Set(
      [...document.querySelectorAll('.interest-tag')]
        .filter((row) => row.querySelector('[type=checkbox]').checked)
        .map((row) => row.querySelector('[type=text]').value.trim()),
    ),
  ];
  if (!interests.length || interests.length > 15 || interests.includes('')) {
    $('profileMessage').textContent =
      'Select 1–15 interests and fill in each selected label.';
    return;
  }
  busy(
    'interestProfile',
    'profileMessage',
    'Matching clubs and checking nearby opportunities…',
    async () => {
      displayMatches(await discovery({ action: 'match', interests }));
    },
  );
};

// NETLIFY CLUB REGISTRATION
// ======================================

async function submitClub(event) {
  event.preventDefault();
  if (document.documentElement.hasAttribute('data-preview')) return;

  const form = event.currentTarget;

  const message = $('formMessage');

  const submitButton = form.querySelector(
    'button[type="submit"]'
  );

  if (!form.reportValidity()) return;

  const formData = new FormData(form);

  formData.set('form-name', 'club-registration');

  const email = String(
    formData.get('studentEmail') || ''
  ).trim().toLowerCase();

  if (!/^[^\s@]+@overlake\.org$/i.test(email)) {

    message.textContent =
      'Please enter a valid @overlake.org email address.';

    return;

  }

  formData.set('studentEmail', email);

  message.textContent = 'Submitting your club...';

  if (submitButton) {
    submitButton.disabled = true;
  }

  try {

    const body = new URLSearchParams();

    for (const [key, value] of formData.entries()) {
      body.append(key, String(value));
    }

    const response = await fetch('/', {
      method: 'POST',
      headers: {
        'Content-Type':
          'application/x-www-form-urlencoded'
      },
      body: body.toString()
    });

    if (!response.ok) {

      throw new Error(
        'Netlify returned HTTP ' + response.status
      );

    }

    message.textContent =
      'Your club was submitted successfully! ' +
      'It will appear after an administrator approves it.';

    form.reset();

  } catch (error) {

    message.textContent =
      'Your submission could not be sent. ' +
      error.message;

  } finally {

    if (submitButton) {
      submitButton.disabled = false;
    }

  }

}

// ======================================
// INITIALIZE WEBSITE
// ======================================

function init() {

  // Build category cards and dropdowns.

  for (const category of categories) {

    $('categoryCards').insertAdjacentHTML(
      'beforeend',
      `
        <button
          class="category-card"
          data-category="${escapeHtml(category)}"
        >
          <span>${icons[category]}</span>
          ${escapeHtml(category)}
        </button>
      `
    );

    for (const id of [
      'categoryFilter',
      'formCategory'
    ]) {

      const option = document.createElement('option');

      option.value = category;

      option.textContent = category;

      $(id).appendChild(option);

    }

  }

  // Category card navigation.

  document
    .querySelectorAll('.category-card')
    .forEach(button => {

      button.addEventListener('click', () => {

        $('categoryFilter').value =
          button.dataset.category;

        location.hash = 'clubs';

        render();

      });

    });

  // Search and category filtering.

  $('search').addEventListener(
    'input',
    render
  );

  $('categoryFilter').addEventListener(
    'change',
    render
  );

  // Previous quiz question.

  $('quizBack').addEventListener('click', () => {

    if (currentQuestion > 0) {

      currentQuestion--;

      showQuestion();

    }

  });

  // Next quiz question.

  $('quizNext').addEventListener(
    'click',
    nextQuestion
  );

  // Retake questionnaire.

  $('retakeQuiz').addEventListener('click', () => {

    answers = [];

    currentQuestion = 0;

    $('interestCorrection').value = '';

    $('externalOpportunities').hidden = true;

    $('profileSummary').textContent = '';

    $('explicitInterests').innerHTML = '';

    $('inferredInterests').innerHTML = '';

    $('interestConnections').innerHTML = '';

    $('profileMessage').textContent = '';

    $('quizSummary').textContent = '';

    $('quizMatches').innerHTML = '';

    $('opportunityCards').innerHTML = '';

    showQuestion();

  });

  // Club registration.

  $('clubForm').addEventListener(
    'submit',
    submitClub
  );

  // Start questionnaire and load clubs.

  if (document.documentElement.hasAttribute('data-preview')) {
    document.getElementById('loginStatus').textContent = 'School sign-in is paused. Explore the fictional demo above.';
  } else {
    initDiscovery();
  }

  loadClubs();

}

init();
