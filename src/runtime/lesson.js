/* PocketLesson runtime. Inlined into every exported lesson.
   ES5 on purpose: it has to run on old Android browsers and WebViews.
   The lesson stays readable with this script off: answers sit in <details>. */
(function () {
  var doc = document;
  var root = doc.documentElement;
  var KEY = 'pocketlesson:' + root.getAttribute('data-lesson-id');

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: no saving */ }
  }
  function $(sel, el) { return (el || doc).querySelector(sel); }
  function $$(sel, el) { return (el || doc).querySelectorAll(sel); }
  function on(el, fn) { if (el) el.addEventListener('click', fn); }

  var state = load();
  if (!state.answers) state.answers = {};
  root.className += ' js';

  /* Text size */
  var size = typeof state.size === 'number' ? state.size : 0;
  function applySize() {
    root.style.fontSize = (100 + size * 15) + '%';
    var label = $('#size-label');
    if (label) label.textContent = Math.round(100 + size * 15) + '%';
  }
  applySize();
  on($('[data-act=bigger]'), function () { if (size < 5) { size++; state.size = size; applySize(); save(); } });
  on($('[data-act=smaller]'), function () { if (size > -1) { size--; state.size = size; applySize(); save(); } });

  /* Read aloud: uses the phone's own voice, which works offline on most devices */
  var speakBtn = $('[data-act=speak]');
  if (speakBtn) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      speakBtn.hidden = true;
    } else {
      speakBtn.hidden = false;
      var speaking = false;
      var setSpeaking = function (v) {
        speaking = v;
        speakBtn.setAttribute('aria-pressed', v ? 'true' : 'false');
        speakBtn.textContent = v ? 'Stop reading' : 'Read aloud';
      };
      on(speakBtn, function () {
        if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
        var text = $('#lesson-text');
        var u = new SpeechSynthesisUtterance(text ? (text.innerText || text.textContent) : '');
        u.lang = root.getAttribute('lang') || 'en';
        u.onend = u.onerror = function () { setSpeaking(false); };
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
        setSpeaking(true);
      });
    }
  }

  /* Quiz */
  var qs = $$('.q');
  var scoreEl = $('#score');

  function optionText(q, i) {
    var input = $('input[value="' + i + '"]', q);
    var label = input && $('label[for="' + input.id + '"]', q);
    return label ? (label.innerText || label.textContent) : '';
  }

  function show(q, chosen, announce) {
    var correct = q.getAttribute('data-a');
    var fb = $('.fb', q);
    var ex = $('.ex', q);
    var right = String(chosen) === correct;
    q.className = 'q ' + (right ? 'is-right' : 'is-wrong');
    var msg = right ? 'Correct.' : 'Not quite. The answer is: ' + optionText(q, correct) + '.';
    if (announce) {
      fb.textContent = '';
      setTimeout(function () { fb.textContent = msg; }, 50); // re-announce even if the text repeats
    } else {
      fb.textContent = msg;
    }
    if (ex) ex.hidden = false;
  }

  function updateScore() {
    var answered = 0, right = 0;
    for (var i = 0; i < qs.length; i++) {
      var id = qs[i].getAttribute('data-q');
      if (state.answers.hasOwnProperty(id)) {
        answered++;
        if (String(state.answers[id]) === qs[i].getAttribute('data-a')) right++;
      }
    }
    if (!scoreEl) return;
    scoreEl.textContent = answered === qs.length
      ? 'You got ' + right + ' of ' + qs.length + ' right.'
      : answered + ' of ' + qs.length + ' answered.';
  }

  for (var i = 0; i < qs.length; i++) {
    (function (q) {
      var id = q.getAttribute('data-q');
      on($('.check', q), function () {
        var picked = $('input:checked', q);
        if (!picked) { $('.fb', q).textContent = 'Choose an answer first.'; return; }
        state.answers[id] = picked.value;
        save();
        show(q, picked.value, true);
        updateScore();
      });
      if (state.answers.hasOwnProperty(id)) {
        var prev = $('input[value="' + state.answers[id] + '"]', q);
        if (prev) { prev.checked = true; show(q, state.answers[id], false); }
      }
    })(qs[i]);
  }

  on($('[data-act=reset]'), function () {
    state.answers = {};
    save();
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i];
      q.className = 'q';
      var picked = $('input:checked', q);
      if (picked) picked.checked = false;
      $('.fb', q).textContent = '';
      var ex = $('.ex', q);
      if (ex) ex.hidden = true;
    }
    updateScore();
    var first = $('.q input');
    if (first) first.focus();
  });

  if (qs.length) updateScore();
})();
