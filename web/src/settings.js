// The two switches (rain mode, streaks) are remembered between visits.
// Storage can be missing or blocked in a browser, so every access is guarded.

const KEY = 'thock-settings';
const DEFAULTS = { rain: false, streaks: false };

export function loadSettings(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return {
      rain: saved?.rain === true,
      streaks: saved?.streaks === true,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(storage, settings) {
  try {
    storage.setItem(KEY, JSON.stringify({ rain: settings.rain, streaks: settings.streaks }));
  } catch {
    // blocked storage: the switches simply start off next time
  }
}
