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
  test('no tracked inventory lot is a common doc', () => {
    const lots = docs.filter(isLot);
    assert.ok(lots.length >= 7, `lots found: ${lots.length}`);
    assert.deepEqual(lots.filter(isCommon), []);
  });

  test('a lot that does not exist yet is not common either', () => {
    for (const p of ['docs/guides/tests-ecran/lot-nouveau.md', 'docs/guides/tests-ecran/lot-cartes-12.md', 'docs/guides/gestes-api/lot-nouveau.md']) {
      assert.equal(isCommon(p), false, p);
    }
  });

  test('every other tracked file of docs/ stays common', () => {
    const others = docs.filter((p) => !isLot(p));
    assert.ok(others.length > 0);
    assert.deepEqual(others.filter((p) => !isCommon(p)), []);
  });

  test('the guide, its measures, the design docs and the root docs stay common, a lot-like name elsewhere too', () => {
    for (const p of [
      'docs/guides/tests-ecran/README.md', 'docs/guides/tests-ecran/avant.md', 'docs/guides/tests-ecran/apres.md',
      'docs/parcours.md', 'docs/ecrans.md', 'docs/donnees.md', 'docs/charte.md', 'docs/guides/nouveau-guide.md',
      'docs/adr/ad-nouveau-1.md', 'docs/systemes/harnais/ecrans.md', 'docs/maquettes/nouveau/ecran.html',
      'docs/adr/lot-acces.md', 'docs/systemes/lot-acces.md', 'docs/guides/lot-acces.md',
      'README.md', 'ARCHITECTURE.md', 'CHANGELOG.md', '.agent/status.md',
    ]) {
      assert.equal(isCommon(p), true, p);
    }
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
