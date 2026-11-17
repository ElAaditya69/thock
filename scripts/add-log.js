// Appends an entry to docs/BUILD_LOG.md, unless an entry with the same "## " heading
// is already there. Safe to run twice. The entry is read from stdin:
//   node scripts/add-log.js <<'EOT'
//   ## Step 99: something (2026-11-17)
//   - what was done
//   EOT
import { readFileSync, appendFileSync } from 'node:fs';

const LOG = process.env.THOCK_LOG ?? new URL('../docs/BUILD_LOG.md', import.meta.url);

const entry = readFileSync(0, 'utf8').trim();
const heading = entry.split('\n').find((line) => line.startsWith('## '));
if (!heading) {
  console.error('add-log: the entry needs a line starting with "## "');
  process.exit(1);
}

const current = readFileSync(LOG, 'utf8');
if (current.split('\n').some((line) => line.trim() === heading.trim())) {
  console.log(`add-log: already logged: ${heading}`);
} else {
  appendFileSync(LOG, `\n${entry}\n`);
  console.log(`add-log: added: ${heading}`);
}
