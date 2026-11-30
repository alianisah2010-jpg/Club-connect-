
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

// ======================================
// QUIZ QUESTIONS
// ======================================

const questions = [
  {
    question: 'What do you enjoy doing most?',
    options: [
      {
        text: 'Solving problems and building things',
        categories: ['STEM', 'Academic']
      },
      {
        text: 'Expressing myself creatively',
        categories: ['Arts & Culture']
      },
      {
        text: 'Helping other people',
        categories: ['Community Service']
      },
      {
        text: 'Competing and challenging myself',
        categories: ['Sports & Fitness', 'Business']
      }
    ]
  },
  {
    question: 'What would you like to gain from joining a club?',
    options: [
      {
        text: 'Leadership and professional skills',
        categories: ['Business']
      },
      {
        text: 'New knowledge and skills',
        categories: ['Academic', 'STEM']
      },
      {
        text: 'New friendships and experiences',
        categories: ['Arts & Culture', 'Sports & Fitness', 'Other']
      },
      {
        text: 'An opportunity to make a difference',
        categories: ['Community Service']
      }
    ]
  },
  {
    question: 'Which activity sounds most exciting?',
    options: [
      {
        text: 'Building a project or running an experiment',
        categories: ['STEM']
      },
      {
        text: 'Organizing an event or starting a business',
        categories: ['Business', 'Community Service']
      },
      {
        text: 'Creating artwork or performing',
        categories: ['Arts & Culture']
      },
      {
        text: 'Participating in a team competition',
        categories: ['Sports & Fitness', 'Academic']
      }
    ]
  },
  {
    question: 'What kind of challenge would you enjoy?',
    options: [
      {
        text: 'Solving an intellectual challenge',
        categories: ['Academic', 'STEM']
      },
      {
        text: 'Pitching an original idea',
        categories: ['Business', 'Arts & Culture']
      },
      {
        text: 'Working toward a team goal',
        categories: ['Sports & Fitness']
      },
      {
        text: 'Improving my community',
        categories: ['Community Service']
      }
    ]
  },
  {
    question: 'How would you like to spend your club block?',
    options: [
      {
        text: 'Working on a hands-on project',
        categories: ['STEM', 'Arts & Culture']
      },
      {
        text: 'Discussing and exploring new ideas',
        categories: ['Academic', 'Other']
      },
      {
        text: 'Planning events with other students',
        categories: ['Business', 'Community Service']
      },
      {
        text: 'Playing games or participating in activities',
        categories: ['Sports & Fitness']
      }
    ]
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

  // Only display featured clubs if the section exists.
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

    if (answers.length === questions.length) {
      showQuizResults();
    }

  } catch (error) {

    console.error(error);

    $('clubCards').innerHTML =
      '<div class="empty">Could not load clubs. ' +
      escapeHtml(error.message) +
      '</div>';

    if ($('featuredCards')) {
      $('featuredCards').innerHTML =
        '<div class="empty">Could not load clubs.</div>';
    }

    if (answers.length === questions.length) {
      showQuizResults();
    }

  }
}

// ======================================
// DISPLAY QUIZ QUESTION
// ======================================

function showQuestion() {

  const current = answers.length;

  if (current >= questions.length) {
    showQuizResults();
    return;
  }

  $('clubQuiz').hidden = false;
  $('quizResults').hidden = true;

  $('quizProgressText').textContent =
    `Question ${current + 1} of ${questions.length}`;

  $('quizProgressBar').style.width =
    `${(current / questions.length) * 100}%`;

  $('quizQuestion').textContent =
    questions[current].question;

  $('quizOptions').innerHTML = '';

  questions[current].options.forEach((option, index) => {

    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'quiz-option';
    button.textContent = option.text;

    button.addEventListener('click', () => {

      if (answers.length !== current) return;

      answers.push(index);
      showQuestion();

    });

    $('quizOptions').appendChild(button);

  });

  $('quizBack').hidden = current === 0;

}

// ======================================
// CALCULATE PERSONALIZED RESULTS
// ======================================

function showQuizResults() {

  const scores = {};

  categories.forEach(category => {
    scores[category] = 0;
  });

  answers.forEach((answer, index) => {

    const selected =
      questions[index].options[answer];

    selected.categories.forEach(category => {
      scores[category]++;
    });

  });

  const rankedCategories = Object.entries(scores)
    .filter(entry => entry[1] > 0)
    .sort((a, b) => b[1] - a[1]);

  const topCategories = rankedCategories
    .slice(0, 3)
    .map(entry => entry[0]);

  $('clubQuiz').hidden = true;
  $('quizResults').hidden = false;

  $('quizProgressBar').style.width = '100%';

  $('quizSummary').textContent =
    'Based on your answers, your strongest interests are ' +
    topCategories.join(', ') +
    '. Here are some clubs you might enjoy!';

  if (!clubsLoaded) {

    $('quizMatches').innerHTML =
      '<div class="empty">' +
      'Club recommendations are currently unavailable. ' +
      'Try refreshing the page.' +
      '</div>';

    return;

  }

  const recommended = clubs
    .map(club => ({
      club: club,
      score: scores[club.category] || 0
    }))
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (recommended.length === 0) {

    $('quizMatches').innerHTML = `
      <div class="empty">
        No registered clubs currently match your interests.
        Check back as more clubs are added!
      </div>
    `;

    return;

  }

  $('quizMatches').innerHTML = recommended
    .map(result => card(result.club))
    .join('');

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

  $('search').addEventListener('input', render);

  $('categoryFilter').addEventListener(
    'change',
    render
  );

  // Previous quiz question.

  $('quizBack').addEventListener('click', () => {

    if (answers.length > 0) {
      answers.pop();
    }

    showQuestion();

  });

  // Retake quiz.

  $('retakeQuiz').addEventListener('click', () => {

    answers = [];
    showQuestion();

  });

  // Club registration.

  $('clubForm').addEventListener(
    'submit',
    submitClub
  );

  // Start quiz and load clubs.

  showQuestion();
  loadClubs();

}

init();
