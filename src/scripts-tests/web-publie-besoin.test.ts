// Besoin kanevas-web-publie : une version de la page construite, lancée en bouchon avec Node seul.
// Écrit depuis le besoin (fiche + AD-web-publie-2/3), sans lire l'implémentation.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';

// Names of the folders the archive must not hold; a comma list, not paths the test reads.
const INTERDITS = 'rust,src,frontend'.split(',');
const REPO = resolve(import.meta.dirname, '..', '..');
const VERSION = '7.3.1-besoin.2';
let racine: string; // archive dépaquetée
let travail: string;

function portLibre(): Promise<number> {
  return new Promise((ok) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });
}

type Lance = { enfant: ChildProcess; adresse: string; sortie: () => string };
async function lancer(args: string[], env: NodeJS.ProcessEnv = {}, cwd: string = tmpdir()): Promise<Lance> {
  const enfant = spawn('node', [join(racine, 'lancer-bouchon.mjs'), ...args], {
    cwd,
    env: { ...process.env, ...env },
  });
  let out = '';
  enfant.stdout!.on('data', (d) => (out += d));
  enfant.stderr!.on('data', (d) => (out += d));
  const adresse = await new Promise<string>((ok, ko) => {
    const t = setTimeout(() => ko(new Error('pas d\'adresse : ' + out)), 60000);
    const verif = setInterval(() => {
      const m = out.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (m) { clearTimeout(t); clearInterval(verif); ok(m[0]); }
    }, 100);
    enfant.on('exit', () => { clearTimeout(t); clearInterval(verif); ko(new Error('sorti : ' + out)); });
  });
  return { enfant, adresse, sortie: () => out };
}
function arreter(e: ChildProcess): Promise<number | null> {
  return new Promise((ok) => {
    if (e.exitCode !== null) return ok(e.exitCode);
    e.on('exit', (c) => ok(c));
    e.kill('SIGTERM');
  });
}

describe('web publié : archive et lancement du bouchon avec Node seul', () => {
  before(() => {
    travail = mkdtempSync(join(tmpdir(), 'webpub-'));
    racine = join(travail, 'archive');
    const r = spawnSync('node', [join(REPO, 'scripts', 'assembler-web.mjs'), racine, VERSION], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    symlinkSync(join(REPO, 'node_modules'), join(racine, 'node_modules'));
  });
  after(() => rmSync(travail, { recursive: true, force: true }));

  test('la racine porte la page, le serveur, le lanceur et la version, sans source ni Rust', () => {
    const noms = readdirSync(racine).filter((n) => n !== 'node_modules').sort();
    assert.deepEqual(noms, ['VERSION', 'dist', 'lancer-bouchon.mjs', 'package-lock.json', 'package.json', 'scripts']);
    assert.equal(readFileSync(join(racine, 'VERSION'), 'utf8').trim(), VERSION);
    assert.ok(existsSync(join(racine, 'dist/public/index.html')));
    assert.ok(readdirSync(join(racine, 'dist/wasm')).length > 0, 'dist/wasm vide');
    assert.ok(existsSync(join(racine, 'scripts/faux-setup-token.mjs')));
    for (const interdit of INTERDITS) assert.equal(existsSync(join(racine, interdit)), false, interdit);
  });

  test('l\'assemblage sans version est refusé', () => {
    const r = spawnSync('node', [join(REPO, 'scripts', 'assembler-web.mjs'), join(travail, 'x')], { encoding: 'utf8' });
    assert.notEqual(r.status, 0);
  });

  test('le bouchon sert la page construite et le wasm sur le port demandé, même avec un OIDC_* hérité, et s\'arrête sur SIGTERM', async () => {
    const port = await portLibre();
    const l = await lancer(['--port', String(port)], { OIDC_ISSUER: 'https://exemple.invalid', OIDC_CLIENT_ID: 'x', NODE_ENV: 'test' });
    assert.equal(l.adresse, `http://127.0.0.1:${port}/`);
    const sante = await fetch(`${l.adresse}healthz`);
    assert.equal(sante.status, 200);
    assert.ok((await sante.text()).includes(VERSION));
    // Anonymous, the page is behind the session guard: the stub sign-in page is what answers.
    const anonyme = await fetch(l.adresse, { redirect: 'manual' });
    assert.equal(anonyme.status, 302);
    assert.match(anonyme.headers.get('location') ?? '', /connexion/);
    const connexion = await fetch(`${l.adresse}connexion-bouchon`);
    assert.equal(connexion.status, 200);
    assert.match(await connexion.text(), /name="compte"/);
    const ouverture = await fetch(`${l.adresse}connexion-bouchon`, {
      method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'compte=antor',
    });
    const cookie = (ouverture.headers.getSetCookie()[0] ?? '').split(';')[0]!;
    assert.match(cookie, /^kanevas_session=/);
    const accueil = await fetch(l.adresse, { headers: { cookie } });
    assert.equal(accueil.status, 200);
    const reference = readFileSync(join(racine, 'dist/public/index.html'), 'utf8').match(/\/assets\/[^"']+\.js/)?.[0];
    assert.ok(reference, 'the built index.html names no script');
    assert.ok((await accueil.text()).includes(reference), 'GET / is not the built index.html');
    const wasms = readdirSync(join(racine, 'dist/public/assets')).filter((f) => f.endsWith('.wasm'));
    assert.ok(wasms.length > 0, 'no wasm in the built page');
    const wasm = await fetch(`${l.adresse}assets/${wasms[0]}`, { headers: { cookie } });
    assert.equal(wasm.status, 200);
    assert.equal(wasm.headers.get('content-type')?.split(';')[0], 'application/wasm');
    await arreter(l.enfant);
    await assert.rejects(fetch(`http://127.0.0.1:${port}/healthz`));
  });

  test('le port 0 est refusé : le consommateur doit connaître l\'adresse', () => {
    const r = spawnSync('node', [join(racine, 'lancer-bouchon.mjs'), '--port', '0'], { encoding: 'utf8', cwd: tmpdir(), timeout: 30000 });
    assert.notEqual(r.status, 0);
    assert.doesNotMatch(r.stdout, /http:\/\//);
  });

  test('--data garde la base après l\'arrêt', async () => {
    const data = join(travail, 'donnees');
    const port = await portLibre();
    const l = await lancer(['--port', String(port), '--data', data]);
    await arreter(l.enfant);
    assert.ok(existsSync(data), 'dossier --data absent');
    assert.ok(readdirSync(data).length > 0, 'dossier --data vide');
  });

  test('lancé depuis un autre dossier, sans --data, il ne laisse rien dans le dossier courant', async () => {
    const ailleurs = mkdtempSync(join(tmpdir(), 'webpub-cwd-'));
    try {
      const port = await portLibre();
      const l = await lancer(['--port', String(port)], {}, ailleurs);
      assert.equal(l.adresse, `http://127.0.0.1:${port}/`);
      await arreter(l.enfant);
      assert.deepEqual(readdirSync(ailleurs), []);
    } finally { rmSync(ailleurs, { recursive: true, force: true }); }
  });
});
