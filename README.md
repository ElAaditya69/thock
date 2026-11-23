# thock

A typing test with a warm espresso look. A face reacts to your typing, live numbers show wpm, raw, accuracy and consistency, and the results page has a speed graph and your personal bests. It runs in the browser and as a Mac desktop app (Tauri) from the same code.

## Run it

    cd web
    npm install
    npm run dev          # the page at http://localhost:5173
    npm run tauri dev    # the same page in a desktop window
    npm run tauri build  # builds thock.app (first build takes a while)

Run all tests from the project folder with `npm test`.

## What is in it

- Test lengths of 15, 30, 60 and 120 seconds. `?time=45` in the address sets any length from 5 to 300.
- A face: `^ ^` on a streak of 10 correct keys, `> <` for a moment after a typo.
- Pills at the bottom left: rain mode, streaks, sound. They are remembered between visits.
- Results: big wpm number, speed graph with mistakes marked, personal best per length, last five results.
- Press `tab` at any time to restart.

## How the numbers work

- wpm: correct characters divided by 5, per minute. A word typed wrong earns nothing.
- raw: every typed character divided by 5, per minute.
- accuracy: correct keypresses out of all keypresses. A mistake still counts after you delete it.
- consistency: how even your speed was second by second (100 is perfectly steady).

## Project layout

- `core/` the typing rules, numbers and word list. No screen code, so any front end can use it.
- `web/` the page (Vite, plain JavaScript and CSS) and its tests.
- `web/src-tauri/` the desktop app shell.
- `docs/` build log, plan and decisions.

## Share it with a friend

    cd web
    npm run build
    npx vite preview --port 4173
    cloudflared tunnel --url http://localhost:4173

The tunnel prints an address like `https://something.trycloudflare.com`. It stops when you close the terminal.

## Publish it

The page is hosted on Cloudflare Pages at https://aaditya69.pages.dev. To publish a new version:

    cd web
    npm run deploy

The command runs wrangler with a temporary Node 22, because wrangler does not run on Node 26. The first time on a new computer, log in with `npx --yes -p node@22 -p wrangler@4 wrangler login`.
