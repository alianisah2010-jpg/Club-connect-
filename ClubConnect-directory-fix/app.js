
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

function showQuizResults() {

  $('clubQuiz').hidden = true;

  $('interestProfile').hidden = true;

  $('quizResults').hidden = false;

  $('quizProgressBar').style.width = '100%';

  $('quizSummary').textContent =
    'Your questionnaire is complete.';

  $('quizMatches').innerHTML = `
    <div class="empty">
      Your responses have been collected successfully.
      AI interest discovery will be connected in
      the next development step.
    </div>
  `;

}

// ======================================
// NETLIFY CLUB REGISTRATION
// ======================================

async function submitClub(event) {

  event.preventDefault();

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

  showQuestion();

  loadClubs();

}

init();
