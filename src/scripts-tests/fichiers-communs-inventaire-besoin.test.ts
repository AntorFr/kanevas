// The inventory lots (docs/guides/tests-ecran/lot-*.md) are not common docs, so whoever adds a screen test writes
// its line in the same commit; every other doc stays common; a change to a lot plays tests (AD-inventaire-1).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lines = readFileSync(join(root, '.sdlc.yaml'), 'utf8').split('\n').filter((l) => !/^\s*#/.test(l));

// A list of strings under `key`, in flow (`key: [a, b]`) or block (`- a`) form; null when the key is absent.
function list(key: string, indent: string): string[] | null {
  const start = lines.findIndex((l) => l.startsWith(`${indent}${key}:`));
  if (start < 0) return null;
  const unquote = (s: string) => s.trim().replace(/^(["'])(.*)\1$/, '$2');
  const flow = lines[start].slice(indent.length + key.length + 1).trim();
  if (flow) return flow.replace(/^\[|\]$/g, '').split(',').map(unquote).filter(Boolean);
  const items: string[] = [];
  for (const l of lines.slice(start + 1)) {
    const item = l.match(/^\s*-\s+(.*)$/);
    if (!item) break;
    items.push(unquote(item[1]));
  }
  return items;
}

// The chain reads an entry ending in `/` as a prefix, any other as a pattern on the whole path (`*` stops at `/`).
const pattern = (e: string) => new RegExp(`^${e.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')}$`);
const covers = (entries: string[], path: string) =>
  entries.some((e) => (e.endsWith('/') ? path.startsWith(e) : pattern(e).test(path)));
// The chain's own list, used when `.sdlc.yaml` declares none.
const DEFAULT_COMMON = ['README*', 'ARCHITECTURE*', 'CHANGELOG*', 'docs/', '.agent/status.md'];
const isCommon = (path: string) => covers(list('fichiers_communs', '') ?? DEFAULT_COMMON, path);
// The gesture census (docs/guides/gestes-api/lot-*.md) follows the same rule (AD-gestes-ecran-1).
const isLot = (path: string) => /^docs\/guides\/(tests-ecran|gestes-api)\/lot-[^/]*\.md$/.test(path);
const docs = execFileSync('git', ['ls-files', '-z', 'docs'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);

describe('inventory lots and common docs', () => {
  test('no inventory lot, tracked or new, is a common doc', () => {
    const lots = docs.filter(isLot);
    assert.ok(lots.length > 0);
    assert.deepEqual([...lots, 'docs/guides/tests-ecran/lot-nouveau.md', 'docs/guides/gestes-api/lot-nouveau.md'].filter(isCommon), []);
  });

  test('every other doc stays common', () => {
    const others = docs.filter((p) => !isLot(p));
    assert.ok(others.length > 0);
    // A new doc, a root doc, and a lot-like name outside the two inventory folders.
    const neufs = ['docs/guides/nouveau-guide.md', 'docs/adr/lot-acces.md', 'README.md', '.agent/status.md'];
    assert.deepEqual([...others, ...neufs].filter((p) => !isCommon(p)), []);
  });

  test('the list takes in nothing outside the docs it names', () => {
    for (const p of ['src/server.ts', 'src/e2e/x.test.ts', '.agent/backlog.md', 'src/README.md', 'CLAUDE.md']) {
      assert.equal(isCommon(p), false, p);
    }
  });

  test('the product declares that it reads the lots, and not the design docs', () => {
    const read = list('lus_par_le_produit', '  ') ?? [];
    for (const p of [...docs.filter(isLot), 'docs/guides/tests-ecran/lot-nouveau.md', 'docs/guides/gestes-api/lot-nouveau.md']) {
      assert.equal(covers(read, p), true, p);
    }
    for (const p of ['docs/adr/ad-nouveau-1.md', 'docs/systemes/harnais.md', 'docs/parcours.md', 'docs/maquettes/x.html']) {
      assert.equal(covers(read, p), false, p);
    }
  });
});

describe('a commit that only changes an inventory lot', () => {
  const copy = mkdtempSync(join(tmpdir(), 'lot-only-'));
  after(() => rmSync(copy, { recursive: true, force: true }));

  test('plays the inventory test', () => {
    execFileSync('git', ['clone', '-q', root, copy]);
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
    execFileSync('git', ['checkout', '-q', '--detach', head], { cwd: copy });
    symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
    const git = (...a: string[]) =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: copy, encoding: 'utf8' });
    appendFileSync(join(copy, 'docs/guides/tests-ecran/lot-acces.md'), '\nOne more sentence.\n');
    git('add', 'docs/guides/tests-ecran/lot-acces.md');
    git('commit', '-qm', 'lot');
    const chosen = execFileSync('node', ['scripts/niveaux-tests.mjs', '--liste', 'socle', head], { cwd: copy, encoding: 'utf8' });
    assert.ok(chosen.split('\n').includes('src/scripts-tests/inventaire-ecrans.test.ts'), chosen);
  });
});
