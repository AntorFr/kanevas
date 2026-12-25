import assert from 'node:assert/strict';
import { test } from 'node:test';

// Ensemble tests of kanevas-agentique-livres (B-141, B-143, B-145 delivered, B-146 read side), written from the
// fiche (## Livre, Critère de sortie), docs/parcours.md (P-38, P-39) and docs/ecrans.md (E-39) only.
// Real app in stub mode, real routes, real database; the assistant's transport alone is replaced by a recorder.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
const { repondre } = await import('../services/assistant/repondre.js');
const { catalogueDe } = await import('../services/assistant/catalogue.js');
import type { DemandeAgent } from '../services/assistant/transport.js';

type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };

// The text of the former INSTRUCTION_SYSTEME, byte for byte (the need: the composed text of an universe without
// the tool is identical to it).
const ANCIEN = [
  "Tu es l'assistant de Kanevas, un outil de préparation de parties de jeu de rôle.",
  'Tu réponds toujours en français, brièvement.',
  "Tu as exactement les droits de la personne qui te parle, ni plus ni moins : tu n'agis que par les outils qui te sont donnés, et tu n'as aucun autre moyen de lire ou d'écrire.",
  'Avant de modifier une section, lis-la pour en connaître la version ; pour ajouter du texte, utilise `ajouter_a_section` sans recopier le texte existant.',
  "Pour mettre à jour une section d'après un compte-rendu, lis la section puis utilise `proposer_mise_a_jour` : tu proposes, tu n'appliques jamais ; c'est le MJ qui applique la proposition.",
  "Quand un outil répond « Introuvable. », dis seulement que tu ne trouves pas ce qui est demandé, sans rien affirmer d'autre : ne suppose ni existence, ni contenu, ni raison.",
  "Quand un outil refuse une action, répète ce refus tel quel et n'essaie pas de le contourner.",
  "Les éléments du système de jeu de l'univers se lisent par les outils `systeme_*` ; en écrire est réservé aux MJ du système.",
  "Ne dis jamais avoir écrit quelque chose si un outil d'écriture n'a pas réussi.",
].join('\n');

const SKILL = "Trajet dans la galaxie";
const URL_LISTE = '/api/instance/agentique/elements';

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({
    method: 'POST',
    url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: `compte=${compte}`,
  });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterApi(avecCarteSpatiale());
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const h: Record<string, H> = {};
  for (const c of ['admin', 'antor', 'lea', 'mira']) h[c] = await connecter(app, c);
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number; // swn/galaxie activated
  const S = one(app, 'SELECT id FROM systemes_jeu WHERE nom = ?', "Système d'essai").id as number;
  // An universe the tool is not activated in: created through the API, no game system.
  const nu = await app.inject({ method: 'POST', url: '/api/univers', headers: h.antor, payload: { nom: 'Sans outil' } });
  assert.equal(nu.statusCode < 300, true);
  const N = nu.json().id as number;
  await app.inject({ method: 'POST', url: `/api/univers/${N}/membres`, headers: h.antor, payload: { username: 'lea', role: 'joueur' } });
  const compte = (nom: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', nom).id as number;
  return { app, h, E, S, N, compte };
}

/** What the transport receives for a request: the system text and the tool names (and the tools themselves). */
async function demande(w: Awaited<ReturnType<typeof monde>>, compte: string, univers: number): Promise<DemandeAgent> {
  let vu: DemandeAgent | undefined;
  await repondre(w.app.db, w.compte(compte), univers, 'Bonjour', [], {
    config: { KANEVAS_STUB: '1' } as any,
    transport: { nom: 'enregistreur', repondre: async (d) => ((vu = d), 'ok') },
  });
  assert.ok(vu);
  return vu;
}

// --- B-146 / B-143 : the administrator's route ---------------------------------------------------------------

test('route : l’administrateur reçoit base (livrée, globale, Partout) et Trajet dans la galaxie (livrée, outil, Là où l’outil Galaxie est activé)', async () => {
  const w = await monde();
  const r = await w.app.inject({ method: 'GET', url: URL_LISTE, headers: w.h.admin });
  assert.equal(r.statusCode, 200);
  const tous = r.json().elements as any[];
  const els = tous.filter((e) => e.origine === 'livre');
  assert.equal(els.length, 2);
  assert.equal(tous.length - els.length, 6, 'les cinq éléments ajoutés d’Essai Kanka (3 skills, 2 agents) + « Rappel du système » (AD-sourcesys-4)');
  const base = els.find((e) => e.id === 'livre:base');
  assert.ok(base);
  assert.equal(base.sorte, 'instruction');
  assert.equal(base.origine, 'livre');
  assert.equal(base.globale, true);
  assert.equal(base.actifDans, 'Partout');
  const skill = els.find((e) => e.nom === SKILL);
  assert.ok(skill);
  assert.equal(skill.sorte, 'skill');
  assert.equal(skill.origine, 'livre');
  assert.equal(skill.globale, false);
  assert.equal(skill.actifDans, "Là où l'outil Galaxie est activé");
  assert.ok(typeof skill.description === 'string' && skill.description.length > 0);
  await w.app.close();
});

test('bouchon : cinq éléments ajoutés dans Essai Kanka (3 skills, 2 agents) — pour tous, MJ uniquement, nulle part (E-39, AD-ajout-6)', async () => {
  const w = await monde();
  const els = (await w.app.inject({ method: 'GET', url: URL_LISTE, headers: w.h.admin })).json().elements as any[];
  const ajoutes = els.filter((e) => e.origine === 'ajoute' && e.nom !== 'Rappel du système');
  assert.deepEqual(ajoutes.map((e) => e.nom).sort(), ['Brouillon', 'Chef de faction', 'Notes du MJ', 'Préparer une séance', 'Veilleur']);
  for (const e of ajoutes) {
    assert.equal(e.sorte, ['Chef de faction', 'Veilleur'].includes(e.nom) ? 'agent' : 'skill', e.nom);
    assert.equal(e.globale, false, e.nom);
  }
  const par = (n: string) => ajoutes.find((e) => e.nom === n);
  const seance = par('Préparer une séance');
  assert.equal(seance.imports.length, 1);
  assert.equal(seance.imports[0].univers.nom, 'Essai Kanka');
  assert.equal(seance.imports[0].visibilite, 'tous');
  assert.equal(seance.actifDans, 'Essai Kanka');
  const notes = par('Notes du MJ');
  assert.equal(notes.imports.length, 1);
  assert.equal(notes.imports[0].univers.nom, 'Essai Kanka');
  assert.equal(notes.imports[0].visibilite, 'mj');
  const brouillon = par('Brouillon');
  assert.deepEqual(brouillon.imports, []);
  assert.equal(brouillon.actifDans, 'Nulle part');
  // Never replayed twice: a second seeding leaves the library as it is.
  const { semerBouchon } = await import('../bouchon/depart.js'); // the subject here: the stub's seed never replays itself
  assert.equal(semerBouchon(w.app.db), false);
  const apres = (await w.app.inject({ method: 'GET', url: URL_LISTE, headers: w.h.admin })).json().elements as any[];
  assert.equal(apres.length, els.length);
  await w.app.close();
});

test('route : un élément livré n’a ni date de création ni de modification (jamais une date inventée)', async () => {
  const w = await monde();
  const els = (await w.app.inject({ method: 'GET', url: URL_LISTE, headers: w.h.admin })).json().elements as any[];
  for (const e of els.filter((x) => x.origine === 'livre')) {
    assert.equal(e.cree, null, e.nom);
    assert.equal(e.modifie, null, e.nom);
  }
  await w.app.close();
});

test('route : un MJ, un joueur, un MJ d’un univers et un anonyme ne voient rien : réponse d’un chemin inconnu, octet pour octet', async () => {
  const w = await monde();
  const ref = await w.app.inject({ method: 'GET', url: '/api/instance/chemin-inconnu', headers: w.h.lea });
  assert.equal(ref.statusCode, 404);
  for (const compte of ['antor', 'mira', 'lea']) {
    for (const url of [URL_LISTE, `${URL_LISTE}/livre:base`, `${URL_LISTE}/livre:trajet-galaxie`]) {
      const r = await w.app.inject({ method: 'GET', url, headers: w.h[compte] });
      assert.equal(r.statusCode, 404, `${compte} ${url}`);
      assert.equal(r.body, ref.body, `${compte} ${url}`);
      assert.match(r.body, /Page introuvable\./);
    }
  }
  const anonyme = await w.app.inject({ method: 'GET', url: URL_LISTE });
  assert.equal(anonyme.statusCode, 401);
  await w.app.close();
});

test('route : le détail de livre:base porte le corps rendu ; un id inconnu est « Introuvable. »', async () => {
  const w = await monde();
  const d = await w.app.inject({ method: 'GET', url: `${URL_LISTE}/livre:base`, headers: w.h.admin });
  assert.equal(d.statusCode, 200);
  const e = d.json();
  assert.equal(e.id, 'livre:base');
  assert.equal(e.cree, null);
  assert.equal(e.modifie, null);
  assert.equal(e.contenu, ANCIEN);
  assert.ok(typeof e.html === 'string' && e.html.includes("Tu réponds toujours en français, brièvement."), 'corps rendu');
  const inconnu = await w.app.inject({ method: 'GET', url: `${URL_LISTE}/livre:nulle-part`, headers: w.h.admin });
  assert.equal(inconnu.statusCode, 404);
  assert.deepEqual(inconnu.json(), { message: 'Introuvable.' });
  const ajoute = await w.app.inject({ method: 'GET', url: `${URL_LISTE}/ajoute:1`, headers: w.h.admin });
  assert.equal(ajoute.statusCode, 404);
  await w.app.close();
});

test('route : aucune écriture n’existe (B-143, hors tranche) : POST, PATCH, DELETE sur la bibliothèque ne créent rien', async () => {
  const w = await monde();
  for (const [method, url] of [['POST', URL_LISTE], ['PATCH', `${URL_LISTE}/livre:base`], ['DELETE', `${URL_LISTE}/livre:base`]] as const) {
    const r = await w.app.inject({ method, url, headers: w.h.admin, payload: { nom: 'X', contenu: 'Y' } });
    assert.ok(r.statusCode >= 400, `${method} ${url} -> ${r.statusCode}`);
  }
  const els = (await w.app.inject({ method: 'GET', url: URL_LISTE, headers: w.h.admin })).json().elements as any[];
  assert.equal(els.length, 8, '2 livrés + 5 ajoutés d’Essai Kanka + « Rappel du système », rien de plus');
  await w.app.close();
});

// --- B-145 : le texte système composé ----------------------------------------------------------------------

test('texte système : sans l’outil, identique octet pour octet à l’ancien INSTRUCTION_SYSTEME, pour le MJ comme pour la joueuse', async () => {
  const w = await monde();
  assert.equal((await demande(w, 'antor', w.N)).systeme, ANCIEN);
  assert.equal((await demande(w, 'lea', w.N)).systeme, ANCIEN);
  await w.app.close();
});

test('texte système : avec l’outil activé, base ouvre le texte, la skill est listée par nom et description, sans son corps', async () => {
  const w = await monde();
  const liste = (await w.app.inject({ method: 'GET', url: URL_LISTE, headers: w.h.admin })).json().elements as any[];
  const description = liste.find((e) => e.nom === SKILL).description as string;
  const corps = JSON.stringify(
    (await (await demande(w, 'mira', w.E)).outils.find((o) => o.nom === 'lire_skill')!.executer({ nom: SKILL }))
  );
  assert.ok(corps.length > 200, 'le corps de la skill est un vrai texte');
  for (const compte of ['mira', 'lea']) {
    const { systeme } = await demande(w, compte, w.E);
    assert.ok(systeme.startsWith(ANCIEN), `${compte}: base ouvre le texte, octet pour octet`);
    assert.ok(systeme.length > ANCIEN.length, compte);
    assert.ok(systeme.includes(SKILL), `${compte}: nom`);
    assert.ok(systeme.includes(description), `${compte}: description`);
    assert.equal(systeme.split(SKILL).length - 1, 1, `${compte}: listée une seule fois`);
    const corpsBrut = JSON.parse(corps).donnees;
    const texte = typeof corpsBrut === 'string' ? corpsBrut : JSON.stringify(corpsBrut);
    assert.equal(systeme.includes(texte.slice(texte.length - 80)), false, `${compte}: la fin du corps n’est pas dans le prompt`);
  }
  await w.app.close();
});

test('texte système : désactiver l’outil retire la skill du texte (le texte revient à l’ancien)', async () => {
  const w = await monde();
  const off = await w.app.inject({ method: 'PUT', url: `/api/systemes/${w.S}/outils/swn/galaxie/activation`, headers: w.h.antor, payload: { active: false } });
  assert.equal(off.statusCode < 300, true);
  // « Rappel du système » (skill ajoutée, sans outil, importée dans le système d'essai) reste listée : seule la skill de l'outil part.
  const { systeme } = await demande(w, 'mira', w.E);
  assert.ok(systeme.startsWith(ANCIEN));
  assert.equal(systeme.includes(SKILL), false);
  assert.ok(systeme.includes('Rappel du système'));
  await w.app.close();
});

// --- AD-agentique-4 : lire_skill --------------------------------------------------------------------------

test('lire_skill : répond le corps pour « Trajet dans la galaxie », « Introuvable. » pour un inconnu', async () => {
  const w = await monde();
  const outil = (await demande(w, 'lea', w.E)).outils.find((o) => o.nom === 'lire_skill');
  assert.ok(outil, 'lire_skill est dans le catalogue de la joueuse (la skill est pour tous)');
  const ok = await outil.executer({ nom: SKILL });
  assert.equal(ok.ok, true);
  const corps = JSON.stringify((ok as any).donnees);
  assert.ok(corps.includes('swn_galaxie_trajet'), 'le corps décrit l’outil de trajet');
  for (const inconnu of ['Skill inexistante', 'trajet', 'livre:base', 'Instruction de base']) {
    const r = await outil.executer({ nom: inconnu });
    assert.deepEqual({ ok: r.ok, erreur: (r as any).erreur }, { ok: false, erreur: 'Introuvable.' }, `« ${inconnu} »`);
  }
  await w.app.close();
});

test('lire_skill : l’outil désactivé après coup répond « Introuvable. » au lieu du corps', async () => {
  const w = await monde();
  const outil = (await demande(w, 'mira', w.E)).outils.find((o) => o.nom === 'lire_skill')!;
  assert.equal((await outil.executer({ nom: SKILL })).ok, true);
  await w.app.inject({ method: 'PUT', url: `/api/systemes/${w.S}/outils/swn/galaxie/activation`, headers: w.h.antor, payload: { active: false } });
  const r = await outil.executer({ nom: SKILL });
  assert.deepEqual({ ok: r.ok, erreur: (r as any).erreur }, { ok: false, erreur: 'Introuvable.' });
  await w.app.close();
});

test('lire_skill : absent du catalogue d’un univers sans skill active, et de la porte MCP même quand la skill est active', async () => {
  const w = await monde();
  assert.equal((await demande(w, 'antor', w.N)).outils.some((o) => o.nom === 'lire_skill'), false);
  assert.equal((await demande(w, 'lea', w.N)).outils.some((o) => o.nom === 'lire_skill'), false);
  const mcp = catalogueDe(w.app.db, w.compte('mira'), w.E, { porte: 'mcp' });
  assert.equal(mcp.outils.some((o) => o.nom === 'lire_skill'), false);
  await w.app.close();
});

// --- Essai : le transport bouchon scripte un lire_skill ----------------------------------------------------

test('bouchon : dans « Éneria d’essai », une demande de trajet fait lire la skill et en rapporte le corps', async () => {
  const w = await monde();
  const r = await repondre(w.app.db, w.compte('mira'), w.E, 'Quel est le trajet le plus court dans la galaxie ?', [], {
    config: { KANEVAS_STUB: '1' } as any,
  });
  assert.ok(r.reponse.includes('swn_galaxie_trajet'), `réponse : ${r.reponse}`);
  await w.app.close();
});
