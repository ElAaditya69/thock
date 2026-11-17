// Prints the typing screen in three situations (no real terminal needed), so you can
// check how it looks. Run with: npm run preview:screen
import { TimedSession } from '../src/engine/session.js';
import { createRng } from '../src/engine/words.js';
import { renderTestScreen } from '../src/ui/screens/test-screen.js';
import { theme, paint } from '../src/ui/theme.js';

let now = 1000;
const session = new TimedSession({ durationMs: 30000, rng: createRng(7), now: () => now });
const size = { cols: 76, rows: 11 };

function typeText(text) {
  for (const ch of text) session.press(ch);
}
function typeWord() {
  typeText(session.input.targetWord + ' ');
}
function show(title) {
  console.log('\n' + paint(`--- ${title} ---`, theme.label));
  for (const line of renderTestScreen(session, size)) console.log(line);
}

show('before typing');

for (let i = 0; i < 4; i++) typeWord();
const wrong = session.input.targetWord;
typeText('x' + wrong.slice(1) + ' '); // a wrong first letter
typeText(session.input.targetWord + 'zz '); // two extra letters
typeText(session.input.targetWord.slice(0, 2) + ' '); // space too early
typeText(session.input.targetWord.slice(0, 2)); // half a word, caret in the middle
now += 9000;
show('mid-test: a mistake, extra letters, a skipped word');

typeText(session.input.targetWord.slice(2) + ' ');
for (let i = 0; i < 16; i++) typeWord();
now += 7000;
show('later: the lines have scrolled');
