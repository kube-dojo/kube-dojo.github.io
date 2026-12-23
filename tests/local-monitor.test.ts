import { execFileSync } from 'node:child_process';
import { test } from 'vitest';

test('local operations snapshots keep running when one feed fails', () => {
  execFileSync(process.execPath, ['static/monitor.test.mjs'], { cwd: process.cwd() });
});
