// Past results, kept in the browser: personal bests and the last few tests.
// Pure functions plus two guarded storage calls. A result is
//   { at, kind, wpm, raw, accuracy, consistency }
// where `kind` names the kind of test, so a 30 s test never competes with a 25 words test:
//   "time:30", "words:25+p+n@english-1000"  (+p punctuation, +n numbers, @list when not the default)

const KEY = 'thock-history';
export const MAX_RESULTS = 200;
const DEFAULT_LIST = 'english-200';

const isNumber = (n) => typeof n === 'number' && Number.isFinite(n);
const SCORES = ['at', 'wpm', 'raw', 'accuracy', 'consistency'];

export function makeKind({ mode, amount, punctuation = false, numbers = false, list = DEFAULT_LIST }) {
  return `${mode}:${amount}${punctuation ? '+p' : ''}${numbers ? '+n' : ''}${list === DEFAULT_LIST ? '' : `@${list}`}`;
}

// A short description for the results page, e.g. "words 25 · punctuation · numbers · english-1000".
export function describeKind(kind) {
  const m = /^(time|words):(\d+)((?:\+[pn])*)(?:@(.+))?$/.exec(kind);
  if (!m) return kind;
  const [, mode, amount, flags, list] = m;
  const parts = [mode === 'time' ? `time ${amount}s` : `words ${amount}`];
  if (flags.includes('+p')) parts.push('punctuation');
  if (flags.includes('+n')) parts.push('numbers');
  if (list) parts.push(list);
  return parts.join(' · ');
}

// Older saves had `seconds` instead of `kind`.
function upgrade(r) {
  if (r && typeof r.kind !== 'string' && isNumber(r.seconds)) return { ...r, kind: `time:${r.seconds}` };
  return r;
}

const isResult = (r) => r && typeof r.kind === 'string' && SCORES.every((k) => isNumber(r[k]));

export function loadHistory(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return Array.isArray(saved) ? saved.map(upgrade).filter(isResult) : [];
  } catch {
    return [];
  }
}

export function saveHistory(storage, list) {
  try {
    storage.setItem(KEY, JSON.stringify(list));
  } catch {
    // blocked storage: results are just not remembered
  }
}

// The best wpm so far for this kind of test, or null if there is none yet.
export function bestFor(list, kind) {
  const wpms = list.filter((r) => r.kind === kind).map((r) => r.wpm);
  return wpms.length ? Math.max(...wpms) : null;
}

// The newest results first, only for this kind of test.
export function recentFor(list, kind, count = 5) {
  return list.filter((r) => r.kind === kind).slice(-count).reverse();
}

// Adds a result. isBest is true when the shown (rounded) wpm beats the earlier best,
// so a tie never shows as a "new best".
export function recordResult(list, result) {
  const before = bestFor(list, result.kind);
  const isBest = before === null || Math.round(result.wpm) > Math.round(before);
  return { list: [...list, result].slice(-MAX_RESULTS), isBest, previousBest: before };
}
