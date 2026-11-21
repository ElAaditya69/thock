// The typing test page: connects the keyboard, the shared engine (core/engine.js)
// and the page. All typing rules and numbers live in the engine; this file only
// shows them.

import './style.css';
import { TimedSession } from '../../core/engine.js';
import { charStates } from './words-view.js';
import { faceMood } from './face.js';
import { createRain } from './rain.js';
import { loadSettings, saveSettings } from './settings.js';
import { loadHistory, saveHistory, recordResult, bestFor, recentFor } from './history.js';
import { graphModel, drawGraph, errorsPerSecond } from './graph.js';
import { createSound } from './sound.js';

// What the browser remembers: settings and past results. Browsers can refuse even
// the lookup of localStorage, so it is fetched inside try.
let store = null;
try { store = window.localStorage; } catch { /* stays null */ }
const settings = loadSettings(store);
let history = loadHistory(store);

// Test length: ?time=60 in the address (5 to 300) wins, otherwise the length picked with the pills.
function urlSeconds() {
  const seconds = Number(new URLSearchParams(location.search).get('time'));
  return Number.isInteger(seconds) && seconds >= 5 && seconds <= 300 ? seconds : null;
}
let durationMs = (urlSeconds() ?? settings.time) * 1000;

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
  lengths: $('lengths'),
  resultFlag: $('result-flag'),
  resultGraph: $('result-graph'),
};

let session = null;
let wordEls = []; // one element per word, in order
let timer = null;
let idleTimer = null;
let resultShown = false;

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
  el.caret.style.width = `${ref.offsetWidth}px`;
  el.caret.style.transform = `translate(${ref.offsetLeft + (onLetter ? 0 : ref.offsetWidth)}px, ${
    ref.offsetTop + ref.offsetHeight
  }px)`;
}

// ---------- numbers ----------

function updateHud() {
  const live = session.liveStats();
  el.time.textContent = String(Math.ceil(session.remainingMs / 1000));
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
  const seconds = Math.round(r.durationMs / 1000);

  // Remember the result (a test with no correct word is not worth keeping), then look up the bests.
  let isBest = false;
  if (r.wpm > 0) {
    const entry = { at: Date.now(), seconds, wpm: r.wpm, raw: r.raw, accuracy: r.accuracy, consistency: r.consistency };
    const out = recordResult(history, entry);
    history = out.list;
    isBest = out.isBest;
    saveHistory(store, history);
  }
  const best = bestFor(history, seconds);
  const recent = recentFor(history, seconds, 5);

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
    [`recent (${seconds}s tests)`, recent.map((x) => Math.round(x.wpm)).join(' \u00b7 ') || '\u2013'],
    ['time', `${seconds}s`],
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
  syncWords();
  placeCaretAndScroll();
  updateHud();
  el.time.classList.toggle('live', session.state === 'running');
  document.body.classList.toggle('running', session.state === 'running'); // hides the length pills mid-test
  el.hint.style.visibility = session.state === 'idle' ? 'visible' : 'hidden';
  if (session.state === 'finished') showResult();
}

function startTest() {
  clearInterval(timer);
  session = new TimedSession({ durationMs });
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

// ---------- the pill switches and the test length (remembered between visits) ----------

const rain = createRain($('rain'));
const switches = ['rain', 'streaks', 'sound'];

function applySettings() {
  document.body.classList.toggle('rain', settings.rain);
  document.body.classList.toggle('streaks', settings.streaks);
  for (const key of switches) $(`toggle-${key}`).setAttribute('aria-pressed', String(settings[key]));
  sound.enabled = settings.sound;
  if (settings.rain) rain.start();
  else rain.stop();
}

for (const key of switches) {
  $(`toggle-${key}`).addEventListener('click', (e) => {
    settings[key] = !settings[key];
    saveSettings(store, settings);
    applySettings();
    if (key === 'sound') sound.play('key'); // a sample, so you can hear that it is on
    e.currentTarget.blur(); // keep the keyboard on the test
  });
}

function showLengths() {
  for (const b of el.lengths.querySelectorAll('.opt')) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.time) * 1000 === durationMs));
  }
}

for (const b of el.lengths.querySelectorAll('.opt')) {
  b.addEventListener('click', (e) => {
    settings.time = Number(b.dataset.time);
    saveSettings(store, settings);
    durationMs = settings.time * 1000;
    showLengths();
    startTest();
    e.currentTarget.blur();
  });
}

applySettings();
showLengths();
startTest();
