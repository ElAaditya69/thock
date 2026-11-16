// Shows each key you press, as the parser sees it. Useful to check what your terminal
// sends for Backspace, Ctrl+Backspace, Ctrl+W, arrows, and so on.
// Press Ctrl+C to quit. Run with: npm run demo:keys
import { Terminal } from '../src/ui/terminal.js';
import { Screen, layoutCentered, visibleLength } from '../src/ui/renderer.js';
import { theme, paint, bold, gradient } from '../src/ui/theme.js';

const terminal = new Terminal();
try {
  terminal.enter();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const screen = new Screen(process.stdout);
const [from, to] = theme.border;
const inner = 54;
const history = [];

function row(content) {
  const gap = ' '.repeat(Math.max(0, inner - 2 - visibleLength(content)));
  return paint('│', from) + ' ' + content + gap + ' ' + paint('│', to);
}

function describe(key) {
  if (key.name === 'char') return `char ${JSON.stringify(key.char)}`;
  return key.raw ? `${key.name} ${JSON.stringify(key.raw)}` : key.name;
}

function draw() {
  const { cols, rows } = terminal.size;
  const lines = [
    gradient('╭' + '─'.repeat(inner) + '╮', from, to),
    row(bold(paint('thock', theme.accent)) + paint('  key demo', theme.label)),
    row(paint('Press keys. Ctrl+C quits.', theme.label)),
    row(''),
  ];
  for (let i = 0; i < 8; i++) {
    const entry = history[history.length - 1 - i];
    lines.push(row(entry ? paint(entry, i === 0 ? theme.correct : theme.untyped) : ''));
  }
  lines.push(gradient('╰' + '─'.repeat(inner) + '╯', from, to));
  screen.draw(layoutCentered(lines, { cols, rows }));
}

terminal.onKey((key) => {
  if (key.name === 'ctrl-c') {
    terminal.exit();
    process.exit(0);
  }
  history.push(describe(key));
  draw();
});
terminal.onResize(() => {
  screen.clear();
  draw();
});
draw();
