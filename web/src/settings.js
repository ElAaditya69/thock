// The switches and the test length are remembered between visits.
// Storage can be missing or blocked in a browser, so every access is guarded.

const KEY = 'thock-settings';

export const LENGTHS = [15, 30, 60, 120]; // test lengths in seconds, as offered by the pills
export const DEFAULTS = { rain: false, streaks: false, sound: false, time: 30 };

export function loadSettings(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return {
      rain: saved?.rain === true,
      streaks: saved?.streaks === true,
      sound: saved?.sound === true,
      time: LENGTHS.includes(saved?.time) ? saved.time : DEFAULTS.time,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(storage, settings) {
  try {
    const { rain, streaks, sound, time } = settings;
    storage.setItem(KEY, JSON.stringify({ rain, streaks, sound, time }));
  } catch {
    // blocked storage: the settings simply start from the defaults next time
  }
}
