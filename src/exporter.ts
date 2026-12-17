import css from './runtime/lesson.css?raw';
import runtime from './runtime/lesson.js?raw';
import type { Lesson } from './lesson';

const SOURCE_ID = 'pocketlesson-source';

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Escape, then allow **bold**. */
function inline(s: string): string {
  return escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

/**
 * Turn the editor's light formatting into static HTML.
 * Rendered at export time, so the lesson file needs no parser and reads fine with scripts off.
 * "# " becomes h2 and "## " h3, because the lesson title is the page's only h1.
 */
export function renderBody(body: string): string {
  const out: string[] = [];
  let list: string[] = [];
  let para: string[] = [];
  const flushList = () => {
    if (list.length) out.push('<ul>' + list.map((li) => `<li>${inline(li)}</li>`).join('') + '</ul>');
    list = [];
  };
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };
  for (const raw of body.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      flushList();
      flushPara();
    } else if (line.startsWith('## ')) {
      flushList();
      flushPara();
      out.push(`<h3>${inline(line.slice(3))}</h3>`);
    } else if (line.startsWith('# ')) {
      flushList();
      flushPara();
      out.push(`<h2>${inline(line.slice(2))}</h2>`);
    } else if (/^[-*] /.test(line)) {
      flushPara();
      list.push(line.slice(2));
    } else {
      flushList();
      para.push(line);
    }
  }
  flushList();
  flushPara();
  return out.join('\n');
}

/** Stable id so saved quiz progress belongs to this lesson only. */
export function lessonId(lesson: Lesson): string {
  let h = 5381;
  const s = lesson.title + '\u0000' + lesson.author;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function minifyCss(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').trim();
}

function minifyJs(s: string): string {
  // Conservative: drop full-line comments, leading indentation and blank lines. No renaming.
  return s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'))
    .join('\n');
}

function readingMinutes(lesson: Lesson): number {
  const words = (lesson.body + ' ' + lesson.questions.map((q) => q.prompt + ' ' + q.options.join(' ')).join(' '))
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 150));
}

export function exportLesson(lesson: Lesson): string {
  const id = lessonId(lesson);
  const questions = lesson.questions
    .map((q) => ({ ...q, options: q.options.map((o) => o.trim()) }))
    .filter((q) => q.prompt.trim() && q.options.filter(Boolean).length >= 2);

  const quiz = questions.length
    ? `<section class="quiz" id="quiz" aria-labelledby="quiz-h">
<h2 id="quiz-h">Check your understanding</h2>
${questions
  .map((q, i) => {
    const kept = q.options.map((text, idx) => ({ text, idx })).filter((o) => o.text);
    const correct = q.options[q.answer] ?? '';
    return `<fieldset class="q" data-q="${escapeHtml(q.id)}" data-a="${q.answer}">
<legend>${i + 1}. ${inline(q.prompt)}</legend>
${kept
  .map(
    (o) =>
      `<div class="opt"><input type="radio" name="${escapeHtml(q.id)}" id="${escapeHtml(q.id)}-${o.idx}" value="${o.idx}"><label for="${escapeHtml(q.id)}-${o.idx}">${inline(o.text)}</label></div>`,
  )
  .join('\n')}
<button type="button" class="check">Check answer</button>
<p class="fb" aria-live="polite"></p>
${q.explain.trim() ? `<p class="ex" hidden>${inline(q.explain)}</p>` : ''}
<details><summary>Show answer</summary><p><strong>${inline(correct)}</strong>${q.explain.trim() ? ' ' + inline(q.explain) : ''}</p></details>
</fieldset>`;
  })
  .join('\n')}
<p id="score" aria-live="polite"></p>
<button type="button" class="reset" data-act="reset">Start the quiz again</button>
</section>`
    : '';

  // Editable copy of the lesson so the file can be reopened in the editor.
  // "<" is escaped so no "</script>" can end the block early.
  const source = JSON.stringify(lesson).replace(/</g, '\\u003c');
  const title = lesson.title.trim() || 'Untitled lesson';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lesson.lang || 'en')}" dir="${lesson.dir === 'rtl' ? 'rtl' : 'ltr'}" data-lesson-id="${id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="generator" content="PocketLesson">
<title>${escapeHtml(title)}</title>
<style>${minifyCss(css)}</style>
</head>
<body>
<a class="skip" href="#${questions.length ? 'quiz' : 'lesson-text'}">${questions.length ? 'Skip to the quiz' : 'Skip to the lesson'}</a>
<main>
<h1>${inline(title)}</h1>
<p class="meta">${lesson.author.trim() ? inline(lesson.author) + ' · ' : ''}About ${readingMinutes(lesson)} min${questions.length ? ` · ${questions.length} question${questions.length === 1 ? '' : 's'}` : ''}</p>
<div class="tools" role="group" aria-label="Reading tools">
<button type="button" data-act="speak" aria-pressed="false" hidden>Read aloud</button>
<span class="sz"><button type="button" data-act="smaller">A− Smaller</button><span id="size-label" aria-live="polite">100%</span><button type="button" data-act="bigger">A+ Bigger</button></span>
</div>
<div id="lesson-text">
${renderBody(lesson.body)}
</div>
${quiz}
<footer><p>This lesson is one file. It works with no internet: save it, open it any time, or share it.</p><p>Made with PocketLesson.</p></footer>
</main>
<script type="application/json" id="${SOURCE_ID}">${source}</script>
<script>${minifyJs(runtime)}</script>
</body>
</html>
`;
}

export function byteSize(s: string): number {
  return new TextEncoder().encode(s).length;
}

/** Read a lesson back out of a file PocketLesson exported. Returns null for anything else. */
export function importLesson(html: string): Lesson | null {
  const m = html.match(new RegExp(`<script type="application/json" id="${SOURCE_ID}">([\\s\\S]*?)</script>`));
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]);
    if (typeof data?.title !== 'string' || typeof data?.body !== 'string' || !Array.isArray(data?.questions)) return null;
    return {
      title: data.title,
      author: typeof data.author === 'string' ? data.author : '',
      lang: typeof data.lang === 'string' ? data.lang : 'en',
      dir: data.dir === 'rtl' ? 'rtl' : 'ltr',
      body: data.body,
      questions: data.questions
        .filter((q: unknown) => q && typeof q === 'object')
        .map((q: Record<string, unknown>, i: number) => ({
          id: typeof q.id === 'string' && /^[\w-]+$/.test(q.id) ? q.id : `q${i + 1}`,
          prompt: String(q.prompt ?? ''),
          options: Array.isArray(q.options) ? q.options.map(String) : ['', ''],
          answer: Number.isInteger(q.answer) ? (q.answer as number) : 0,
          explain: String(q.explain ?? ''),
        })),
    };
  } catch {
    return null;
  }
}

/** Rough time to download over a slow link; shown to teachers as an estimate. */
export function downloadSeconds(bytes: number, kbps: number): number {
  return (bytes * 8) / (kbps * 1000);
}
