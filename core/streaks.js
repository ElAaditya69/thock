// Streaks: runs of correct keypresses in a row.
// A mistake ends the streak, and it stays ended even if the letter is deleted,
// because mistakes stay in the keypress log. Pure function: no screen code.

// events: [{ t, key, correct }]. Returns the streak running right now and the best one.
export function streaks(events) {
  let current = 0;
  let best = 0;
  for (const e of events) {
    if (e.correct) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return { current, best };
}
