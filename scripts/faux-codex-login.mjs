// Stand-in for `codex login --device-auth` (AD-codex-5), used when KANEVAS_STUB=1.
// Prints the address and a fixed code, waits 4 s (the user typing the code), writes a stub
// `auth.json` in $CODEX_HOME and exits 0.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

console.log('Follow these steps to sign in with ChatGPT using device code authorization:');
console.log('1. Open this link in your browser and sign in to your account');
console.log('   https://auth.openai.com/codex/device');
console.log('2. Enter this one-time code');
console.log('   BOUC-HON01');

setTimeout(() => {
  const dir = process.env.CODEX_HOME;
  if (!dir) process.exit(1);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(join(dir, 'auth.json'), '{"stub":true}', { mode: 0o600 });
  process.exit(0);
}, 4000);
