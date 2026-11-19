// Turns one target word and what was typed against it into a list of letters,
// each with a state the page can color. Pure function: no page code, easy to test.
//
// States:
//   correct   typed right
//   incorrect typed in this place but wrong (shows the letter that was expected)
//   extra     typed past the end of the word (shows the letter that was typed)
//   untyped   not reached yet
//   missed    left out in a word that was skipped past (finished = true)
export function charStates(target, typed, finished = false) {
  const out = [];
  const length = Math.max(target.length, typed.length);
  for (let i = 0; i < length; i++) {
    if (i < typed.length) {
      if (i < target.length) {
        out.push({ char: target[i], state: typed[i] === target[i] ? 'correct' : 'incorrect' });
      } else {
        out.push({ char: typed[i], state: 'extra' });
      }
    } else {
      out.push({ char: target[i], state: finished ? 'missed' : 'untyped' });
    }
  }
  return out;
}
