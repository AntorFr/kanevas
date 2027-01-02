// Ensemble tests of kanevas-tests-par-impact, written from the « Livre » and the exit criterion only:
// `niveaux-tests.mjs --liste socle <base>` (socle_liste) and `tests-attestes.mjs --jouer <liste>` (jouer),
// run as the chain runs them, on a scratch clone of the committed tree (node_modules linked instead of `npm ci`).
// The Wasm build is the real one: it needs the cargo registry cache of the attesting pods (CARGO_NET_OFFLINE).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
let clone = '';
let base = '';
const env = () => {
  const e = { ...process.env, NODE_OPTIONS: '', CARGO_NET_OFFLINE: 'true' };
  delete e.NODE_TEST_CONTEXT;
  return e;
};
const git = (...a: string[]) => {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: clone, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const commit = () => { git('commit', '-q', '-a', '-m', 'changement'); };
const socle = (b: string) => spawnSync(process.execPath, ['scripts/niveaux-tests.mjs', '--liste', 'socle', b], { cwd: clone, encoding: 'utf8', env: env() });
const lignes = (s: string) => s.split('\n').filter(Boolean);
const jouer = (liste: string) => spawnSync(process.execPath, ['scripts/tests-attestes.mjs', '--jouer', liste], { cwd: clone, encoding: 'utf8', env: env(), maxBuffer: 1 << 28 });
const touche = (f: string) => appendFileSync(join(clone, f), '\n// changement de test\n');

before(() => {
  clone = mkdtempSync(join(tmpdir(), 'socle-ensemble-'));
  const r = spawnSync('git', ['clone', '-q', '--no-hardlinks', RACINE, clone], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  symlinkSync(join(RACINE, 'node_modules'), join(clone, 'node_modules'));
  base = git('rev-parse', 'HEAD').trim();
});
after(() => { if (clone) rmSync(clone, { recursive: true, force: true }); });
const retour = () => { git('reset', '-q', '--hard', base); git('clean', '-q', '-fd'); };

describe('socle_liste : ce qu’un changement peut atteindre', () => {
  test('un changement d’un seul module rend les tests qui l’atteignent et pas toute la suite', () => {
    retour();
    touche('frontend/src/outils/battlemap/flux.ts');
    commit();
    const r = socle(base);
    assert.equal(r.status, 0, r.stderr);
    const l = lignes(r.stdout);
    assert.ok(l.includes('frontend/src/outils/battlemap/flux.test.ts'), 'le test du module est dans le socle');
    assert.ok(!l.includes('src/routes/surcharge-socle.test.ts'), 'un test sans lien avec le module n’y est pas');
    assert.ok(l.length < 300, `pas toute la suite : ${l.length} lignes`);
    assert.deepEqual(l, [...l].sort(), 'la liste est triée');
    for (const f of l) {
      assert.match(f, /^(src|frontend\/src)\/.*\.test\.ts$/, f);
      assert.ok(existsSync(join(clone, f)), `${f} est dans le dépôt`);
    }
  });

  test('un changement du cadre commun rend au plus 100 tests d’écran, au moins un par écran qui a des tests', () => {
    retour();
    appendFileSync(join(clone, 'frontend/src/cadre.css'), '\n.zz-ensemble { color: red; }\n');
    touche('frontend/src/cadre/Ariane.tsx');
    commit();
    const r = socle(base);
    assert.equal(r.status, 0, r.stderr);
    const choisis = lignes(r.stdout).filter((f) => f.startsWith('src/e2e/'));
    assert.ok(choisis.length <= 100, `${choisis.length} tests d’écran`);
    const ouverts = (f: string) => /^\/\/ ecrans:(.*)$/m.exec(readFileSync(join(clone, f), 'utf8'))?.[1].split(',').map((n) => n.trim()) ?? [];
    const tous = git('ls-files', 'src/e2e').split('\n').filter((f) => f.endsWith('.test.ts'));
    const couverts = new Set(choisis.flatMap(ouverts));
    const manquants = [...new Set(tous.flatMap(ouverts))].filter((n) => !couverts.has(n));
    assert.deepEqual(manquants, [], 'chaque écran qui a des tests est ouvert par un test choisi');
  });

  test('un test de plus ou modifié est dans le socle', () => {
    retour();
    writeFileSync(join(clone, 'src/zz-nouveau-ensemble.test.ts'), "import { test } from 'node:test';\ntest('x', () => {});\n");
    git('add', 'src/zz-nouveau-ensemble.test.ts');
    commit();
    assert.ok(lignes(socle(base).stdout).includes('src/zz-nouveau-ensemble.test.ts'));
  });

  test('une documentation seule n’appelle aucun écran et reste loin de toute la suite', () => {
    retour();
    writeFileSync(join(clone, 'docs/guides/tests-ecran/note-ensemble-socle.md'), 'une note\n');
    git('add', 'docs/guides/tests-ecran/note-ensemble-socle.md');
    commit();
    const r = socle(base);
    assert.equal(r.status, 0, r.stderr);
    const l = lignes(r.stdout);
    assert.ok(!l.some((f) => f.startsWith('src/e2e/')), 'aucun écran');
    assert.ok(l.length < 100, `${l.length} lignes`);
  });

  test('HEAD pris comme base rend une liste vide', () => {
    retour();
    const r = socle('HEAD');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '');
  });

  test('le verrou des paquets change : toute la suite (hors écran compris)', () => {
    retour();
    appendFileSync(join(clone, 'package-lock.json'), '\n');
    commit();
    const l = lignes(socle(base).stdout);
    const tous = git('ls-files', 'src', 'frontend/src').split('\n').filter((f) => f.endsWith('.test.ts'));
    assert.ok(tous.length > 700);
    assert.deepEqual(l, [...tous].sort());
  });

  test('un fichier non documentaire supprimé : toute la suite, dans le doute', () => {
    retour();
    unlinkSync(join(clone, 'scripts/essai-moteur-alpha.ts'));
    commit();
    const l = lignes(socle(base).stdout);
    const tous = git('ls-files', 'src', 'frontend/src').split('\n').filter((f) => f.endsWith('.test.ts'));
    assert.deepEqual(l, [...tous].sort());
  });

  test('une base qui n’est pas un commit : sortie 2 et aucune liste partielle', () => {
    retour();
    const r = socle('0000000000000000000000000000000000000000');
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.stdout, '');
    assert.notEqual(r.stderr, '');
  });
});

describe('jouer : une liste de fichiers', () => {
  test('une liste est jouée seule : sortie 0, le rapport ne compte que ses 10 tests', { timeout: 600_000 }, () => {
    retour();
    const rapport = join(clone, 'resultats.tap');
    rmSync(rapport, { force: true });
    writeFileSync(join(clone, 'liste.txt'), 'frontend/src/outils/battlemap/flux.test.ts\n');
    const r = jouer('liste.txt');
    assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-3000));
    const tap = readFileSync(rapport, 'utf8');
    const ok = tap.split('\n').filter((l) => /^(ok|not ok) \d+ - /.test(l));
    assert.equal(ok.length, 10, tap.slice(0, 2000));
    assert.ok(ok.every((l) => l.startsWith('ok')));
    assert.ok(tap.includes('un flux sain mais calme (battement toutes les 20 s) ne bascule jamais en sondage'));
    assert.ok(!tap.includes('personnaliser'), 'aucun test d’un autre fichier');
  });

  test('une liste vide rend TAP 1..0 et la sortie 0', { timeout: 600_000 }, () => {
    retour();
    const rapport = join(clone, 'resultats.tap');
    rmSync(rapport, { force: true });
    writeFileSync(join(clone, 'vide.txt'), '');
    const r = jouer('vide.txt');
    assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-3000));
    assert.equal(readFileSync(rapport, 'utf8').trim(), 'TAP version 13\n1..0');
  });

  test('une liste vide reste rouge sur une erreur de type', { timeout: 600_000 }, () => {
    retour();
    writeFileSync(join(clone, 'src/zz-type-casse.ts'), "export const n: number = 'pas un nombre';\n");
    writeFileSync(join(clone, 'vide.txt'), '');
    const r = jouer('vide.txt');
    assert.notEqual(r.status, 0, (r.stdout + r.stderr).slice(-2000));
  });

  test('un fichier de liste qui n’existe pas : sortie 2', () => {
    retour();
    writeFileSync(join(clone, 'liste.txt'), 'src/fantome.test.ts\n');
    assert.equal(jouer('liste.txt').status, 2);
  });

  test('la liste du socle d’un changement de module se joue verte, sans test d’un autre fichier', { timeout: 1_800_000 }, () => {
    retour();
    touche('frontend/src/outils/battlemap/flux.ts');
    commit();
    const s = socle(base);
    assert.equal(s.status, 0, s.stderr);
    // Ce fichier-ci écrit des chemins non littéraux : le socle le range dans toute liste (dans le doute on joue) ;
    // le rejouer ici ferait jouer ce test par lui-même sans fin.
    const soi = 'src/scripts-tests/socle-jouer-ensemble-besoin.test.ts';
    const liste = lignes(s.stdout);
    assert.ok(liste.length > 0 && liste.length < 300);
    assert.ok(liste.includes('frontend/src/outils/battlemap/flux.test.ts'));
    // Un échantillon borné : flux.test.ts plus les deux premiers autres fichiers de la liste triée, hors src/e2e/.
    const flux = 'frontend/src/outils/battlemap/flux.test.ts';
    const autres = [...liste].sort().filter((f) => f !== flux && f !== soi && !f.startsWith('src/e2e/'));
    const echantillon = [flux, ...autres.slice(0, 2)];
    writeFileSync(join(clone, 'liste-socle.txt'), `${echantillon.join('\n')}\n`);
    assert.ok(lignes(readFileSync(join(clone, 'liste-socle.txt'), 'utf8')).length <= 3);
    const r = jouer('liste-socle.txt');
    assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-4000));
    const tap = readFileSync(join(clone, 'resultats.tap'), 'utf8');
    const sources = echantillon.map((f) => readFileSync(join(clone, f), 'utf8')).join('\n');
    // Titres des fichiers de l'échantillon : littéraux, ou gabarits dont chaque ${…} vaut n'importe quoi.
    const titres = [...sources.matchAll(/\b(?:describe|test|it)\s*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => {
      const morceaux = m[2].split(/\$\{[^}]*\}/).map((x) => x.replace(/\\(.)/g, '$1').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      return new RegExp(`^${morceaux.join('.*')}$`);
    });
    const rapport = tap.split('\n').filter((l) => /^\s*(not )?ok \d+ - /.test(l));
    assert.ok(!rapport.some((l) => /^\s*not ok/.test(l)));
    for (const l of rapport) {
      const nom = l.replace(/^\s*(not )?ok \d+ - /, '').replace(/ # .*$/, '');
      for (const part of nom.split(' > ')) assert.ok(titres.some((t) => t.test(part)), `test hors échantillon : ${nom}`);
    }
  });
});

// Ensemble tests of kanevas-tests-ecrans-communs, written from the « Livre » and « Précision » messages only: on the
// real repository, a common file takes its subject tests and a witness per screen; nothing else narrows.
const tousEcrans = () => git('ls-files', 'src/e2e').split('\n').filter((f) => f.endsWith('.test.ts')).sort();
const entete = (f: string, cle: string) => new RegExp(`^// ${cle}:(.*)$`, 'm').exec(readFileSync(join(clone, f), 'utf8'))?.[1].split(',').map((n) => n.trim()).filter(Boolean) ?? [];
const avecTests = () => [...new Set(tousEcrans().flatMap((f) => entete(f, 'ecrans')))].sort();
const liste = (niveau: string) => {
  const r = spawnSync(process.execPath, ['scripts/niveaux-tests.mjs', '--liste', niveau, base], { cwd: clone, encoding: 'utf8', env: env() });
  assert.equal(r.status, 0, r.stderr);
  return lignes(r.stdout).filter((f) => f.startsWith('src/e2e/')).sort();
};
// A new rule on a class the screens already use: a class nothing uses would leave the reading of ui.css in doubt.
const REGLE: Record<string, string> = { 'frontend/src/ui/ui.css': '.bouton-contenu-masque { outline: 0; }' };
const changer = (...fs: string[]) => {
  retour();
  for (const f of fs) appendFileSync(join(clone, f), f.endsWith('.css') ? `\n${REGLE[f] ?? '.zz-ensemble { color: red; }'}\n` : '\n// changement de test\n');
  git('add', '-A');
  commit();
};
const CADRE_COMMUN = ['frontend/src/cadre.css', 'frontend/src/cadre/Ariane.tsx'];
const manquants = (attendus: string[], choisis: string[]) => attendus.filter((f) => !choisis.includes(f));

describe('socle : un fichier commun, sur le dépôt réel', () => {
  after(retour);

  test('un changement du cadre prend tous les tests dont le cadre est le sujet', () => {
    changer(...CADRE_COMMUN);
    const sujets = tousEcrans().filter((f) => entete(f, 'sujet').includes('cadre'));
    assert.ok(sujets.length > 0, 'des tests déclarent le cadre comme sujet');
    assert.deepEqual(manquants(sujets, liste('socle')), []);
  });

  test('le fichier principal du cadre seul : pas tous les tests, et un témoin déclaré pour chaque écran qui a des tests', () => {
    changer('frontend/src/Cadre.tsx');
    const choisis = liste('socle');
    assert.ok(choisis.length <= 100, `${choisis.length} tests d’écran`);
    const temoignes = new Set(choisis.flatMap((f) => entete(f, 'temoin')));
    assert.deepEqual(avecTests().filter((e) => !temoignes.has(e)), []);
  });

  for (const [composant, fichier] of [['ui/tokens', 'frontend/src/ui/tokens.css'], ['ui/ui', 'frontend/src/ui/ui.css']]) {
    test(`un ajout à ${fichier} : pas tous les tests, et ceux dont ${composant} est le sujet en sont`, () => {
      changer(fichier);
      const choisis = liste('socle');
      assert.ok(choisis.length <= 100, `${choisis.length} tests d’écran`);
      const sujets = tousEcrans().filter((f) => entete(f, 'sujet').includes(composant));
      assert.ok(sujets.length > 0, `des tests déclarent ${composant} comme sujet`);
      assert.deepEqual(manquants(sujets, choisis), []);
    });
  }

  test('une règle d’ui.css que la lecture ne sait pas borner (classe que rien n’emploie) : tous les tests d’écran', () => {
    retour();
    appendFileSync(join(clone, 'frontend/src/ui/ui.css'), `\n.${['zz', 'regle', 'neuve'].join('-')} { color: red; }\n`);
    git('add', '-A');
    commit();
    assert.deepEqual(liste('socle'), tousEcrans());
  });

  test('le niveau fiche et le niveau écrans gardent tous les tests d’écran pour un changement du cadre', () => {
    changer(...CADRE_COMMUN);
    for (const niveau of ['fiche', 'ecrans']) assert.deepEqual(liste(niveau), tousEcrans(), niveau);
  });

  test('le harnais des tests ou un chemin que rien ne place : tous les tests d’écran, témoins déclarés ou non', () => {
    changer('src/e2e/harnais.ts');
    assert.deepEqual(liste('socle'), tousEcrans(), 'harnais');
    retour();
    writeFileSync(join(clone, 'zz-orphelin.dat'), 'x');
    git('add', '-A');
    commit();
    assert.deepEqual(liste('socle'), tousEcrans(), 'chemin inconnu');
  });

  test('le fichier d’une page joue les tests de cette page, seul comme avec un changement du cadre', () => {
    changer('frontend/src/ecrans/jetons.tsx');
    const page = liste('ecrans');
    const delaPage = tousEcrans().filter((f) => entete(f, 'ecrans').includes('jetons'));
    assert.ok(delaPage.length > 1, 'plusieurs tests ouvrent la page');
    assert.deepEqual(manquants(delaPage, page), []);
    assert.deepEqual(liste('socle'), page, 'seul : comme le niveau écrans');
    changer('frontend/src/ecrans/jetons.tsx', ...CADRE_COMMUN);
    assert.deepEqual(manquants(delaPage, liste('socle')), [], 'avec le cadre');
  });

  test('un test d’écran modifié se joue, même s’il n’est ni témoin ni sujet', () => {
    const autre = tousEcrans().find((f) => !entete(f, 'temoin').length && !entete(f, 'sujet').length);
    assert.ok(autre, 'un test d’écran ordinaire existe');
    changer(...CADRE_COMMUN);
    assert.ok(!liste('socle').includes(autre), `${autre} n’est pas choisi par le cadre seul`);
    changer(...CADRE_COMMUN, autre);
    assert.ok(liste('socle').includes(autre), autre);
  });
});

describe('la garde « un témoin par écran »', () => {
  after(retour);

  const garde = () => {
    git('add', '-A');
    git('commit', '-q', '--allow-empty', '-m', 'changement');
    const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', 'src/scripts-tests/temoins-ecrans.test.ts'], { cwd: clone, encoding: 'utf8', env: env(), maxBuffer: 1 << 26 });
    return { code: r.status, sortie: `${r.stdout}${r.stderr}` };
  };

  test('verte sur le dépôt livré', () => {
    retour();
    const r = garde();
    assert.equal(r.code, 0, r.sortie);
  });

  test('rouge, en nommant l’écran, quand un écran qui a des tests perd ses témoins', () => {
    retour();
    const ecran = 'historique';
    const temoins = tousEcrans().filter((f) => entete(f, 'temoin').includes(ecran));
    assert.ok(temoins.length > 0, 'l’écran a un témoin avant');
    for (const f of temoins) {
      const chemin = join(clone, f);
      writeFileSync(chemin, readFileSync(chemin, 'utf8').replace(/^\/\/ temoin:.*\n/m, ''));
    }
    const r = garde();
    assert.notEqual(r.code, 0, r.sortie);
    assert.ok(r.sortie.includes(`« ${ecran} »`), r.sortie);
  });

  test('verte sur un écran neuf sans aucun test, rouge dès qu’un test sans témoin l’ouvre', () => {
    retour();
    writeFileSync(join(clone, 'frontend/src/ecrans/zz-neuf.tsx'), 'export default {};\n');
    const sans = garde();
    assert.equal(sans.code, 0, sans.sortie);
    writeFileSync(join(clone, 'src/e2e/zz-neuf.test.ts'), "// ecrans: zz-neuf\nimport { test } from 'node:test';\ntest('x', () => {});\n");
    const avec = garde();
    assert.notEqual(avec.code, 0, avec.sortie);
    assert.ok(avec.sortie.includes('« zz-neuf »'), avec.sortie);
  });
});
