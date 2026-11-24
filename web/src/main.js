// The typing test page: connects the keyboard, the shared engine (core/engine.js)
// and the page. All typing rules and numbers live in the engine; this file only
// shows them.

import './style.css';
import { TimedSession, loadWordList } from '../../core/engine.js';
import { charStates } from './words-view.js';
import { faceMood } from './face.js';
import { createAmbient } from './ambient.js';
import { loadSettings, saveSettings, AMOUNTS } from './settings.js';
import { loadHistory, saveHistory, recordResult, bestFor, recentFor, makeKind, describeKind } from './history.js';
import { graphModel, drawGraph, errorsPerSecond } from './graph.js';
import { createSound } from './sound.js';

// What the browser remembers: settings and past results. Browsers can refuse even
// the lookup of localStorage, so it is fetched inside try.
let store = null;
try { store = window.localStorage; } catch { /* stays null */ }
const settings = loadSettings(store);
let history = loadHistory(store);

// ?time=45 in the address (5 to 300 seconds) overrides the options until one of them is clicked.
function urlSeconds() {
  const seconds = Number(new URLSearchParams(location.search).get('time'));
  return Number.isInteger(seconds) && seconds >= 5 && seconds <= 300 ? seconds : null;
}
let urlOverride = urlSeconds();

const sound = createSound();
sound.enabled = settings.sound;

const $ = (id) => document.getElementById(id);
const el = {
  test: $('test'),
  words: $('words'),
  caret: $('caret'),
  hint: $('hint'),
  result: $('result'),
  resultList: $('result-list'),
  time: $('timer'),
  resultWpm: $('result-wpm'),
  wpm: $('hud-wpm'),
  raw: $('hud-raw'),
  acc: $('hud-acc'),
  cons: $('hud-cons'),
  face: $('face'),
  ringAcc: $('ring-acc'),
  ringCons: $('ring-cons'),
  streakNow: $('streak-now'),
  streakBest: $('streak-best'),
  options: $('options'),
  amounts: $('amounts'),
  resultFlag: $('result-flag'),
  resultGraph: $('result-graph'),
  settings: $('settings'),
  panel: $('panel'),
};

let session = null;
let wordEls = []; // one element per word, in order
let timer = null;
let idleTimer = null;
let resultShown = false;
let kind = ''; // the kind of the running test, as saved in the history

// ---------- words and caret ----------

function renderWord(index) {
  const node = wordEls[index];
  if (!node) return;
  const input = session.input;
  const target = input.words[index];
  const finished = index < input.wordIndex;
  const typed = finished ? input.typedWords[index] : index === input.wordIndex ? input.current : '';
  node.replaceChildren(
    ...charStates(target, typed, finished).map(({ char, state }) => {
      const span = document.createElement('span');
      span.className = `ch ${state}`;
      span.textContent = char;
      return span;
    }),
  );
}

// Makes sure every word of the stream has an element (the engine adds words as you type).
function syncWords() {
  const input = session.input;
  while (wordEls.length < input.words.length) {
    const node = document.createElement('span');
    node.className = 'word';
    el.words.append(node, ' ');
    wordEls.push(node);
    renderWord(wordEls.length - 1);
  }
  const i = input.wordIndex;
  for (let k = i - 1; k <= i + 1; k++) renderWord(k);
}

// Scrolls so the current line is the second of three, and puts the caret under the next letter.
function placeCaretAndScroll() {
  const input = session.input;
  const word = wordEls[input.wordIndex];
  const lineHeight = parseFloat(getComputedStyle(el.words).lineHeight);
  const offset = Math.max(0, word.offsetTop - lineHeight);
  el.words.style.transform = `translateY(${-offset}px)`;

  const letters = word.children;
  const at = input.current.length;
  const onLetter = at < letters.length;
  const ref = onLetter ? letters[at] : letters[letters.length - 1];
  const x = ref.offsetLeft + (onLetter ? 0 : ref.offsetWidth);
  if (settings.caret === 'underline') {
    el.caret.style.width = `${ref.offsetWidth}px`;
    el.caret.style.height = '';
    el.caret.style.transform = `translate(${x}px, ${ref.offsetTop + ref.offsetHeight}px)`;
  } else {
    el.caret.style.width = settings.caret === 'bar' ? '' : `${ref.offsetWidth}px`;
    el.caret.style.height = `${ref.offsetHeight}px`;
    el.caret.style.transform = `translate(${x}px, ${ref.offsetTop}px)`;
  }
}

// ---------- numbers ----------

function updateHud() {
  const live = session.liveStats();
  el.time.textContent =
    session.mode === 'time' ? String(Math.ceil(session.remainingMs / 1000)) : `${session.input.wordIndex}/${session.wordCount}`;
  el.wpm.textContent = String(Math.round(live.wpm));
  el.raw.textContent = String(Math.round(live.raw));
  el.acc.textContent = `${Math.floor(live.accuracy)}%`;
  el.cons.textContent = live.consistency === null ? '\u2013' : `${Math.round(live.consistency)}%`;
  el.ringAcc.style.setProperty('--pct', String(Math.floor(live.accuracy)));
  el.ringCons.style.setProperty('--pct', String(live.consistency === null ? 0 : Math.round(live.consistency)));
  el.face.className = faceMood(session.input.events, session.elapsedMs);
  el.streakNow.textContent = String(live.streak.current);
  el.streakBest.textContent = String(live.streak.best);
}

// Cut (not rounded) to one decimal, so 99.96% never shows as 100.0%.
const cutOneDecimal = (n) => (Math.floor(n * 10 + 1e-9) / 10).toFixed(1);

function showResult() {
  if (resultShown) return;
  resultShown = true;
  clearInterval(timer);
  const r = session.result;
  const label = describeKind(kind);

  // Remember the result (a test with no correct word is not worth keeping), then look up the bests.
  let isBest = false;
  if (r.wpm > 0) {
    const entry = { at: Date.now(), kind, wpm: r.wpm, raw: r.raw, accuracy: r.accuracy, consistency: r.consistency };
    const out = recordResult(history, entry);
    history = out.list;
    isBest = out.isBest;
    saveHistory(store, history);
  }
  const best = bestFor(history, kind);
  const recent = recentFor(history, kind, 5);

  el.resultWpm.textContent = String(Math.round(r.wpm));
  el.resultFlag.hidden = !isBest;
  drawGraph(el.resultGraph, graphModel(r.perSecond, errorsPerSecond(session.input.events, r.perSecond.length)));
  const rows = [
    ['raw wpm', Math.round(r.raw)],
    ['accuracy', `${cutOneDecimal(r.accuracy)}%`],
    ['consistency', `${Math.round(r.consistency)}%`],
    ['best streak', r.streak.best],
    ['keys right / wrong', `${r.correctKeys} / ${r.incorrectKeys}`],
    ['letters right / wrong / extra / missed', `${r.chars.correct} / ${r.chars.incorrect} / ${r.chars.extra} / ${r.chars.missed}`],
    ['personal best', best === null ? '\u2013' : `${Math.round(best)} wpm`],
    [`recent (${label})`, recent.map((x) => Math.round(x.wpm)).join(' \u00b7 ') || '\u2013'],
    ['test', label],
    ...(r.mode === 'words' ? [['time taken', `${(r.durationMs / 1000).toFixed(1)}s`]] : []),
  ];
  el.resultList.replaceChildren(
    ...rows.flatMap(([label, value]) => {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = String(value);
      return [dt, dd];
    }),
  );
  el.test.hidden = true;
  el.result.hidden = false;
  document.body.classList.add('done'); // hides the live numbers: the results show them
}

// ---------- the test ----------

function refresh() {
  if (session.state === 'finished') {
    updateHud();
    showResult();
    return;
  }
  syncWords();
  placeCaretAndScroll();
  updateHud();
  el.time.classList.toggle('live', session.state === 'running');
  document.body.classList.toggle('running', session.state === 'running'); // hides the length pills mid-test
  el.hint.style.visibility = session.state === 'idle' ? 'visible' : 'hidden';
}

function startTest() {
  clearInterval(timer);
  const words = settings.mode === 'words';
  const seconds = urlOverride ?? settings.time;
  session = new TimedSession({
    list: loadWordList(settings.list),
    punctuation: settings.punctuation,
    numbers: settings.numbers,
    ...(words && urlOverride === null ? { wordCount: settings.words } : { durationMs: seconds * 1000 }),
  });
  kind = makeKind({
    mode: session.mode,
    amount: session.mode === 'words' ? session.wordCount : seconds,
    punctuation: settings.punctuation,
    numbers: settings.numbers,
    list: settings.list,
  });
  resultShown = false;
  document.body.classList.remove('typing', 'done');
  wordEls = [];
  el.words.replaceChildren(el.caret);
  el.words.style.transform = '';
  el.result.hidden = true;
  el.test.hidden = false;
  refresh();
  timer = setInterval(() => {
    session.tick();
    refresh();
  }, 100);
}

// While keys are coming in the caret stays solid and the mouse pointer hides;
// when you pause the caret blinks, and moving the mouse brings the pointer back.
function markTyping() {
  document.body.classList.add('typing');
  el.caret.classList.add('moving');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => el.caret.classList.remove('moving'), 600);
}
window.addEventListener('mousemove', () => document.body.classList.remove('typing'));

window.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    setPanel(el.settings.hidden);
    return;
  }
  if (!el.settings.hidden) return; // the settings panel is open: keys do not reach the test
  if (e.key === 'Tab') {
    e.preventDefault();
    startTest();
    return;
  }
  if (session.state === 'finished') {
    if (e.key === 'Enter') startTest();
    return;
  }
  if (e.key === 'Backspace') {
    e.preventDefault();
    if (e.ctrlKey || e.altKey || e.metaKey) session.deleteWord();
    else session.backspace();
    sound.play('back');
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
    e.preventDefault(); // stops the space bar from scrolling the page
    const before = session.input.events.length;
    session.press(e.key);
    const events = session.input.events;
    if (events.length > before) sound.play(e.key === ' ' ? 'space' : events.at(-1).correct ? 'key' : 'error');
  } else {
    return; // arrows, shift alone, function keys and so on are ignored
  }
  markTyping();
  session.tick(); // a key that arrives after time is up ends the test
  refresh();
});

// ---------- settings panel (remembered between visits) ----------

const ambient = createAmbient($('rain'));

function applySettings() {
  const body = document.body;
  body.dataset.theme = settings.theme;
  body.classList.toggle('streaks', settings.streaks);
  body.classList.toggle('no-face', !settings.face);
  body.classList.toggle('no-stats', !settings.stats);
  body.dataset.size = settings.size;
  body.dataset.caret = settings.caret;
  sound.enabled = settings.sound;
  ambient.set(settings.ambience); // after the theme, which sets the particle colour
  for (const row of el.panel.querySelectorAll('.row')) {
    for (const b of row.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.value === String(settings[row.dataset.key])));
    }
  }
}

function setPanel(open) {
  el.settings.hidden = !open;
  document.body.classList.toggle('panel-open', open);
}

$('gear').addEventListener('click', (e) => {
  setPanel(el.settings.hidden);
  e.currentTarget.blur();
});
el.settings.addEventListener('click', (e) => {
  if (e.target === el.settings) return setPanel(false); // a click outside the card closes it
  const b = e.target.closest('button');
  const row = e.target.closest('.row');
  if (!b || !row) return;
  const key = row.dataset.key;
  const v = b.dataset.value;
  settings[key] = v === 'true' ? true : v === 'false' ? false : v;
  saveSettings(store, settings);
  applySettings();
  if (key === 'sound' && settings.sound) sound.play('key'); // a sample, so you can hear that it is on
  if (session.state !== 'finished') refresh(); // text size and caret change where the caret sits
  b.blur();
});

// The options row: punctuation, numbers, time or words, how many, and which word list.
function showOptions() {
  const mode = urlOverride === null ? settings.mode : 'time';
  const amount = urlOverride === null ? settings[mode] : urlOverride;
  el.amounts.replaceChildren(
    ...AMOUNTS[mode].map((n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.tabIndex = -1;
      b.dataset.amount = String(n);
      b.textContent = String(n);
      b.setAttribute('aria-pressed', String(n === amount));
      return b;
    }),
  );
  for (const b of el.options.querySelectorAll('[data-toggle]')) b.setAttribute('aria-pressed', String(settings[b.dataset.toggle]));
  for (const b of el.options.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  for (const b of el.options.querySelectorAll('[data-list]')) b.setAttribute('aria-pressed', String(b.dataset.list === settings.list));
}

// One click handler for the whole row: any change saves the choice and starts a fresh test.
el.options.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { toggle, mode, list, amount } = b.dataset;
  if (mode && urlOverride !== null) {
    urlOverride = null; // the address said ?time=N; a click on the options takes over
  }
  if (toggle) settings[toggle] = !settings[toggle];
  else if (mode) settings.mode = mode;
  else if (list) settings.list = list;
  else if (amount) {
    if (urlOverride !== null) settings.mode = 'time'; // the row was showing the ?time=N test
    urlOverride = null;
    settings[settings.mode] = Number(amount);
  } else return;
  saveSettings(store, settings);
  showOptions();
  startTest();
  b.blur(); // keep the keyboard on the test
});

applySettings();
showOptions();
startTest();
