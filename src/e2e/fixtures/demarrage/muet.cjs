// Preloaded into the server: the process writes the time it freezes on stderr, then stays alive and never answers.
require('node:fs').writeSync(2, `MARQUE-DEMARRAGE ${Date.now()}\n`);
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * 60 * 1000);
