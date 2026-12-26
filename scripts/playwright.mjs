// Playwright is not a dependency of the repository: the pods' image may carry a system install the
// harness finds (`src/e2e/harnais.test.ts`). Without one, install it (not saved) with Chromium,
// otherwise the screen tests would be skipped, hence red. Shared by `tests-attestes.mjs` and
// `rejouer-tests.mjs`, never copied.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

export function assurerPlaywright() {
  const vu = existsSync(process.cwd() + '/node_modules/playwright') || existsSync('/usr/lib/node_modules/playwright')
    || existsSync('/usr/local/lib/node_modules/playwright');
  if (vu) return;
  console.log('Playwright not found: installing playwright@1.63.0 (--no-save) and Chromium.');
  const installation = spawnSync('npm', ['install', '--no-save', 'playwright@1.63.0'], { stdio: 'inherit' });
  if (installation.status !== 0) process.exit(installation.status ?? 1);
  const navigateur = spawnSync('npx', ['playwright', 'install', 'chromium'], { stdio: 'inherit' });
  if (navigateur.status !== 0) process.exit(navigateur.status ?? 1);
}
