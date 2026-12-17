import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';
import { byteSize, exportLesson, importLesson, renderBody } from './exporter';
import { blankQuestion, sampleLesson, validate, type Lesson } from './lesson';

function open(html: string) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://lesson.local/' });
  return dom.window;
}

describe('renderBody', () => {
  it('renders headings, lists, paragraphs and bold', () => {
    const html = renderBody('# Big\n\nOne\nline\n\n- a\n- **b**\n\n## Small');
    expect(html).toBe('<h2>Big</h2>\n<p>One line</p>\n<ul><li>a</li><li><strong>b</strong></li></ul>\n<h3>Small</h3>');
  });

  it('escapes HTML a teacher types', () => {
    expect(renderBody('<script>alert(1)</script> & <b>')).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;b&gt;</p>');
  });
});

describe('exportLesson', () => {
  const lesson = sampleLesson();
  const html = exportLesson(lesson);

  it('is one self-contained file with no network requests', () => {
    expect(html).not.toMatch(/<link\b/i);
    expect(html).not.toMatch(/\bsrc=/i);
    expect(html).not.toMatch(/https?:\/\//i);
    expect(html).not.toMatch(/@import|url\(/i);
  });

  it('inlines the real stylesheet and runtime', () => {
    expect(html).toMatch(/<style>:root\{--bg:/);
    expect(html).toContain('pocketlesson:');
  });

  it('stays far under 100 KB', () => {
    const bytes = byteSize(html);
    console.log(`sample lesson export: ${bytes} bytes`);
    expect(bytes).toBeLessThan(20_000);
  });

  it('a long lesson (about 5,000 words, 20 questions) still fits in 100 KB', () => {
    const long: Lesson = {
      ...lesson,
      body: Array.from({ length: 50 }, (_, i) => `# Part ${i}\n\n` + 'Water moves through sand and the sand traps dirt. '.repeat(10)).join('\n\n'),
      questions: Array.from({ length: 20 }, (_, i) => ({ ...lesson.questions[i % 3], id: `q${i}` })),
    };
    const bytes = byteSize(exportLesson(long));
    console.log(`long lesson export: ${bytes} bytes`);
    expect(bytes).toBeLessThan(100_000);
  });

  it('cannot be broken out of by lesson content', () => {
    const evil = { ...lesson, title: '</script><script>alert(1)</script>', body: '"><img src=x onerror=alert(1)>' };
    const out = exportLesson(evil);
    const w = open(out);
    expect(w.document.querySelectorAll('img').length).toBe(0);
    expect(w.document.querySelectorAll('script').length).toBe(2);
    expect(importLesson(out)?.title).toBe(evil.title);
  });

  it('sets language and direction for screen readers', () => {
    const w = open(exportLesson({ ...lesson, lang: 'ar', dir: 'rtl' }));
    expect(w.document.documentElement.lang).toBe('ar');
    expect(w.document.documentElement.dir).toBe('rtl');
  });

  it('round-trips through import', () => {
    expect(importLesson(html)).toEqual(lesson);
    expect(importLesson('<html>not ours</html>')).toBeNull();
  });
});

describe('quiz in the exported file', () => {
  it('checks answers, announces feedback, keeps score and remembers progress', async () => {
    const html = exportLesson(sampleLesson());
    const w = open(html);
    const d = w.document;
    const [q1, q2] = Array.from(d.querySelectorAll<HTMLFieldSetElement>('.q'));

    (q1.querySelector('.check') as HTMLButtonElement).click();
    expect(q1.querySelector('.fb')!.textContent).toBe('Choose an answer first.');

    (q1.querySelector('input[value="1"]') as HTMLInputElement).click(); // correct: 1/4
    (q1.querySelector('.check') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 80));
    expect(q1.querySelector('.fb')!.textContent).toBe('Correct.');
    expect((q1.querySelector('.ex') as HTMLElement).hidden).toBe(false);

    (q2.querySelector('input[value="1"]') as HTMLInputElement).click(); // wrong
    (q2.querySelector('.check') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 80));
    expect(q2.querySelector('.fb')!.textContent).toBe('Not quite. The answer is: 2/4.');
    expect(d.getElementById('score')!.textContent).toBe('2 of 3 answered.');

    // Progress survives a reload (same localStorage origin).
    const saved = w.localStorage.getItem('pocketlesson:' + d.documentElement.dataset.lessonId);
    expect(JSON.parse(saved!).answers).toEqual({ q1: '1', q2: '1' });
  });

  it('text size buttons change the page size', () => {
    const w = open(exportLesson(sampleLesson()));
    (w.document.querySelector('[data-act=bigger]') as HTMLButtonElement).click();
    expect(w.document.documentElement.style.fontSize).toBe('115%');
    expect(w.document.getElementById('size-label')!.textContent).toBe('115%');
  });

  it('answers are still reachable with scripts off', () => {
    const d = new JSDOM(exportLesson(sampleLesson())).window.document; // scripts not run
    expect(d.querySelectorAll('.q details').length).toBe(3);
    expect(d.querySelector('.q details')!.textContent).toContain('1/4');
  });
});

describe('accessibility (axe-core)', () => {
  it('the exported sample lesson has no axe violations', async () => {
    const w = open(exportLesson(sampleLesson()));
    w.eval(axe.source);
    // color-contrast needs real layout, which jsdom lacks; contrast is checked in a real browser instead.
    const results = await (w as unknown as { axe: typeof axe }).axe.run(w.document, {
      rules: { 'color-contrast': { enabled: false } },
    });
    const summary = results.violations.map((v) => `${v.id}: ${v.nodes.length}`);
    console.log(`axe: ${results.passes.length} rules passed, ${results.violations.length} violations`, summary);
    expect(results.violations).toEqual([]);
  });
});

describe('validate', () => {
  it('flags empty questions and missing correct answers', () => {
    const l = { ...sampleLesson(), questions: [blankQuestion()] };
    expect(validate(l).map((p) => p.message)).toEqual([
      'Question 1: write the question.',
      'Question 1: give at least two answer choices.',
      'Question 1: the correct answer choice is empty.',
    ]);
    expect(validate(sampleLesson())).toEqual([]);
  });
});
