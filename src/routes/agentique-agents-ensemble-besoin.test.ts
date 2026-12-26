import assert from 'node:assert/strict';
import { test } from 'node:test';

// Ensemble tests of kanevas-agentique-agents (B-145 for agents, P-38 steps 4 and 5 and its failure paths), written from
// the fiche (## Livre, Critère de sortie as amended: « n'écrit rien quand l'échec précède tout outil ; ce que l'agent
// avait déjà écrit reste »), docs/parcours.md (P-38) and the README recipe only.
// Real app in stub mode, real routes, real database and real tools; only the assistant's transport is replaced by a
// script (the outer turn and the nested one go through the same transport), and the stub transport for the recipe.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterApi } = await import('./monde-routes-api.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
const { repondre } = await import('../services/assistant/repondre.js');
import type { DemandeAgent } from '../services/assistant/transport.js';

type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };

const L = '/api/instance/agentique/elements';
const FIXE = "L'agent n'a pas répondu.";
const nomsDe = (o: { nom: string }[]) => o.map((x) => x.nom);
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}

async function monde() {
  const app = await monterApi();
  assert.equal(semerMondeApi(app.db), true);
  const h: Record<string, H> = {};
  for (const c of ['admin', 'antor', 'lea']) h[c] = await connecter(app, c);
  const r = await app.inject({ method: 'POST', url: '/api/univers', headers: h.antor, payload: { nom: 'Table agents' } });
  assert.equal(r.statusCode, 201);
  const U = r.json().id as number;
  const m = await app.inject({ method: 'POST', url: `/api/univers/${U}/membres`, headers: h.antor, payload: { username: 'lea', role: 'joueur' } });
  assert.ok(m.statusCode < 300, m.body);
  const compte = (nom: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', nom).id as number;
  const agent = async (nom: string, visibilite: 'tous' | 'mj', outils: string[] | null, univers = U) => {
    const a = await app.inject({ method: 'POST', url: L, headers: h.admin, payload: { sorte: 'agent', nom, description: `Décrit ${nom}.`, contenu: `CORPS-${nom}`, outils } });
    assert.equal(a.statusCode, 201, a.body);
    const id = String(a.json().id);
    const i = await app.inject({ method: 'PUT', url: `${L}/${id}/imports/univers/${univers}`, headers: h.admin, payload: { visibilite } });
    assert.ok(i.statusCode < 300, i.body);
    return id;
  };
  const fiches = (univers = U) => one(app, 'SELECT count(*) n FROM fiches WHERE univers_id = ?', univers).n as number;
  return { app, h, U, compte, agent, fiches };
}

type W = Awaited<ReturnType<typeof monde>>;
type Script = (d: DemandeAgent, appel: number) => Promise<string>;

/**
 * Plays one outer turn of `qui` in the universe: the outer script runs the tool `demander_a_agent` of its catalogue
 * and answers with what the tool returned; a nested turn (recognised by the agent's body in the system text) runs
 * `imbrique`. Returns what the outer turn saw and the nested requests.
 */
async function jouer(w: W, qui: string, nom: string, demande: string, imbrique: Script, opts: { delaiAgentMs?: number; univers?: number } = {}) {
  const imbriques: DemandeAgent[] = [];
  let externe: DemandeAgent | undefined;
  let resultat: any;
  const reponse = await repondre(w.app.db, w.compte(qui), opts.univers ?? w.U, 'Bonjour', [], {
    config: { KANEVAS_STUB: '1' } as any,
    delaiAgentMs: opts.delaiAgentMs,
    transport: {
      nom: 'script',
      async repondre(d) {
        if (d.systeme.includes('CORPS-')) {
          imbriques.push(d);
          return imbrique(d, imbriques.length);
        }
        externe = d;
        const o = d.outils.find((x) => x.nom === 'demander_a_agent');
        if (!o) return 'SANS-OUTIL';
        resultat = await o.executer({ nom, demande });
        return 'fin';
      },
    },
  });
  return { reponse, resultat, imbriques, externe: externe! };
}

// --- nominal -------------------------------------------------------------------------------------------------

test('B-145 · Mira-MJ confie une demande à un agent : l’outil rend la réponse de l’agent, qui reçoit corps, demande et outils listés', async () => {
  const w = await monde();
  await w.agent('Archiviste', 'tous', ['chercher', 'creer_fiche']);
  const r = await jouer(w, 'antor', 'Archiviste', 'range les archives', async () => 'Archives rangées.');
  assert.equal(r.resultat.ok, true);
  assert.equal(r.resultat.donnees.reponse, 'Archives rangées.');
  assert.equal(r.imbriques.length, 1);
  assert.ok(r.imbriques[0].systeme.endsWith('CORPS-Archiviste'));
  assert.deepEqual(r.imbriques[0].historique, []);
  assert.equal(r.imbriques[0].message, 'range les archives');
  assert.deepEqual(nomsDe(r.imbriques[0].outils).sort(), ['chercher', 'creer_fiche']);
  await w.app.close();
});

// --- le catalogue de l'agent ne dépasse jamais celui de l'appelant ---------------------------------------------

test('B-145 · un agent qui liste tout, y compris lire_skill et demander_a_agent : il n’a ni l’un ni l’autre, et rien hors du catalogue du MJ', async () => {
  const w = await monde();
  await w.agent('Archiviste', 'tous', ['chercher']);
  // A skill is active too, so that the caller's catalogue holds lire_skill next to demander_a_agent.
  const sk = await w.app.inject({ method: 'POST', url: L, headers: w.h.admin, payload: { sorte: 'skill', nom: 'Rangement', description: 'Ranger.', contenu: 'Texte.' } });
  assert.equal(sk.statusCode, 201, sk.body);
  await w.app.inject({ method: 'PUT', url: `${L}/${sk.json().id}/imports/univers/${w.U}`, headers: w.h.admin, payload: { visibilite: 'tous' } });
  // The caller's catalogue, as the outer turn sees it.
  const base = await jouer(w, 'antor', 'Archiviste', 'x', async () => 'ok');
  const tout = nomsDe(base.externe.outils);
  assert.ok(tout.includes('demander_a_agent'));
  assert.ok(tout.includes('lire_skill'));
  await w.agent('Gourmand', 'tous', [...tout, 'ecrire_inexistant']);
  const r = await jouer(w, 'antor', 'Gourmand', 'x', async () => 'ok');
  const recus = nomsDe(r.imbriques[0].outils);
  assert.equal(recus.includes('demander_a_agent'), false);
  assert.equal(recus.includes('lire_skill'), false);
  assert.equal(recus.includes('ecrire_inexistant'), false);
  assert.equal(r.resultat.ok, true, 'un nom inconnu dans outils n’est pas une erreur');
  for (const n of recus) assert.ok(tout.includes(n), `${n} hors du catalogue de l'appelant`);
  assert.ok(recus.length > 2, 'le reste du catalogue de l’appelant passe');
  await w.app.close();
});

test('B-145 · l’agent d’un joueur n’a pas les outils d’écriture que seul le MJ possède, même si l’agent les liste', async () => {
  const w = await monde();
  await w.agent('Archiviste', 'tous', ['chercher']);
  const mj = nomsDe((await jouer(w, 'antor', 'Archiviste', 'x', async () => 'ok')).externe.outils);
  const jo = nomsDe((await jouer(w, 'lea', 'Archiviste', 'x', async () => 'ok')).externe.outils);
  const seulMJ = mj.filter((n) => !jo.includes(n));
  assert.ok(seulMJ.length > 0, 'le MJ a des outils que le joueur n’a pas');
  await w.agent('Gourmand', 'tous', mj);
  const r = await jouer(w, 'lea', 'Gourmand', 'x', async () => 'ok');
  assert.equal(r.resultat.ok, true);
  const recus = nomsDe(r.imbriques[0].outils);
  for (const n of seulMJ) assert.equal(recus.includes(n), false, `${n} est réservé au MJ`);
  for (const n of recus) assert.ok(jo.includes(n), `${n} hors du catalogue du joueur`);
  await w.app.close();
});

// --- audience -------------------------------------------------------------------------------------------------

test('B-145 · un joueur qui demande un agent « MJ uniquement » : « Introuvable. », comme pour un nom qui n’existe pas, et l’agent n’est jamais joué', async () => {
  const w = await monde();
  await w.agent('Chef secret', 'mj', ['chercher', 'creer_fiche']);
  await w.agent('Guetteur', 'tous', ['chercher']);
  const avant = w.fiches();
  const secret = await jouer(w, 'lea', 'Chef secret', 'crée une fiche', async () => 'jamais');
  const inconnu = await jouer(w, 'lea', 'Nom qui nexiste pas', 'crée une fiche', async () => 'jamais');
  assert.deepEqual(secret.resultat, { ok: false, erreur: 'Introuvable.' });
  assert.deepEqual(secret.resultat, inconnu.resultat);
  assert.equal(secret.imbriques.length, 0);
  assert.equal(w.fiches(), avant);
  await w.app.close();
});

test('B-145 · le MJ voit l’agent « MJ uniquement », le joueur ne le voit ni dans « Agents disponibles » ni dans ses outils s’il est seul', async () => {
  const w = await monde();
  await w.agent('Chef secret', 'mj', ['chercher']);
  const mj = await jouer(w, 'antor', 'Chef secret', 'x', async () => 'ok');
  assert.ok(mj.externe.systeme.includes('Agents disponibles'));
  assert.ok(mj.externe.systeme.includes('Chef secret — Décrit Chef secret.'));
  assert.equal(mj.resultat.ok, true);
  const jo = await jouer(w, 'lea', 'Chef secret', 'x', async () => 'ok');
  assert.equal(jo.externe.systeme.includes('Chef secret'), false);
  assert.equal(jo.externe.systeme.includes('Agents disponibles'), false);
  assert.equal(nomsDe(jo.externe.outils).includes('demander_a_agent'), false);
  assert.equal(jo.resultat, undefined, 'le script n’a pas pu appeler un outil absent');
  await w.app.close();
});

test('B-145 · un joueur voit « Guetteur — … » (pour tous) et son outil, pas l’agent MJ ; le nom d’un skill n’est pas un agent', async () => {
  const w = await monde();
  await w.agent('Chef secret', 'mj', ['chercher']);
  await w.agent('Guetteur', 'tous', ['chercher']);
  const s = await w.app.inject({ method: 'POST', url: L, headers: w.h.admin, payload: { sorte: 'skill', nom: 'Procédure', description: 'Une procédure.', contenu: 'CORPS-Procédure' } });
  assert.equal(s.statusCode, 201, s.body);
  await w.app.inject({ method: 'PUT', url: `${L}/${s.json().id}/imports/univers/${w.U}`, headers: w.h.admin, payload: { visibilite: 'tous' } });
  const ok = await jouer(w, 'lea', 'Guetteur', 'x', async () => 'Rien à signaler.');
  assert.ok(ok.externe.systeme.includes('Guetteur — Décrit Guetteur.'));
  assert.equal(ok.externe.systeme.includes('Chef secret'), false);
  assert.equal(ok.resultat.donnees.reponse, 'Rien à signaler.');
  const sk = await jouer(w, 'lea', 'Procédure', 'x', async () => 'jamais');
  assert.deepEqual(sk.resultat, { ok: false, erreur: 'Introuvable.' });
  assert.equal(sk.imbriques.length, 0);
  await w.app.close();
});

// --- événements ------------------------------------------------------------------------------------------------

test('B-145 · un agent qui écrit : la fiche existe et son événement est dans la réponse externe', async () => {
  const w = await monde();
  await w.agent('Scribe', 'tous', ['chercher', 'creer_fiche']);
  const avant = w.fiches();
  const r = await jouer(w, 'antor', 'Scribe', 'crée Tour du guet', async (d) => {
    const o = d.outils.find((x) => x.nom === 'creer_fiche')!;
    const res = await o.executer({ type: 'lieu', titre: 'Tour du guet' });
    assert.equal(res.ok, true, JSON.stringify(res));
    return 'Fiche créée.';
  });
  assert.equal(w.fiches(), avant + 1);
  assert.equal(r.reponse.evenements.length, 1);
  assert.equal(r.reponse.evenements[0].type, 'fiche_creee');
  assert.ok(r.reponse.evenements[0].libelle.includes('Tour du guet'));
  assert.equal(r.resultat.donnees.reponse, 'Fiche créée.');
  await w.app.close();
});

test('B-145 · un agent qui n’écrit pas ne renvoie aucun événement', async () => {
  const w = await monde();
  await w.agent('Guetteur', 'tous', ['chercher']);
  const r = await jouer(w, 'antor', 'Guetteur', 'x', async () => 'Rien.');
  assert.deepEqual(r.reponse.evenements, []);
  await w.app.close();
});

// --- chemins d'échec -------------------------------------------------------------------------------------------

test('P-38 échec · le transport de l’agent échoue avant tout outil : message fixe sans la cause ni le jeton, rien n’est écrit, aucun événement', async () => {
  const w = await monde();
  await w.agent('Scribe', 'tous', ['chercher', 'creer_fiche']);
  const avant = w.fiches();
  const r = await jouer(w, 'antor', 'Scribe', 'x', async () => {
    throw new Error('401 invalide sk-ant-SECRET-1234 token expiré');
  });
  assert.deepEqual(r.resultat, { ok: false, erreur: FIXE });
  assert.equal(JSON.stringify(r).includes('SECRET'), false);
  assert.equal(JSON.stringify(r).includes('expiré'), false);
  assert.equal(w.fiches(), avant);
  assert.deepEqual(r.reponse.evenements, []);
  await w.app.close();
});

test('P-38 échec · l’échéance de l’agent : message fixe, rien n’est écrit', async () => {
  const w = await monde();
  await w.agent('Scribe', 'tous', ['chercher', 'creer_fiche']);
  const avant = w.fiches();
  const r = await jouer(w, 'antor', 'Scribe', 'x', (d) => new Promise<string>((_, rej) => d.abort.signal.addEventListener('abort', () => rej(new Error('abandon sk-ant-SECRET-9')))), { delaiAgentMs: 60 });
  assert.deepEqual(r.resultat, { ok: false, erreur: FIXE });
  assert.equal(JSON.stringify(r).includes('SECRET'), false);
  assert.equal(w.fiches(), avant);
  assert.deepEqual(r.reponse.evenements, []);
  await w.app.close();
});

test('P-38 échec · l’échéance quand le transport de l’agent ne rend jamais la main : message fixe', async () => {
  const w = await monde();
  await w.agent('Scribe', 'tous', ['chercher']);
  const r = await jouer(w, 'antor', 'Scribe', 'x', () => new Promise<string>(() => {}), { delaiAgentMs: 60 });
  assert.deepEqual(r.resultat, { ok: false, erreur: FIXE });
  await w.app.close();
});

test('AD-agents-4 (critère amendé) · l’agent a écrit une fiche puis échoue : la fiche reste, aucun événement n’est renvoyé, message fixe', async () => {
  const w = await monde();
  await w.agent('Scribe', 'tous', ['chercher', 'creer_fiche']);
  const avant = w.fiches();
  const r = await jouer(w, 'antor', 'Scribe', 'x', async (d) => {
    const res = await d.outils.find((x) => x.nom === 'creer_fiche')!.executer({ type: 'lieu', titre: 'Déjà écrite' });
    assert.equal(res.ok, true, JSON.stringify(res));
    throw new Error('panne sk-ant-SECRET-5');
  });
  assert.deepEqual(r.resultat, { ok: false, erreur: FIXE });
  assert.equal(JSON.stringify(r).includes('SECRET'), false);
  assert.equal(w.fiches(), avant + 1, 'ce que l’agent avait déjà écrit reste');
  assert.equal(one(w.app, "SELECT count(*) n FROM fiches WHERE titre = 'Déjà écrite'").n, 1);
  assert.deepEqual(r.reponse.evenements, [], 'aucun événement pour une écriture d’un tour échoué');
  await w.app.close();
});

test('P-38 · un refus d’outil dans le tour de l’agent n’est pas un échec de l’appel', async () => {
  const w = await monde();
  await w.agent('Guetteur', 'tous', ['chercher', 'lire_fiche']);
  const r = await jouer(w, 'antor', 'Guetteur', 'x', async (d) => {
    const res = await d.outils.find((x) => x.nom === 'lire_fiche')!.executer({ fiche: 999999 });
    assert.equal(res.ok, false);
    return 'Je ne trouve pas.';
  });
  assert.equal(r.resultat.ok, true);
  assert.equal(r.resultat.donnees.reponse, 'Je ne trouve pas.');
  await w.app.close();
});

// --- le bouchon d'Essai Kanka, par la route de l'assistant (README, recette des agents) -------------------------

async function bouchon() {
  const app = await monterApi();
  assert.equal(semerMondeApi(app.db), true);
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const U = one(app, 'SELECT id FROM univers WHERE nom = ?', 'Essai Kanka').id as number;
  const dire = async (h: H, message: string) => {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${U}/assistant/messages`, headers: h, payload: { message } });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { reponse: string; evenements: any[] };
  };
  const nb = (titre: string) => one(app, 'SELECT count(*) n FROM fiches WHERE titre = ?', titre).n as number;
  return { app, antor, lea, dire, nb };
}

test('bouchon · le MJ demande à « Chef de faction » de créer une fiche : réponse de l’agent, fiche créée, événement dans la réponse', async () => {
  const b = await bouchon();
  const r = await b.dire(b.antor, "demande à l'agent « Chef de faction » : crée une fiche Tour du guet");
  assert.ok(r.reponse.length > 0);
  assert.equal(b.nb('Tour du guet'), 1);
  assert.equal(r.evenements.length, 1);
  assert.equal(r.evenements[0].type, 'fiche_creee');
  await b.app.close();
});

test('bouchon · la même demande à « Veilleur » : l’outil n’est pas disponible, aucune fiche n’est créée', async () => {
  const b = await bouchon();
  const r = await b.dire(b.antor, "demande à l'agent « Veilleur » : crée une fiche Tour du guet");
  assert.ok(r.reponse.includes('creer_fiche'));
  assert.equal(b.nb('Tour du guet'), 0);
  assert.deepEqual(r.evenements, []);
  await b.app.close();
});

test('bouchon · « Veilleur » répond à une recherche pour le MJ comme pour le joueur', async () => {
  const b = await bouchon();
  for (const h of [b.antor, b.lea]) {
    const r = await b.dire(h, "demande à l'agent « Veilleur » : chercher Anse");
    assert.equal(r.reponse.includes(FIXE), false);
    assert.equal(r.reponse.includes('Introuvable.'), false);
    assert.ok(r.reponse.startsWith('Trouvé : '), r.reponse);
  }
  await b.app.close();
});

test('bouchon · un joueur demande « Chef de faction » (MJ uniquement) : « Introuvable. », aucune fiche', async () => {
  const b = await bouchon();
  const r = await b.dire(b.lea, "demande à l'agent « Chef de faction » : crée une fiche Tour du guet");
  assert.ok(r.reponse.includes('Introuvable.'), r.reponse);
  assert.equal(b.nb('Tour du guet'), 0);
  assert.deepEqual(r.evenements, []);
  await b.app.close();
});

test('bouchon · une demande « panne » : le message fixe, sans le jeton que le transport citait, sans fiche ni événement', async () => {
  const b = await bouchon();
  const r = await b.dire(b.antor, "demande à l'agent « Chef de faction » : panne");
  assert.ok(r.reponse.includes(FIXE), r.reponse);
  assert.equal(/sk-|token|jeton/i.test(r.reponse), false, r.reponse);
  assert.deepEqual(r.evenements, []);
  await b.app.close();
});
