# thock: plan

A fast, advanced, Monkeytype-style typing test for the terminal. Target: kitty on macOS first.

## Principles
- Plan first, then build in small versions. Each version is finished and runnable before the next starts.
- The engine is pure logic with no screen code, so it can be tested alone.
- Every keystroke is logged with a timestamp; all stats are computed from that log.
- Look is based on the author's own kitty theme (dark charcoal, teal and lavender accents).

## Architecture
CLI -> Terminal UI <-> Engine -> Storage, with Themes feeding the Terminal UI.
- CLI: parses flags like `--time 30` and `--punctuation`
- Terminal UI: alternate screen, caret, live stats, resize handling
- Engine: words, input handling, keystroke log, stat calculations
- Storage: results history, settings, personal bests (local JSON)
- Themes: the author's kitty palette is the default

## Versions
| Version | Scope |
| --- | --- |
| v0.1 | Core test: time mode, wpm, raw wpm, accuracy, own theme |
| v0.2 | Results screen: words mode, consistency, character breakdown, wpm graph |
| v0.3 | Saving: results history, personal bests, local settings |
| v0.4 | More modes: quote, zen, custom text |
| v0.5 | Advanced analytics: keyboard heatmap, slow keys and pairs, bursts, weak words, trends |
| v0.6 | Training: code mode, weak-key practice built from mistakes |
| v1.0 | Release: polish and packaging as an installable command |

## Stats
- wpm = correct characters / 5 per minute; raw wpm = all typed characters / 5 per minute
- accuracy = correct keypresses / total keypresses
- consistency = based on variation of per-second wpm
- later: per-key accuracy, slowest keys and pairs, burst speed, weakest words, rolling averages

## Terminal limitations
- No key release events in plain terminals (kitty keyboard protocol could add them later, kitty only)
- Key combos like Ctrl+Backspace differ between terminals
- Graphs use Unicode blocks or braille; kitty graphics protocol is a possible upgrade
- Always restore cursor and screen on exit or crash
