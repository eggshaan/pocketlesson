export type Question = {
  id: string;
  prompt: string;
  options: string[];
  /** index into options */
  answer: number;
  explain: string;
};

export type Lesson = {
  title: string;
  author: string;
  /** BCP 47 tag; sets the page language for screen readers and the read-aloud voice */
  lang: string;
  dir: 'ltr' | 'rtl';
  /** Lesson text. Light formatting: "# " heading, "## " subheading, "- " list item, **bold**, blank line = new paragraph */
  body: string;
  questions: Question[];
};

export const LANGUAGES: { tag: string; name: string; dir: 'ltr' | 'rtl' }[] = [
  { tag: 'en', name: 'English', dir: 'ltr' },
  { tag: 'es', name: 'Español', dir: 'ltr' },
  { tag: 'fr', name: 'Français', dir: 'ltr' },
  { tag: 'pt', name: 'Português', dir: 'ltr' },
  { tag: 'hi', name: 'हिन्दी (Hindi)', dir: 'ltr' },
  { tag: 'sw', name: 'Kiswahili', dir: 'ltr' },
  { tag: 'ar', name: 'العربية (Arabic)', dir: 'rtl' },
  { tag: 'ur', name: 'اردو (Urdu)', dir: 'rtl' },
];

let counter = 0;
export function newId(): string {
  counter += 1;
  return 'q' + Date.now().toString(36) + counter.toString(36);
}

export function blankQuestion(): Question {
  return { id: newId(), prompt: '', options: ['', ''], answer: 0, explain: '' };
}

export function blankLesson(): Lesson {
  return { title: '', author: '', lang: 'en', dir: 'ltr', body: '', questions: [blankQuestion()] };
}

/** Synthetic sample lesson; no real learner data. */
export function sampleLesson(): Lesson {
  return {
    title: 'Fractions: sharing one flatbread',
    author: 'Ms. Example, Grade 4',
    lang: 'en',
    dir: 'ltr',
    body: [
      '# What is a fraction?',
      'A **fraction** is a part of one whole thing. If you cut one flatbread into equal pieces, each piece is a fraction of the flatbread.',
      'The bottom number (the **denominator**) says how many equal pieces the whole is cut into. The top number (the **numerator**) says how many of those pieces you have.',
      '# Try it with food',
      '- Cut a flatbread into **2** equal pieces. One piece is **1/2** (one half).',
      '- Cut it into **4** equal pieces. One piece is **1/4** (one quarter).',
      '- Two quarters, **2/4**, are the same amount as one half.',
      '## Remember',
      'The pieces must be **equal**. If one piece is bigger, it is not a fair fraction.',
    ].join('\n\n'),
    questions: [
      {
        id: 'q1',
        prompt: 'A flatbread is cut into 4 equal pieces. You eat 1 piece. How much did you eat?',
        options: ['1/2', '1/4', '4/1'],
        answer: 1,
        explain: 'The whole was cut into 4 equal pieces (the denominator) and you ate 1 (the numerator): 1/4.',
      },
      {
        id: 'q2',
        prompt: 'Which is the same amount as 1/2?',
        options: ['2/4', '1/4', '2/2'],
        answer: 0,
        explain: 'Two quarters fill the same space as one half, so 2/4 = 1/2.',
      },
      {
        id: 'q3',
        prompt: 'In the fraction 3/8, what does the 8 tell you?',
        options: ['How many pieces you have', 'How many equal pieces the whole is cut into', 'How big each person is'],
        answer: 1,
        explain: 'The bottom number, the denominator, is the number of equal pieces in the whole.',
      },
    ],
  };
}

export type Problem = { field: string; message: string };

export function validate(lesson: Lesson): Problem[] {
  const problems: Problem[] = [];
  if (!lesson.title.trim()) problems.push({ field: 'title', message: 'Add a lesson title.' });
  if (!lesson.body.trim()) problems.push({ field: 'body', message: 'Add some lesson text.' });
  lesson.questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.prompt.trim()) problems.push({ field: `q-${q.id}-prompt`, message: `Question ${n}: write the question.` });
    const filled = q.options.filter((o) => o.trim()).length;
    if (filled < 2) problems.push({ field: `q-${q.id}-opt-0`, message: `Question ${n}: give at least two answer choices.` });
    if (!q.options[q.answer]?.trim())
      problems.push({ field: `q-${q.id}-opt-${q.answer}`, message: `Question ${n}: the correct answer choice is empty.` });
  });
  return problems;
}
