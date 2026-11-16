// Draws a centered box on the alternate screen for 8 seconds, then restores your terminal.
// Resize the window to watch it re-center. Press Ctrl+C to leave early.
// Run with: npm run demo:screen
import { codes, Screen, layoutCentered, visibleLength } from '../src/ui/renderer.js';
import { theme, paint, bold, gradient } from '../src/ui/theme.js';

const out = process.stdout;
if (!out.isTTY) {
  console.error('Run this in a real terminal: npm run demo:screen');
  process.exit(1);
}

let restored = false;
function restore() {
  if (restored) return;
  restored = true;
  out.write(codes.showCursor + codes.altScreenOff);
}
process.on('exit', restore);
process.on('SIGINT', () => process.exit(130));
process.on('SIGTERM', () => process.exit(143));

const screen = new Screen(out);
const [from, to] = theme.border;
const inner = 56;

function row(content) {
  const gap = ' '.repeat(Math.max(0, inner - 2 - visibleLength(content)));
  return paint('│', from) + ' ' + content + gap + ' ' + paint('│', to);
}

function draw() {
  const { cols, rows } = screen.size;
  const lines = [
    gradient('╭' + '─'.repeat(inner) + '╮', from, to),
    row(bold(paint('thock', theme.accent)) + paint('  screen demo', theme.label)),
    row(''),
    row(paint('but off increase like help do ', theme.correct) + paint('like through', theme.untyped)),
    row(paint('without fact very well early call eye both', theme.untyped)),
    row(''),
    row(paint(`window: ${cols} x ${rows}  (resize me)`, theme.label)),
    gradient('╰' + '─'.repeat(inner) + '╯', from, to),
  ];
  screen.invalidate(); // simplest: redraw everything on every call
  screen.draw(layoutCentered(lines, { cols, rows }));
}

out.write(codes.altScreenOn + codes.hideCursor + codes.clearScreen);
out.on('resize', () => {
  out.write(codes.clearScreen);
  draw();
});
draw();
setTimeout(() => process.exit(0), 8000);
