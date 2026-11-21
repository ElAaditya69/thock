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

## 2026-11-20: one shared core, a web page and a desktop shell
The terminal app was retired. Typing rules and numbers live in `core/` with no screen code; `web/` shows them; Tauri wraps the same page as a desktop app. One code base, two ways to run it.

## 2026-11-21: key sounds are made in the browser
The sounds are generated with the browser's audio instead of shipping sound files. No licences to check, nothing to download, and the sound can be changed in one file. Off by default so nobody is surprised by noise.

## 2026-11-21: results are kept in the browser's own storage
Personal bests and recent results are saved with localStorage. The desktop app and the browser each keep their own history. If storage is blocked, the app still works and just forgets.

## 2026-11-21: share a built copy, not the dev server
A Cloudflare tunnel to the dev server lets anyone with the link ask it for project files. `vite build` plus `vite preview` serves only the finished page, so that is what gets shared.

## 2026-11-21: the name "thock" is already in use (open)
There is an MIT-licensed macOS menu bar app called Thock (keyboard sounds, github.com/kamillobinski/thock) and a web typing tool called thock on Product Hunt. Homebrew could not be checked. Decide whether to keep the name before sharing this publicly.
