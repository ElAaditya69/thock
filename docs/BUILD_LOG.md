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
