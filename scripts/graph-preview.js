// Prints the wpm graph for made-up data, so you can check how it looks.
// Run with: node scripts/graph-preview.js
import { renderGraph } from '../src/ui/graph.js';
import { theme, paint, bold } from '../src/ui/theme.js';

// A made-up 30 second test: speed swings a little, with one slow second.
const raws = Array.from({ length: 30 }, (_, i) => {
  const base = 118 + 22 * Math.sin(i / 2.3);
  return Math.round(i === 11 ? base - 55 : base);
});
let correctSum = 0;
const points = raws.map((raw, i) => {
  correctSum += raw * 0.93;
  return { second: i + 1, raw, wpm: correctSum / (i + 1) };
});

console.log('\n  ' + bold(paint('30 s test, 60 columns', theme.accent2)) + '\n');
for (const line of renderGraph(points, { width: 60, height: 6 })) console.log('  ' + line);
console.log('\n  ' + bold(paint('60 s test, 60 columns (one column per second)', theme.accent2)) + '\n');
const longer = Array.from({ length: 60 }, (_, i) => ({
  second: i + 1,
  raw: 100 + 30 * Math.sin(i / 4),
  wpm: 90 + 12 * Math.sin(i / 9),
}));
for (const line of renderGraph(longer, { width: 60, height: 6 })) console.log('  ' + line);
console.log();
