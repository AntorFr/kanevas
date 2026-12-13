// Progress report of the suite (AD-avancement-1 to 3), `tests.avancement` of .sdlc.yaml.
// `tests-attestes.mjs` plays one `node --test` per file and writes `# en jeu : <file>` before it
// starts; this module is that process's test reporter: at the end of its stream it appends, in a
// single `appendFileSync` of whole lines, the block of the file (`# Subtest: <file>`, its tests,
// `ok|not ok <n> - <file>`, `duration_ms:`). A SIGKILL leaves the finished blocks and the
// `en jeu` lines, never half a block. Never the file of `rapport:` (`resultats.tap`).
import { appendFileSync, rmSync } from 'node:fs';

export const AVANCEMENT = 'resultats-avancement.tap';

export function repartir() { rmSync(AVANCEMENT, { force: true }); }
export function enJeu(fichier) { appendFileSync(AVANCEMENT, `# en jeu : ${fichier}\n`); }

export function bloc(fichier, rang, tests, ok, ms) {
  const corps = tests.map(({ n, nesting, nom, ok: o }) => `${'    '.repeat(nesting + 1)}${o ? 'ok' : 'not ok'} ${n} - ${nom}\n`);
  return `# Subtest: ${fichier}\n${corps.join('')}${ok ? 'ok' : 'not ok'} ${rang} - ${fichier}\n  ---\n  duration_ms: ${ms}\n  ...\n`;
}

// Reporter: the file and rank come from the environment of the child the pool starts.
export default async function* (source) {
  const debut = Date.now();
  const tests = [];
  const compte = [];
  let ok = true;
  for await (const e of source) {
    if (e.type !== 'test:pass' && e.type !== 'test:fail') continue;
    const { nesting, name, skip, todo } = e.data;
    compte.length = nesting + 1;
    compte[nesting] = (compte[nesting] ?? 0) + 1;
    const o = e.type === 'test:pass';
    if (!o && !skip && !todo) ok = false;
    tests.push({ n: compte[nesting], nesting, nom: name, ok: o });
  }
  // Fewer events than tests means the process died before the end: no block, the file stays « en jeu ».
  const fichier = process.env.AVANCEMENT_FICHIER;
  if (fichier) appendFileSync(AVANCEMENT, bloc(fichier, process.env.AVANCEMENT_RANG ?? 1, tests, ok, Date.now() - debut));
}
