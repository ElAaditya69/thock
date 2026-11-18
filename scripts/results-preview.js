// Plays a made-up 30 second test (about 100 wpm, a few mistakes, one pause) and prints
// the results screen at three terminal sizes. Run with: node scripts/results-preview.js
import { TimedSession } from '../src/engine/session.js';
import { createRng } from '../src/engine/words.js';
import { renderResultsScreen } from '../src/ui/screens/results-screen.js';
import { theme, paint } from '../src/ui/theme.js';

let now = 1000;
const session = new TimedSession({ durationMs: 30000, rng: createRng(11), now: () => now });

// About 9 keys per second, with a slow stretch around second 12, a wrong letter every
// 14th key, an extra letter every 29th and an early space now and then.
let key = 0;
while (session.state !== 'finished') {
  const slow = now - 1000 > 11000 && now - 1000 < 13500;
  now += slow ? 330 : 105;
  key += 1;
  const target = session.input.targetWord;
  const at = session.input.current.length;
  if (key % 41 === 0 && at >= 2) session.press(' ');
  else if (key % 14 === 0 && at < target.length) session.press('#');
  else if (at < target.length) session.press(target[at]);
  else if (key % 29 === 0) session.press('z');
  else session.press(' ');
  session.tick();
}

for (const size of [{ cols: 80, rows: 24 }, { cols: 80, rows: 18 }, { cols: 50, rows: 20 }]) {
  console.log('\n' + paint(`--- ${size.cols} x ${size.rows} ---`, theme.label));
  for (const line of renderResultsScreen(session.result, size)) console.log(line);
}
