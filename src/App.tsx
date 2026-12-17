import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { byteSize, downloadSeconds, exportLesson, importLesson } from './exporter';
import { LANGUAGES, blankLesson, blankQuestion, sampleLesson, validate, type Lesson, type Question } from './lesson';

const DRAFT_KEY = 'pocketlesson:draft';
const BUDGET = 100_000;
const SLOW_KBPS = 50; // a weak 2G (EDGE) connection

function loadDraft(): Lesson {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as Lesson;
  } catch {
    /* ignore a corrupt draft */
  }
  return sampleLesson();
}

function fileName(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return (slug || 'lesson') + '.html';
}

function formatBytes(n: number): string {
  return n < 1000 ? `${n} bytes` : `${(n / 1000).toFixed(1)} KB`;
}

export default function App() {
  const [lesson, setLesson] = useState<Lesson>(loadDraft);
  const [status, setStatus] = useState('');
  const [phone, setPhone] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(lesson));
    } catch {
      /* storage full or blocked */
    }
  }, [lesson]);

  const html = useMemo(() => exportLesson(lesson), [lesson]);
  const bytes = byteSize(html);
  const problems = validate(lesson);
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    'canShare' in navigator &&
    navigator.canShare?.({ files: [new File(['x'], 'x.html', { type: 'text/html' })] });

  const update = (patch: Partial<Lesson>) => setLesson((l) => ({ ...l, ...patch }));
  const updateQ = (id: string, patch: Partial<Question>) =>
    setLesson((l) => ({ ...l, questions: l.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) }));
  const moveQ = (i: number, by: number) =>
    setLesson((l) => {
      const qs = [...l.questions];
      const [q] = qs.splice(i, 1);
      qs.splice(i + by, 0, q);
      return { ...l, questions: qs };
    });

  function download() {
    if (problems.length) {
      focusField(problems[0].field);
      setStatus(`Fix ${problems.length} problem${problems.length === 1 ? '' : 's'} before saving the lesson.`);
      return;
    }
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName(lesson.title);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Saved ${a.download} (${formatBytes(bytes)}).`);
  }

  async function share() {
    if (problems.length) return download();
    const file = new File([html], fileName(lesson.title), { type: 'text/html' });
    try {
      await navigator.share({ files: [file], title: lesson.title });
      setStatus('Shared.');
    } catch {
      /* user cancelled */
    }
  }

  async function openFile(file: File) {
    const text = await file.text();
    const imported = importLesson(text);
    if (imported) {
      setLesson(imported);
      setStatus(`Opened “${imported.title}” for editing.`);
    } else {
      setStatus('That file is not a PocketLesson lesson, so it could not be opened.');
    }
  }

  return (
    <div className="app">
      <a className="skip" href="#editor">
        Skip to the editor
      </a>
      <header className="top">
        <div>
          <h1>PocketLesson</h1>
          <p className="tag">Write a lesson once. Share one small file that works on any phone with no internet.</p>
        </div>
        <div className="actions">
          <button type="button" onClick={() => { setLesson(sampleLesson()); setStatus('Loaded the sample lesson.'); }}>
            Load sample
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm('Start a new, empty lesson? The current one will be replaced.')) {
                setLesson(blankLesson());
                setStatus('Started a new lesson.');
              }
            }}
          >
            New lesson
          </button>
          <button type="button" onClick={() => fileInput.current?.click()}>
            Open a lesson file
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".html,text/html"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void openFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </header>

      <p className="status" role="status" aria-live="polite">
        {status}
      </p>

      <div className="cols">
        <main id="editor" className="editor" tabIndex={-1}>
          <h2>1. Write the lesson</h2>
          <Field label="Lesson title" id="title">
            <input id="title" value={lesson.title} onChange={(e) => update({ title: e.target.value })} />
          </Field>
          <Field label="Teacher or source (optional)" id="author">
            <input id="author" value={lesson.author} onChange={(e) => update({ author: e.target.value })} />
          </Field>
          <Field label="Language of the lesson" id="lang" hint="Screen readers and the read-aloud voice use this.">
            <select
              id="lang"
              aria-describedby="lang-hint"
              value={lesson.lang}
              onChange={(e) => {
                const l = LANGUAGES.find((x) => x.tag === e.target.value)!;
                update({ lang: l.tag, dir: l.dir });
              }}
            >
              {LANGUAGES.map((l) => (
                <option key={l.tag} value={l.tag}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Lesson text"
            id="body"
            hint="Start a line with # for a heading, ## for a smaller heading, - for a list item. Wrap words in **double stars** for bold. Leave a blank line between paragraphs."
          >
            <textarea
              id="body"
              aria-describedby="body-hint"
              rows={14}
              dir={lesson.dir}
              lang={lesson.lang}
              value={lesson.body}
              onChange={(e) => update({ body: e.target.value })}
            />
          </Field>

          <h2>2. Add quiz questions</h2>
          <ol className="qlist">
            {lesson.questions.map((q, i) => (
              <li key={q.id}>
                <QuestionEditor
                  q={q}
                  n={i + 1}
                  total={lesson.questions.length}
                  lesson={lesson}
                  onChange={(patch) => updateQ(q.id, patch)}
                  onMove={(by) => moveQ(i, by)}
                  onRemove={() => update({ questions: lesson.questions.filter((x) => x.id !== q.id) })}
                />
              </li>
            ))}
          </ol>
          <button type="button" className="add" onClick={() => update({ questions: [...lesson.questions, blankQuestion()] })}>
            + Add a question
          </button>
        </main>

        <aside className="side" aria-labelledby="export-h">
          <h2 id="export-h">3. Save and share</h2>
          <div className="meter">
            <p>
              File size: <strong>{formatBytes(bytes)}</strong> of a {formatBytes(BUDGET)} budget
            </p>
            <div className="bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (bytes / BUDGET) * 100)}%` }} />
            </div>
            <p className="muted">
              About {Math.max(1, Math.round(downloadSeconds(bytes, SLOW_KBPS)))} s to send on a weak 2G connection (
              {SLOW_KBPS} kbps). After that it works with no signal at all.
            </p>
          </div>

          {problems.length > 0 && (
            <div className="problems">
              <h3>Fix before saving</h3>
              <ul>
                {problems.map((p) => (
                  <li key={p.field + p.message}>
                    <a href={`#${p.field}`} onClick={(e) => { e.preventDefault(); focusField(p.field); }}>
                      {p.message}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="exports">
            <button type="button" className="primary" onClick={download} aria-describedby="save-hint">
              Save lesson file
            </button>
            {canShareFiles && (
              <button type="button" onClick={share}>
                Share…
              </button>
            )}
          </div>
          <p id="save-hint" className="muted">
            Send the file by WhatsApp, Bluetooth, email or a USB stick. Students open it in any browser, online or not.
          </p>

          <div className="preview-head">
            <h3>Preview</h3>
            <label className="inline">
              <input type="checkbox" checked={phone} onChange={(e) => setPhone(e.target.checked)} /> Phone width
            </label>
          </div>
          <div className={phone ? 'frame phone' : 'frame'}>
            <iframe title="Preview of the exported lesson" srcDoc={html} sandbox="allow-scripts" />
          </div>
        </aside>
      </div>
      <footer className="foot">
        <p>
          Lessons are saved only in this browser and in the files you download. Nothing is uploaded. Use made-up examples, not real student
          records.
        </p>
      </footer>
    </div>
  );
}

function focusField(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ block: 'center' });
    el.focus();
  }
}

function Field({ label, id, hint, children }: { label: string; id: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {children}
    </div>
  );
}

function QuestionEditor({
  q,
  n,
  total,
  lesson,
  onChange,
  onMove,
  onRemove,
}: {
  q: Question;
  n: number;
  total: number;
  lesson: Lesson;
  onChange: (p: Partial<Question>) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}) {
  const group = useId();
  const setOption = (i: number, v: string) => onChange({ options: q.options.map((o, j) => (j === i ? v : o)) });
  const removeOption = (i: number) =>
    onChange({
      options: q.options.filter((_, j) => j !== i),
      answer: q.answer === i ? 0 : q.answer > i ? q.answer - 1 : q.answer,
    });

  return (
    <fieldset className="qedit">
      <legend>Question {n}</legend>
      <div className="field">
        <label htmlFor={`q-${q.id}-prompt`}>Question</label>
        <textarea
          id={`q-${q.id}-prompt`}
          rows={2}
          dir={lesson.dir}
          lang={lesson.lang}
          value={q.prompt}
          onChange={(e) => onChange({ prompt: e.target.value })}
        />
      </div>
      <fieldset className="opts">
        <legend>Answer choices (select the correct one)</legend>
        {q.options.map((o, i) => (
          <div className="optrow" key={i}>
            <input
              type="radio"
              name={group}
              id={`${group}-c${i}`}
              checked={q.answer === i}
              onChange={() => onChange({ answer: i })}
              aria-label={`Choice ${i + 1} is correct`}
            />
            <input
              id={`q-${q.id}-opt-${i}`}
              aria-label={`Choice ${i + 1}`}
              dir={lesson.dir}
              lang={lesson.lang}
              value={o}
              onChange={(e) => setOption(i, e.target.value)}
            />
            {q.options.length > 2 && (
              <button type="button" className="icon" onClick={() => removeOption(i)} aria-label={`Remove choice ${i + 1}`}>
                ×
              </button>
            )}
          </div>
        ))}
        {q.options.length < 6 && (
          <button type="button" className="link" onClick={() => onChange({ options: [...q.options, ''] })}>
            + Add a choice
          </button>
        )}
      </fieldset>
      <div className="field">
        <label htmlFor={`q-${q.id}-explain`}>Why is it correct? (shown after answering, optional)</label>
        <textarea
          id={`q-${q.id}-explain`}
          rows={2}
          dir={lesson.dir}
          lang={lesson.lang}
          value={q.explain}
          onChange={(e) => onChange({ explain: e.target.value })}
        />
      </div>
      <div className="qtools">
        <button type="button" disabled={n === 1} onClick={() => onMove(-1)} aria-label={`Move question ${n} up`}>
          ↑ Up
        </button>
        <button type="button" disabled={n === total} onClick={() => onMove(1)} aria-label={`Move question ${n} down`}>
          ↓ Down
        </button>
        <button type="button" className="danger" onClick={onRemove} aria-label={`Delete question ${n}`}>
          Delete
        </button>
      </div>
    </fieldset>
  );
}
