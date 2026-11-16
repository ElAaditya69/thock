// Prints the palette and a sample of the typing look so you can check the colors.
// Run with: npm run demo:theme
import { palette, theme, paint, paintBg, bold, gradient, fg, bg, RESET } from '../src/ui/theme.js';

console.log('\n' + bold(paint('thock theme: ' + theme.name, theme.accent)) + '\n');

for (const [name, hex] of Object.entries(palette)) {
  console.log(`  ${paintBg('      ', hex)}  ${name.padEnd(12)} ${paint(hex, theme.label)}`);
}

const caret = bg(theme.caret) + fg(theme.background) + 'h' + RESET;
console.log('\n  Typing sample:\n');
console.log(
  '  ' +
    paint('but off increase ', theme.correct) +
    paint('l', theme.incorrect) +
    paint('ike', theme.correct) +
    paint('xx', theme.extra) +
    ' ' +
    paint('help do ', theme.correct) +
    caret +
    paint('ow like through', theme.untyped),
);
console.log(
  '  ' + paint('without fact very well early call eye both', theme.untyped) + '\n',
);

const [from, to] = theme.border;
const inner = 44;
const plain = 'wpm 134   acc 100%'; // same text as below, used only to measure width
const left = Math.floor((inner - plain.length) / 2);
const right = inner - plain.length - left;
console.log('  ' + gradient('╭' + '─'.repeat(inner) + '╮', from, to));
console.log(
  '  ' + paint('│', from) + ' '.repeat(left) +
    paint('wpm ', theme.label) + bold(paint('134', theme.correct)) +
    paint('   acc ', theme.label) + bold(paint('100%', theme.accent)) +
    ' '.repeat(right) + paint('│', to),
);
console.log('  ' + gradient('╰' + '─'.repeat(inner) + '╯', from, to) + '\n');
