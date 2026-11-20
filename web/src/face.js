// The face's mood, decided from the keypress log. Pure function: no screen code.
//   'ouch'  (> <)  the last key was wrong, and that was less than OUCH_MS ago
//   'happy' (^ ^)  you are on a streak of STREAK_FOR correct keys in a row
//   'calm'  (• •)  everything else

export const STREAK_FOR = 10;
export const OUCH_MS = 700;

// events: [{ t, correct }] with t in ms since the test started. elapsedMs: the same clock, now.
export function faceMood(events, elapsedMs) {
  const last = events.at(-1);
  if (!last) return 'calm';
  if (!last.correct && elapsedMs - last.t < OUCH_MS) return 'ouch';
  let run = 0;
  for (let i = events.length - 1; i >= 0 && events[i].correct; i--) run++;
  return run >= STREAK_FOR ? 'happy' : 'calm';
}
