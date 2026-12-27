// IDs are the only inputs to the demo API. These are projects, never directory records.
export const interests = {
  poetry: 'Poetry',
  drawing: 'Drawing',
  animation: 'Animation',
  design: 'Design',
  programming: 'Programming',
  robotics: 'Robotics',
  engineering: 'Engineering',
  photography: 'Photography',
  wildlife: 'Wildlife',
  conservation: 'Conservation',
  biology: 'Biology',
  writing: 'Writing',
  journalism: 'Journalism',
  debate: 'Debate',
  theater: 'Theater',
  music: 'Music',
  storytelling: 'Storytelling',
  volunteering: 'Volunteering',
  astronomy: 'Astronomy',
};
export const questions = [
  'What do you enjoy doing in your free time?',
  'Which school subjects interest you, and why?',
  'What kinds of projects do you enjoy?',
  'What would you like to learn next?',
  'How do you prefer to work with others?',
];
export const stories = {
  maker: {
    title: 'The creative coder',
    initials: '01',
    caption: 'Sketches, code & moving parts',
    answers: [
      'I spend hours drawing characters for games.',
      'Programming lets me make my drawings move.',
      'I like building little machines out of cardboard.',
      'I want to learn robotics and make a moving character.',
      'I like testing ideas with a partner.',
    ],
    adjacent: ['animation', 'design', 'engineering'],
    summary:
      'You like turning sketches into things that move. Working with a partner gives you someone to test each new version with.',
    connection:
      'Sketch a character, then write a short program that moves it in response to a sensor.',
  },
  observer: {
    title: 'The nature observer',
    initials: '02',
    caption: 'Wildlife, cameras & field notes',
    answers: [
      'I enjoy photography on walks near the lake.',
      'Biology explains why birds visit different habitats.',
      'I keep a wildlife journal with sketches and photos.',
      'I want to learn conservation techniques.',
      'I prefer going outside with a small group and comparing notes.',
    ],
    adjacent: ['journalism', 'volunteering', 'drawing'],
    summary:
      'You notice details in the natural world and use images to document what changes over time.',
    connection:
      'Make a photo diary of one habitat through the seasons, then share the story behind the changes.',
  },
  storyteller: {
    title: 'The storyteller',
    initials: '03',
    caption: 'Writing, the stage & big ideas',
    answers: [
      'I love writing short scenes.',
      'English helps me understand how different people tell stories.',
      'I like working on theater productions.',
      'I want to get better at debate and speaking in public.',
      'I enjoy rehearsing with a group and giving feedback.',
    ],
    adjacent: ['journalism', 'poetry', 'music'],
    summary:
      'You like shaping an idea into a story and testing it in front of an audience.',
    connection:
      'Write a short scene where two characters argue opposite sides of a debate. Perform it and invite feedback.',
  },
};
export const projects = [
  {
    name: 'Build a drawing machine',
    category: 'Engineering',
    practice: 'designing and programming a moving mechanism',
    description: 'Use programming and robotics to guide a pen across paper.',
    terms: 'drawing engineering programming robotics design',
  },
  {
    name: 'Animate a game character',
    category: 'Arts',
    practice: 'combining visual design with code',
    description:
      'Combine drawing and animation to make a character respond to a player.',
    terms: 'drawing animation design programming',
  },
  {
    name: 'Stage a short play',
    category: 'Performance',
    practice: 'writing and performing an original scene',
    description: 'Try writing dialogue and performing it with a theater team.',
    terms: 'theater writing storytelling',
  },
  {
    name: 'Run a mock debate',
    category: 'Speaking',
    practice: 'researching and presenting different sides of a question',
    description:
      'Develop a debate argument and present it to a small audience.',
    terms: 'debate speaking argument',
  },
];
// Suggestions for independent projects. No assertion of enrollment, price or sponsorship.
export const leads = [
  {
    city: 'Redmond',
    host: 'www.redmond.gov',
    name: 'Explore a habitat through photos',
    activity:
      'Try a wildlife photography walk with an adult. Check city recreation listings for guided nature activities.',
    terms: 'wildlife photography biology conservation',
  },
  {
    city: 'Bellevue',
    host: 'bellevuewa.gov',
    name: 'Explore Stewardship Saturdays',
    path: 'volunteering/environmental-stewardship/stewardship-saturdays',
    activity:
      'Check Bellevue’s park restoration calendar. High school students 14+ attending alone need preregistration and signed parent or guardian paperwork. Check current dates before planning a visit.',
    terms: 'conservation volunteering nature wildlife biology',
  },
  {
    city: 'Seattle',
    host: 'www.seattleaquarium.org',
    name: 'Investigate marine ecosystems',
    activity:
      'Explore aquarium education resources for a project on marine biology and wildlife.',
    terms: 'biology wildlife conservation',
  },
  {
    city: 'Seattle',
    host: 'www.museumofflight.org',
    name: 'Explore flight and space',
    activity:
      'Look for youth education resources on aviation, engineering and astronomy.',
    terms: 'engineering robotics astronomy programming',
  },
  {
    city: 'Bellevue',
    host: 'kcls.org',
    name: 'Create a visual story',
    activity:
      'Explore the library events calendar for teen workshops on writing, drawing or digital art.',
    terms:
      'writing drawing animation photography design journalism storytelling',
  },
  {
    city: 'Seattle',
    host: 'www.spl.org',
    name: 'Develop a performance piece',
    activity:
      'Search the public library calendar for teen writing, music and storytelling activities.',
    terms: 'writing theater debate music storytelling journalism poetry',
  },
];
