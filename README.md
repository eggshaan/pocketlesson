# PocketLesson

**Write a lesson once. Share one small file that works on any phone with no internet.**

**Live editor:** https://pocketlesson-editor.vercel.app (click **Load sample**, then **Save lesson file**, then open the file in airplane mode).

Built for [AccessED Hacks](https://accessed-hacks.devpost.com/) (theme door: *Connect*: offline, low-bandwidth, older and shared devices).

## The barrier

Most learning apps assume a steady connection and a recent phone. A student who shares an old Android phone with family, has a few MB of prepaid data, or loses signal on the way home can't open a lesson that streams from a server, needs an app install, or downloads 2 MB of JavaScript before showing any text.

**Before:** the teacher posts a link to an online quiz. The student taps it at home with no signal and sees an error page.

**After:** the teacher writes the same lesson in PocketLesson and sends one `.html` file of about 13 KB in the class WhatsApp group. It takes about 2 seconds to arrive on a weak 2G connection. The student opens it in the phone's browser in airplane mode and reads it, hears it read aloud, makes the text bigger, takes the quiz, and gets feedback on each answer. Their progress stays on the phone.

## What it does

**Editor (for teachers)**
- Write the lesson with light formatting (`#` heading, `-` list, `**bold**`) and multiple-choice questions with explanations.
- Pick the lesson language (sets `lang` and right-to-left direction for Arabic and Urdu, so screen readers and the read-aloud voice pronounce it correctly).
- Live phone-sized preview of the exact file students will get.
- File-size meter against a 100 KB budget, with an estimated send time on a 50 kbps link.
- Save the lesson as one `.html` file, or use **Share…** on phones that support sharing files.
- **Open a lesson file** to edit a lesson you or a colleague exported earlier (each file carries its own editable copy).
- A list of problems that link to the field to fix (empty question, missing correct answer).
- Drafts are kept in the browser only. Nothing is uploaded.

**Exported lesson file (for students)**
- One HTML file: inline CSS and JS, no fonts, images, CDNs or network requests of any kind.
- The lesson text is rendered to static HTML, so it reads fine even with JavaScript turned off. Answers are then in "Show answer" disclosures.
- Quiz with an announced result for every answer (`aria-live`), explanations, running score, "start again", and progress saved on the device (`localStorage`).
- Read aloud with the phone's built-in voice (Web Speech API; on most phones it works offline. The button hides itself where speech isn't available).
- Text size buttons (85% to 175%), remembered per lesson.
- Light and dark mode follow the phone's setting. 44 px touch targets, visible keyboard focus, skip link, real `<fieldset>`/`<legend>` radio groups, reduced-motion support.
- Runtime written in ES5 so it runs on old Android browsers and WebViews.

## Testing evidence

Run `npm test` (Vitest + jsdom + axe-core). 14 tests:

| Check | Result |
|---|---|
| Sample lesson file size | **12.9 KB** |
| Long lesson (about 5,000 words, 20 questions) | 81.5 KB, under the 100 KB budget |
| Network requests in exported file | none (no `src=`, `<link>`, `url(`, `http`) |
| axe-core on exported lesson (jsdom) | 0 violations (contrast skipped: jsdom has no layout) |
| axe-core in Chrome, phone width, **light and dark** mode, including contrast and target size | 0 violations, 37 rules passing |
| axe-core on the editor (Chrome) | 0 violations |
| Quiz: check, wrong-answer message, score, saved progress | passes |
| Lesson text that tries to inject HTML or `</script>` | escaped, cannot run |
| Export, then reopen in editor | identical lesson |

**Not yet tested:** a real low-end Android phone, real screen reader sessions with VoiceOver or TalkBack users, and teachers or students outside the team. Those are the next step.

## Limitations

- Quiz answers are in the file's source (`data-a`), so it suits practice, not graded tests.
- Only multiple-choice questions, and no images yet. Images would blow the size budget unless heavily compressed.
- The editable copy embedded in each file roughly doubles the size of the lesson text. A long lesson is about 80 KB instead of about 50 KB.
- Read-aloud quality and offline availability depend on the voices installed on the phone.
- Some phones' file managers open `.html` files in a viewer rather than the browser. The student may need to choose "Open with: Chrome".
- The editor itself needs a connection to load the first time. It is a normal web page, not yet an offline app.

## Run it

```bash
npm install
npm run dev      # editor at http://localhost:5173
npm test         # tests, file sizes and axe results
npm run build    # static site in dist/
```

## Credits and disclosure

- Built during AccessED Hacks, December 16–20, 2026. No code existed before the event.
- **AI assistance:** built with Claude Code (Anthropic). Claude proposed three project ideas and I picked this one. The code, tests and this README were largely generated by Claude with my direction and review.
- Libraries: React and Vite (editor), Vitest, jsdom and axe-core (testing only; none are in the exported lesson files).
- The sample lesson is invented. No real student data is used anywhere.

## License

MIT
