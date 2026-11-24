// The switches and the test options are remembered between visits.
// Storage can be missing or blocked in a browser, so every access is guarded.

const KEY = 'thock-settings';

export const MODES = ['time', 'words'];
export const AMOUNTS = { time: [15, 30, 60, 120], words: [10, 25, 50, 100] }; // seconds, or words
export const LISTS = ['english-200', 'english-1000'];
export const AMBIENCES = ['off', 'rain', 'snow', 'embers', 'stars'];
export const THEMES = ['espresso', 'midnight', 'forest', 'rose', 'paper'];
export const SIZES = ['s', 'm', 'l'];
export const CARETS = ['underline', 'block', 'bar'];
export const DEFAULTS = {
  ambience: 'off',
  streaks: false,
  sound: false,
  mode: 'time',
  time: 30,
  words: 25,
  punctuation: false,
  numbers: false,
  list: 'english-200',
  face: true,
  stats: true,
  size: 'm',
  caret: 'underline',
  theme: 'espresso',
};

export function loadSettings(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return {
      // older versions saved a rain on/off switch
      ambience: AMBIENCES.includes(saved?.ambience) ? saved.ambience : saved?.rain === true ? 'rain' : DEFAULTS.ambience,
      streaks: saved?.streaks === true,
      sound: saved?.sound === true,
      mode: MODES.includes(saved?.mode) ? saved.mode : DEFAULTS.mode,
      time: AMOUNTS.time.includes(saved?.time) ? saved.time : DEFAULTS.time,
      words: AMOUNTS.words.includes(saved?.words) ? saved.words : DEFAULTS.words,
      punctuation: saved?.punctuation === true,
      numbers: saved?.numbers === true,
      list: LISTS.includes(saved?.list) ? saved.list : DEFAULTS.list,
      face: saved?.face !== false,
      stats: saved?.stats !== false,
      size: SIZES.includes(saved?.size) ? saved.size : DEFAULTS.size,
      caret: CARETS.includes(saved?.caret) ? saved.caret : DEFAULTS.caret,
      theme: THEMES.includes(saved?.theme) ? saved.theme : DEFAULTS.theme,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(storage, settings) {
  try {
    const out = {};
    for (const key of Object.keys(DEFAULTS)) out[key] = settings[key];
    storage.setItem(KEY, JSON.stringify(out));
  } catch {
    // blocked storage: the settings simply start from the defaults next time
  }
}
