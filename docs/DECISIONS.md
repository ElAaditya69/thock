# thock: decisions

## Decided
- 2026-11-16: Name is `thock`
- 2026-11-16: Fresh project (not built on an earlier one)
- 2026-11-16: Node.js with ES modules (default plan, no objection)
- 2026-11-16: Plan first, build in versions, document every step in docs/BUILD_LOG.md
- 2026-11-16: Theme comes from the author's own kitty setup

## Open
- Scope of v0.1 (proposed: time mode, wpm, raw, accuracy, own theme)
- Terminal only, or a desktop window later
- Optional key click sounds
- Built-in English word list or fetched one (proposed: built-in english-200)
- Still to check: GitHub and Homebrew name clashes for `thock`

## Assumed defaults (2026-11-16, change any time)
- v0.1 scope as proposed: time mode, wpm, raw wpm, accuracy, own theme
- Built-in word list english-200
- Terminal only for now; key sounds postponed

## Plan change (2026-11-16)
- Added src/ui/terminal.js (not in the first structure): screen lifecycle, raw keyboard input,
  key parsing and restore-on-exit. renderer.js stays pure drawing helpers.
