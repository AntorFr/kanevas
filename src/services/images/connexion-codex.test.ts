// Tests of the Codex connection session (AD-codex-1 to 5), written from the need: injected programs
// (`node -e`), injected clock. Expected values are literals of the design.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';

import { ConnexionCodex, DUREE_SESSION_MS, tirerAdresseEtCode, type ProgrammeCodex } from './connexion-codex.ts';
import { existsTmp, readFileTmp, statTmp } from '../../routes/fichiers-temporaires.js';

const dirs: string[] = [];
const sessions: ConnexionCodex[] = [];
afterEach(async () => {
  for (const s of sessions.splice(0)) await s.fermer();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const noeud = (js: string): ProgrammeCodex => ({ commande: process.execPath, args: ['-e', js] });
const IMPRIME = `console.log('Open https://auth.openai.com/codex/device'); console.log('code'); console.log('ABCD-EFGH1');`;
const ECRIT = `require('fs').writeFileSync(process.env.CODEX_HOME + '/auth.json', '{"secret":"TOPSECRET"}');`;

function monter(programme: ProgrammeCodex, extra: Partial<ConstructorParameters<typeof ConnexionCodex>[0]> = {}) {
  const home = mkdtempSync(join(tmpdir(), 'kanevas-cx-'));
  dirs.push(home);
  const h = { t: Date.parse('2026-12-01T10:00:00.000Z') };
  const c = new ConnexionCodex({ programme, codexHome: home, maintenant: () => h.t, config: () => ({ KANEVAS_STUB: undefined }), ...extra });
  sessions.push(c);
  return { c, home, h, auth: join(home, 'auth.json') };
}
const attendre = async (cond: () => boolean, ms = 10_000) => {
  const fin = Date.now() + ms;
  while (!cond() && Date.now() < fin) await new Promise((r) => setTimeout(r, 20));
  return cond();
};
const vivant = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe('kanevas-connexion-codex-session : session ConnexionCodex', () => {
  // Panne visée : l'adresse ou le code ne sort pas, ou la connexion n'est pas vue une fois le programme sorti 0 avec auth.json.
  it('succès : adresse, code, échéance +15 min ; attente puis connectee quand le programme sort 0 avec auth.json', async () => {
    const { c, auth } = monter(noeud(`${IMPRIME} setTimeout(()=>{${ECRIT} process.exit(0)}, 300);`));
    const d = await c.demarrer();
    assert.equal(d.adresse, 'https://auth.openai.com/codex/device');
    assert.equal(d.code, 'ABCD-EFGH1');
    assert.equal(d.expireLe, '2026-12-01T10:15:00.000Z');
    assert.equal(c.etatSession(d.connexionId), 'attente');
    assert.ok(await attendre(() => c.etatSession(d.connexionId) === 'connectee'));
    assert.ok(existsTmp(auth));
    assert.equal(c.etat().connecte, true);
  });

  // Panne visée : un échec du programme est pris pour une connexion.
  it('sortie 1 après le code : echouee, pas connecté', async () => {
    const { c } = monter(noeud(`${IMPRIME} setTimeout(()=>process.exit(1), 200);`));
    const d = await c.demarrer();
    assert.ok(await attendre(() => c.etatSession(d.connexionId) === 'echouee'));
    assert.equal(c.etat().connecte, false);
  });

  // Panne visée : un auth.json ancien fait passer pour réussie une sortie 0 qui n'a rien écrit.
  it('sortie 0 sans auth.json frais (ancien fichier présent) : echouee', async () => {
    const { c, auth } = monter(noeud(`${IMPRIME} setTimeout(()=>process.exit(0), 200);`));
    writeFileSync(auth, '{}');
    const vieux = new Date(Date.now() - 3600_000);
    utimesSync(auth, vieux, vieux);
    const d = await c.demarrer();
    assert.ok(await attendre(() => c.etatSession(d.connexionId) !== 'attente'));
    assert.equal(c.etatSession(d.connexionId), 'echouee');
  });

  it('sortie 0 sans auth.json du tout : echouee', async () => {
    const { c } = monter(noeud(`${IMPRIME} setTimeout(()=>process.exit(0), 200);`));
    const d = await c.demarrer();
    assert.ok(await attendre(() => c.etatSession(d.connexionId) !== 'attente'));
    assert.equal(c.etatSession(d.connexionId), 'echouee');
  });

  // Panne visée : le silence bloque indéfiniment ou laisse le programme vivant.
  it('silence : connexion_impossible après le délai, programme tué', async () => {
    const { c, home } = monter(noeud(`require('fs').writeFileSync(process.env.CODEX_HOME+'/pid', String(process.pid)); setInterval(()=>{},1000);`), { delaiAdresse: 400 });
    await assert.rejects(c.demarrer(), (e: { code?: string; message: string }) => e.code === 'connexion_impossible' && !/openai|ABCD/.test(e.message));
    const pid = Number(readFileTmp(join(home, 'pid'), 'utf8'));
    assert.ok(await attendre(() => !vivant(pid)));
    assert.equal(c.derniereCause, 'délai dépassé');
  });

  it('sortie avant le code (programme qui sort 3) : connexion_impossible, cause = code de sortie seul', async () => {
    const { c } = monter(noeud(`console.log('https://auth.openai.com/x TOPSECRET'); process.exit(3)`));
    await assert.rejects(c.demarrer(), (e: { code?: string }) => e.code === 'connexion_impossible');
    assert.equal(c.derniereCause, 'sorti avec le code 3');
  });

  it('programme absent : connexion_impossible', async () => {
    const { c } = monter({ commande: '/nonexistent/codex-xyz', args: [] });
    await assert.rejects(c.demarrer(), (e: { code?: string }) => e.code === 'connexion_impossible');
  });

  // Panne visée : une adresse d'un autre hôte est montrée à l'administrateur (hameçonnage).
  for (const hote of ['https://evil.example/device', 'https://openai.com.evil.example/x', 'https://notopenai.com/x', 'http://auth.openai.com/x', 'https://evil.example/?u=https://openai.com']) {
    it(`adresse refusée : ${hote}`, async () => {
      const { c } = monter(noeud(`console.log(${JSON.stringify(hote)}); console.log('ABCD-EFGH1'); setInterval(()=>{},1000)`), { delaiAdresse: 300 });
      await assert.rejects(c.demarrer(), (e: { code?: string }) => e.code === 'connexion_impossible');
    });
  }

  it('adresse chatgpt.com et sous-domaine acceptées ; escapes terminal tolérés ; code pris après l’adresse', async () => {
    const js = `console.log('ZZZZ-ZZZZ1 \\u001b[1;32mhttps://chatgpt.com/codex/device\\u001b[0m\\r'); console.log('\\u001b[94mWXYZ-1234\\u001b[0m'); setInterval(()=>{},1000)`;
    const { c } = monter(noeud(js));
    const d = await c.demarrer();
    assert.equal(d.adresse, 'https://chatgpt.com/codex/device');
    assert.equal(d.code, 'WXYZ-1234');
  });

  it('tirerAdresseEtCode : adresse seule sans code → code null ; code avant l’adresse ignoré', () => {
    assert.deepEqual(tirerAdresseEtCode('https://auth.openai.com/d\n'), { adresse: 'https://auth.openai.com/d', code: null });
    assert.equal(tirerAdresseEtCode('AAAA-BBBB https://auth.openai.com/d\n').code, null);
    assert.deepEqual(tirerAdresseEtCode(''), { adresse: null, code: null });
  });

  // Panne visée : deux sessions vivantes (AD-5) ; l'ancien identifiant reste valable.
  it('remplacement : le second démarrage tue le premier, son identifiant est expiré', async () => {
    const { c, home } = monter(noeud(`require('fs').appendFileSync(process.env.CODEX_HOME+'/pids', process.pid+'\\n'); ${IMPRIME} setInterval(()=>{},1000)`));
    const a = await c.demarrer();
    const b = await c.demarrer();
    assert.notEqual(a.connexionId, b.connexionId);
    assert.throws(() => c.etatSession(a.connexionId), (e: { code?: string }) => e.code === 'connexion_expiree');
    assert.equal(c.etatSession(b.connexionId), 'attente');
    const pids = readFileTmp(join(home, 'pids'), 'utf8').trim().split('\n').map(Number);
    assert.equal(pids.length, 2);
    assert.ok(await attendre(() => !vivant(pids[0]!)));
    assert.equal(vivant(pids[1]!), true);
  });

  // Panne visée : l'échéance ne suit pas l'horloge injectée.
  it('expiration sur l’horloge : valide à 14 min 59 s, connexion_expiree à 15 min, programme tué', async () => {
    const { c, h, home } = monter(noeud(`require('fs').writeFileSync(process.env.CODEX_HOME+'/pid', String(process.pid)); ${IMPRIME} setInterval(()=>{},1000)`));
    const d = await c.demarrer();
    h.t += DUREE_SESSION_MS - 1000;
    assert.equal(c.etatSession(d.connexionId), 'attente');
    h.t += 1000;
    assert.throws(() => c.etatSession(d.connexionId), (e: { code?: string }) => e.code === 'connexion_expiree');
    const fPid = join(home, 'pid');
    assert.ok(await attendre(() => existsTmp(fPid) && readFileTmp(fPid, 'utf8').length > 0));
    const pid = Number(readFileTmp(fPid, 'utf8'));
    assert.ok(await attendre(() => !vivant(pid)));
  });

  it('identifiant inconnu : connexion_expiree', () => {
    const { c } = monter(noeud(''));
    assert.throws(() => c.etatSession('inconnu'), (e: { code?: string }) => e.code === 'connexion_expiree');
  });

  // Panne visée : annuler ne tue que le programme, pas ce qu'il a lancé.
  it('annulation : tue le groupe (petit-enfant compris) ; identifiant expiré ; idempotente', async () => {
    const js = `${IMPRIME} const k = require('child_process').spawn('sleep',['300'],{stdio:'ignore'}); require('fs').writeFileSync(process.env.CODEX_HOME+'/kid', String(k.pid)); setInterval(()=>{},1000)`;
    const { c, home } = monter(noeud(js));
    const d = await c.demarrer();
    await attendre(() => existsTmp(join(home, 'kid')));
    const kid = Number(readFileTmp(join(home, 'kid'), 'utf8'));
    assert.equal(vivant(kid), true);
    await c.annuler();
    assert.ok(await attendre(() => !vivant(kid)));
    assert.throws(() => c.etatSession(d.connexionId), (e: { code?: string }) => e.code === 'connexion_expiree');
    await c.annuler();
  });

  it('fermer tue aussi le programme', async () => {
    const { c, home } = monter(noeud(`${IMPRIME} require('fs').writeFileSync(process.env.CODEX_HOME+'/pid', String(process.pid)); setInterval(()=>{},1000)`));
    await c.demarrer();
    const fPid = join(home, 'pid');
    assert.ok(await attendre(() => existsTmp(fPid) && readFileTmp(fPid, 'utf8').length > 0));
    const pid = Number(readFileTmp(fPid, 'utf8'));
    await c.fermer();
    assert.ok(await attendre(() => !vivant(pid)));
  });

  // Panne visée : l'environnement du programme porte un jeton ou l'OIDC du serveur.
  it('environnement du programme : PATH, HOME (dossier jetable), CODEX_HOME — rien d’autre ; stdin fermé ; CODEX_HOME 0700', async () => {
    process.env.OIDC_CLIENT_SECRET = 'fuite';
    process.env.CLAUDE_CODE_OAUTH_TOKEN = 'fuite';
    try {
      const { c, home } = monter(noeud(`${IMPRIME} require('fs').writeFileSync(process.env.CODEX_HOME+'/env', JSON.stringify([Object.keys(process.env).sort(), process.env.HOME])); setInterval(()=>{},1000)`));
      await c.demarrer();
      await attendre(() => existsTmp(join(home, 'env')));
      const [cles, h] = JSON.parse(readFileTmp(join(home, 'env'), 'utf8')) as [string[], string];
      assert.deepEqual(cles, ['CODEX_HOME', 'HOME', 'PATH']);
      assert.notEqual(h, home);
      assert.equal(statTmp(home).mode & 0o777, 0o700);
    } finally {
      delete process.env.OIDC_CLIENT_SECRET;
      delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
    }
  });

  // Panne visée : le dossier du moteur absent fait échouer le démarrage sans message fixe.
  it('CODEX_HOME absent : créé en 0700 avant le lancement', async () => {
    const racine = mkdtempSync(join(tmpdir(), 'kanevas-cx-'));
    dirs.push(racine);
    const home = join(racine, 'neuf');
    const c = new ConnexionCodex({ programme: noeud(`${IMPRIME} setInterval(()=>{},1000)`), codexHome: home, config: () => ({}) });
    sessions.push(c);
    await c.demarrer();
    assert.equal(statTmp(home).mode & 0o777, 0o700);
  });

  // Panne visée : la déconnexion laisse auth.json, ou échoue si le programme échoue / si rien n'est connecté.
  it('déconnexion : codex logout lancé puis auth.json supprimé ; idempotente ; un logout en échec ne laisse pas « connecté »', async () => {
    const { c, home, auth } = monter(noeud(''), { programmeLogout: noeud(`require('fs').appendFileSync(process.env.CODEX_HOME+'/logout','x'); process.exit(1)`) });
    writeFileSync(auth, '{}');
    assert.equal(c.etat().connecte, true);
    const e = await c.deconnecter();
    assert.deepEqual(e, { connecte: false, connecteLe: null });
    assert.equal(existsTmp(auth), false);
    assert.equal(readFileTmp(join(home, 'logout'), 'utf8'), 'x');
    assert.deepEqual(await c.deconnecter(), { connecte: false, connecteLe: null });
  });

  it('déconnexion sous bouchon : pas de programme, seul le fichier part', async () => {
    const { c, home, auth } = monter(noeud(''), { config: () => ({ KANEVAS_STUB: '1' }), programmeLogout: noeud(`require('fs').writeFileSync(process.env.CODEX_HOME+'/logout','x')`) });
    writeFileSync(auth, '{}');
    await c.deconnecter();
    assert.equal(existsTmp(auth), false);
    assert.equal(existsTmp(join(home, 'logout')), false);
  });

  it('déconnexion annule la session ouverte', async () => {
    const { c } = monter(noeud(`${IMPRIME} setInterval(()=>{},1000)`), { programmeLogout: noeud('') });
    const d = await c.demarrer();
    await c.deconnecter();
    assert.throws(() => c.etatSession(d.connexionId), (e: { code?: string }) => e.code === 'connexion_expiree');
  });

  it('état : connecteLe est la date du fichier, jamais son contenu', async () => {
    const { c, auth } = monter(noeud(''));
    writeFileSync(auth, '{"secret":"TOPSECRET"}');
    const t = new Date('2026-11-30T08:00:00.000Z');
    utimesSync(auth, t, t);
    assert.deepEqual(c.etat(), { connecte: true, connecteLe: '2026-11-30T08:00:00.000Z' });
  });
});
