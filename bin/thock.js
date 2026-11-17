#!/usr/bin/env node
import { runApp } from '../src/app.js';

try {
  await runApp();
} catch (err) {
  console.error(`thock: ${err.message}`);
  process.exit(1);
}
process.exit(0);
