# thock build log

## Step 2: project skeleton (2026-11-16)
- Created folders: bin, src/{cli,engine,ui/screens,storage,data/words}, test, docs
- Created empty placeholder files only; no code yet
- Verified with `find . -type f | sort`

## Step 1: tool check (2026-11-16)
- node v26.5.0, npm 11.17.0, git 2.50.1, kitty 0.47.4 (all fine; Node 20+ required)

## Step 3: git and package.json (2026-11-16)
- git initialised on branch main; added .gitignore
- package.json: ES modules ("type": "module"), bin name `thock`, scripts start/test, Node >= 20, private
- Added src/ui/screens/.gitkeep so the empty folder is tracked

## Step 4: plan and decisions in the repo (2026-11-16)
- Wrote docs/PLAN.md (condensed from the Claude Doc plan) and docs/DECISIONS.md
- Wrote a short README.md

## Step 5: word list and word generator (2026-11-16)
- Added src/data/words/english-200.json (200 unique lowercase words)
- Added src/engine/words.js: loadWordList, createRng (seedable), generateWords (no back-to-back repeats)
- Added test/words.test.js (6 tests, all passing)
- Recorded assumed defaults in docs/DECISIONS.md

## Step 6: stats calculations (2026-11-16)
- Added src/engine/stats.js: wpm, rawWpm, accuracy, computeStats (pure functions)
- Keypress event shape: { t, correct }; backspace is not an event
- wpm uses correct characters in the final text; accuracy uses all keypresses
- accuracy is 100 when no keys were pressed yet
- Added test/stats.test.js (9 tests); total 15 passing
- Commit messages no longer carry a Co-Authored-By line (user preference)

## Step 7: typing input state (2026-11-16)
- Added src/engine/input.js: TypingInput class (typed words, current word, keypress log)
- Rules: space skips to next word (early space = mistake, space at word start ignored);
  extra characters allowed up to 20; backspace keeps mistakes in the log;
  backspace can return to the previous word only if it was wrong
- Exposes correctChars and typedChars for stats.js; addWords() for endless time mode
- Added test/input.test.js (19 tests); total 34 passing

## Step 8: timed session (2026-11-16)
- Added src/engine/session.js: TimedSession (idle -> running -> finished)
- Clock is injected (no real timers in the engine); the first accepted key starts the clock
- Keys after time is up are dropped; tick() ends the test even with no key press
- Word stream tops up automatically so it never runs out; no repeats across the boundary
- stats() gives live stats; result holds the final stats when finished
- Added test/session.test.js (13 tests); total 47 passing
- The engine is now complete for v0.1; next is the terminal UI

## Step 9: theme (2026-11-16)
- Sampled colors from the author's kitty screenshot (background #202020, border gradient #76d9df -> #b198f3)
- Added src/ui/theme.js: palette, theme roles, hexToRgb/rgbToHex/mix, fg/bg/paint/paintBg/bold, gradient
- Roles: correct = mint, incorrect = coral, extra = red, caret/accent = teal, accent2 = lavender, untyped = dim grey
- Added scripts/theme-demo.js and npm script demo:theme to preview the colors
- Added test/theme.test.js (10 tests); total 57 passing

## Step 10: renderer (2026-11-16)
- Added src/ui/renderer.js: escape codes, moveTo, stripAnsi, visibleLength,
  layoutCentered (centers a block, ignores color codes), Screen (diff drawing: only changed rows)
- Added scripts/screen-demo.js and npm script demo:screen (centered box on the alternate screen, re-centers on resize)
- Verified in a pseudo-terminal: alternate screen and hidden cursor are restored on normal exit and on SIGTERM
- Added test/renderer.test.js (16 tests); total 73 passing
- Plan change: src/ui/terminal.js will be added next for lifecycle, keys and restore-on-crash (see DECISIONS.md)

## Step 10 correction (2026-11-16)
- The Step 10 entry above says scripts/screen-demo.js was added, but it was missing from commit 939047d
  (a terminal paste problem). It is added now in a follow-up commit.
- Lesson: paste one block at a time and check checksums (shasum) for the long files.

## Step 11: terminal lifecycle and keys (2026-11-16)
- Added src/ui/terminal.js: parseKeys (named keys, unknown escape sequences are swallowed, never typed)
  and Terminal (alternate screen, hidden cursor, raw input, resize events)
- Terminal is restored on normal exit, SIGTERM (143), SIGHUP (129), SIGINT (130) and crashes;
  on a crash the terminal is restored first so the error prints on the normal screen (exit code 1)
- Keys named: char, backspace, ctrl-backspace (0x08), ctrl-w, alt-backspace, enter, tab, escape,
  ctrl-c, arrows, delete, unknown
- Added scripts/keys-demo.js and npm script demo:keys
- Verified in a pseudo-terminal: keys parsed, Ctrl+C restores, a forced crash restores before the error prints
- Added test/terminal.test.js (23 tests); total 96 passing

## Step 12: typing screen (2026-11-17)
- Added src/ui/screens/test-screen.js: renderTestScreen(session, size) returns the full-screen lines
  (timer, live wpm and accuracy, three word lines, footer), centered; pure function of the session
- Words wrap to a 60-column block; the current line stays on the second row once you pass the first line
- Colors: correct = mint, wrong letter = coral (shows the letter you should have typed), extra letters = red,
  skipped letters = coral, upcoming = dim grey; caret = teal underline (on the space when a word is complete)
- Live accuracy is rounded down so 100% only ever means a perfect run
- Added scripts/screen-preview.js and npm script preview:screen (prints three sample states)
- Added test/test-screen.test.js (19 tests); total 115 passing
- Housekeeping: Step 10g was run three times, duplicate log entries removed (3 identical commits remain in history)
- Still to confirm: what Ctrl+Backspace sends in kitty (key demo). The typing screen will treat
  ctrl-backspace, ctrl-w and alt-backspace as delete-word.

## Housekeeping: idempotent log entries (2026-11-17)
- Block 12d ran twice and duplicated the Step 12 log entry; the duplicate was removed
- Added scripts/add-log.js: appends a log entry only if its heading is not there yet, so running a block twice is harmless
- Added test/add-log.test.js (4 tests); total 119 passing

## Step 13: app loop and a playable test (2026-11-17)
- Added src/app.js: App (terminal + session + screens, 100 ms tick, keys wired to the session) and runApp()
- Keys: characters type; Backspace removes a character; Ctrl+Backspace, Ctrl+W and Alt/Option+Backspace delete the word;
  Tab restarts; Esc and Ctrl+C quit; Enter restarts from the results screen; other keys are ignored
- A key pressed after time is up ends the test instead of being typed
- Resize clears and redraws at the new size; if startup fails the terminal is restored before the error is thrown
- Added src/ui/screens/results-screen.js: simple results (wpm, raw wpm, accuracy cut to one decimal, time, correct/wrong keys)
- Added bin/thock.js: runs a 30 s test; refuses cleanly when not in a real terminal (exit code 1)
- Verified in a pseudo-terminal: type, finish, results, Tab restart, Esc quit, terminal restored
- Added test/app.test.js (14 tests) and test/results-screen.test.js (4 tests); total 137 passing
- Run it with: npm start   (or: node bin/thock.js)

## Step 14a: per-second wpm, consistency and character breakdown (2026-11-18)
- Added src/engine/analysis.js: perSecond (raw per second, cumulative wpm), consistency (0-100, Monkeytype-style curve), charBreakdown (correct, incorrect, extra, missed)
- The session result now also carries perSecond, consistency and chars
- Added test/analysis.test.js (10 tests) and one session test; total 148 passing
- Not shown yet: the results screen and graph come in 14b and 14c

## Step 14b: wpm graph (2026-11-18)
- Added src/ui/graph.js: renderGraph draws running wpm as teal bars and raw wpm per second as lavender dots, with y labels, a baseline, time labels and a legend
- Seconds are averaged into columns when a test has more seconds than columns; a raw dot over a full bar sits on the bar instead of leaving a hole
- Added test/graph.test.js (11 tests) and scripts/graph-preview.js; total 159 passing
- Not on the results screen yet: that is 14c

## Step 14c: full results screen (2026-11-18)
- Results screen now shows wpm, accuracy, raw wpm and consistency, the wpm graph, time, right/wrong keys and right/wrong/extra/missed letters
- Layout adapts: graph height 6 on 19+ rows, 4 on 17-18 rows, no graph below that, and the old compact list when narrower than 64 columns
- The session records its correct-character count after every change to the typed text (samples), so the last point of the graph equals the headline wpm
- Updated test/app.test.js for the two-row layout; added test/results-screen.test.js (9 tests), analysis and session tests; total 166 passing
- Added scripts/results-preview.js: plays a made-up test and prints the screen at three sizes

## Step 15a: engine moved to core/, terminal app retired (2026-11-19)
- Decision: thock becomes a shared project: core/ (pure engine) + web/ (Vite) + Tauri desktop app; the terminal app is retired (it stays in git history)
- Moved words, stats, input, session and analysis from src/engine to core/, their tests to core/test/
- The word list is now core/data/english-200.js so it works in the browser; loadWordList reads a built-in registry instead of a file
- Removed bin/, src/app.js, src/ui/, the empty cli and storage placeholders, and the terminal demo scripts and tests
- npm test now runs core/test and test (63 passing)

## Step 15b: streaks, live stats and the engine door (2026-11-19)
- Added core/streaks.js: current and best run of correct keypresses; a deleted mistake still breaks the streak
- The session records its correct-character count after every change (samples), so the last point of the per-second wpm equals the headline wpm
- Added session.liveStats() for the web HUD (wpm, raw, accuracy, consistency or null before 2 s, streak) and a best streak in the final result
- Added core/engine.js: the single entry the web app imports
- Added streaks and engine tests plus analysis and session tests; total 75 passing

## Step 16a: live wpm warm-up (2026-11-19)
- session.liveStats() now reports wpm and raw as 0 for the first second, because a few keys over a fraction of a second looked like thousands of wpm in the web HUD
- Added one test; total 76 passing

## Step 16: web/ scaffold with Vite (2026-11-19)
- Added web/ (Vite, vanilla JS and CSS) as its own small package; root npm test now also runs web/test
- web/src/main.js imports core/engine.js and runs a full 30 s test in the browser: word stream with scrolling, underline caret, live HUD (time, wpm, raw, accuracy, consistency), delete-word on Ctrl/Alt/Cmd+Backspace, Tab restarts, a plain results view with best streak and letter breakdown
- ?time=60 in the address changes the test length (5 to 300 seconds)
- web/src/words-view.js turns a word and what was typed into letter states (6 tests); total 82 passing
- Styling is deliberately plain (palette variables only); the espresso design, face and HUD badges come next

## Step 17: espresso design (2026-11-20)
- Warm espresso look: #1c1815 background, cream text, gold timer and gold underline caret.
- The caret stays solid while keys are coming in and blinks when you pause; the mouse pointer hides while typing.
- Results page: one big gold wpm number with the list underneath, live numbers hidden.

## Step 18: reactive face and round badges (2026-11-20)
- New web/src/face.js: faceMood() picks calm, happy or ouch from the keypress log. It is a pure function with 6 tests (88 in total).
- Happy (^ ^) after 10 correct keys in a row; ouch (> <) for 0.7 s after a wrong key; otherwise calm.
- The face sits above the 4-column numbers. Accuracy and consistency got round gold badges that fill with the value.

## Step 19: rain mode and streaks pills (2026-11-20)
- Two pill switches at the bottom left: rain mode (soft falling rain on a canvas behind the page) and streaks (shows the current and best streak under the words).
- New web/src/rain.js (pure stepDrops with tests, plus the canvas drawing) and web/src/settings.js (remembers both switches; safe when storage is blocked). 96 tests in total.
- Clicking a pill gives the keyboard back to the test, so you can keep typing.

## Step 20: desktop app with Tauri (2026-11-20)
- Added Tauri v2 in web/src-tauri: the same web page now runs in a native window titled thock (1100x760, identifier dev.thock.app).
- Vite is pinned to port 5173 (strictPort) because the desktop window expects that address. `npm run tauri dev` starts the app.

## Step 21: test length pills and personal bests (2026-11-21)
- Time pills 15 / 30 / 60 / 120 s above the test, remembered between visits; ?time=N in the address still wins. They fade out while a test runs.
- New web/src/history.js: saves every result in the browser, keeps personal bests per length and the last five results. A tie at the shown number is not a new best.

## Step 22: results speed graph (2026-11-21)
- New web/src/graph.js: wpm and raw per second drawn as SVG, with a red cross on seconds that had mistakes. The maths is pure and tested; only drawGraph touches the page.

## Step 23: key sounds (2026-11-21)
- New web/src/sound.js: soft "thock" sounds made with the browser's audio (no sound files). Different sounds for letters, space, mistakes and backspace; off by default behind a sound pill. 119 tests in total.

## Step 24: app icon, readme and decisions (2026-11-21)
- App icon drawn as a plain SVG (the face on espresso brown) and turned into every size with `tauri icon`.
- README rewritten for the web and desktop app; docs/DECISIONS.md has the new decisions, including the open question about the name.

## Step 25: permanent link on Cloudflare Pages (2026-11-23)
- The built page is published at https://aaditya69.pages.dev (free). `npm run deploy` in web/ builds and publishes in one go.
- wrangler needs Node 22 or older, so the script runs it with a temporary Node 22 (`npx -p node@22`) while the Mac stays on Node 26.

## Step 26: words mode, punctuation, numbers and a 1000-word list

- Added a words mode (10 / 25 / 50 / 100 words). The clock counts up and the test ends when the last word is typed. The result shows the time taken.
- Added punctuation (capitals, commas, quotes, brackets, sentence endings) and numbers toggles through a seeded decorator in core/words.js.
- Added an english-1000 word list next to english-200.
- Added an options bar that hides while typing. Settings are validated and saved, and old saved settings still load.
- Personal bests and history are now stored per kind (e.g. words:25+p+n@english-1000). Old per-seconds entries are upgraded to time:N.
- 141 tests pass.

## Step 27: calm start screen and settings panel

- The face and live numbers now fade in only while typing; the start screen shows just the options and the words.
- Bigger, wider text with more room around it, and a small top bar with the name and a gear button.
- New settings panel (gear or esc): key sounds, rain, streak counter, face on/off, live numbers on/off, text size, caret style (underline / block / bar). The bottom-left pills are gone.
- 142 tests pass.

## Step 28: ambience options and colour themes

- Ambience replaces the rain switch: off, rain, snow, embers or stars. Old "rain on" settings carry over.
- Five themes: espresso, midnight, forest, rose and paper (light). The page, face, rings and particles all follow the theme.
- Both live in the settings panel and are remembered between visits.
- 150 tests pass.
