// The management of the profiles and of the combat sheets from end to end: the accesses of the page, then the page itself in a
// real DOM, over the REAL routes and services on a database in memory (`app.inject`).
//
// The second part needs Playwright and its Chromium (`HARNAIS_RACINES_PLAYWRIGHT`, colon-separated, else the usual places);
// without them it is skipped.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { accesCataloguesHttp, ElementChange, ElementUtilise } from './acces';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
const { monterApi, semerMondeApi } = await import('../../../../../../src/routes/monde-routes-api');
const { SEMIS_CARTE_SPATIALE, swn } = await import('../../../../../../src/outils/swn/monde-carte-spatiale');
const { table } = await import('../../../../../../src/outils/table/index');
const { FICHES_COMBAT_EXEMPLE, PROFILS_EXEMPLE } = await import('../../../../../../src/outils/swn/seance/exemples/seance-exemple');
const { changerCleFiche } = await import('../../../../../../src/services/cles');
const { lireCatalogueGestion } = await import('../../../../../../src/services/catalogues');
const { creerFiche } = await import('../../../../../../src/services/fiches');
const { poserActivation, poserVisibilite } = await import('../../../../../../src/services/outils');
const { lireCombat } = await import('../../../../../../src/services/swn/lecture-combat');
const { poserElements } = await import('../../../../../../src/services/table/elements');
const { poserSeance } = await import('../../../../../../src/services/table/seances');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const LIRE_COMBAT = '/api/univers/:id/outils/swn/seance/vaisseaux_combat/:cle';
/** The module with the read of one combat sheet, whether its routes give it yet or not. */
const module = {
  ...swn,
  routes: async (app: Any, garde: Any) => {
    await swn.routes?.(app, garde);
    if (app.hasRoute({ method: 'GET', url: LIRE_COMBAT })) return;
    app.get(LIRE_COMBAT, { preHandler: garde('swn/seance'), config: { portee: 'outil', outil: 'swn/seance' } }, async (r: Any, reponse: Any) => {
      try { return lireCombat(app.db, r.outil.acteur, Number(r.params.id), r.params.cle); } catch { return reponse.callNotFound(); }
    });
  },
};

/** Antor is the GM of « Éneria d'essai »; the example session's elements are in its catalogue. */
async function monde() {
  const app = await monterApi({ modules: [module, table] });
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  const un = <T>(sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as T;
  const { id: u, systeme_id: sys } = un<{ id: number; systeme_id: number }>('SELECT id, systeme_id FROM univers WHERE nom = ?', "Éneria d'essai");
  const mj = { compteId: un<{ id: number }>("SELECT id FROM comptes WHERE username = 'antor'").id };
  const univers = { niveau: 'univers' as const, id: u };
  for (const cle of ['table/seance', 'swn/vaisseaux', 'swn/personnages', 'swn/seance']) poserActivation(app.db, mj, univers, cle, true);
  const cookies: Record<string, string> = {};
  const entrer = async (compte: string) => {
    const r = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    cookies[compte] = `kanevas_session=${r.cookies.find((c) => c.name === 'kanevas_session')!.value}`;
  };
  for (const compte of ['antor', 'lea']) await entrer(compte);
  const fiche = (type: string, titre: string, cle: string) => {
    const f = creerFiche(app.db, mj.compteId, u, { type, titre, ...(type === 'personnage' ? { charge: { pj: false } } : {}), sections: [{ titre: 'Description', joueursLisent: true }] });
    changerCleFiche(app.db, mj, u, f.id, cle);
    return f.id;
  };
  const fiches = { rhea: fiche('personnage', 'Rhea Maddox', 'rhea-maddox'), relais: fiche('lieu', 'Relais Kestrel', 'relais-kestrel'), mante: fiche('vaisseau', 'La Mante', 'la-mante') };
  const orak = un<{ id: number; cle: string }>('SELECT id, cle FROM fiches WHERE univers_id = ? AND titre = ?', u, "Vent d'Orak");
  /** One request of the page, answered by the application. */
  const repondre = async (compte: string, method: string, url: string, corps?: unknown): Promise<{ statut: number; type: string; brut: string; corps: Any }> => {
    const r = await app.inject({ method: method as 'GET', url, headers: { cookie: cookies[compte]! }, ...(corps === undefined ? {} : { payload: corps as object }) });
    // An address nobody answers gives the page of the site, as in the real one.
    const type = String(r.headers['content-type'] ?? '');
    return { statut: r.statusCode, type, brut: r.body, corps: type.includes('json') && r.body !== '' ? JSON.parse(r.body) : {} };
  };
  const acces = (compte = 'antor', suffixe = '') => accesCataloguesHttp(u, suffixe, async <T>(methode: string, chemin: string, corps?: unknown): Promise<T> => {
    const r = await repondre(compte, methode, chemin, corps);
    if (r.statut >= 400) throw Object.assign(new Error(r.corps.message), { statut: r.statut, details: r.corps });
    return r.corps as T;
  });
  const importer = async (fichier: Record<string, unknown>, ou = `univers/${u}`, outil = 'swn/seance') => {
    const r = await repondre('antor', 'POST', `/api/${ou}/outils/${outil}/catalogue/application`, { catalogue: outil, version: 'essai', ...fichier });
    assert.deepEqual([r.statut, r.corps.refus], [200, []], JSON.stringify(r.corps));
  };
  await importer({ equipement: [
    { cle: 'fusil-du-relais', nom: 'Fusil du relais', donnees: { categorie: 'arme_distance', degats: '1d10' } },
    { cle: 'pistolet-court', nom: 'Pistolet court', donnees: { categorie: 'arme_distance', degats: '1d6' } },
  ] }, `univers/${u}`, 'swn/personnages');
  await importer({
    profils: Object.entries(PROFILS_EXEMPLE).map(([cle, p]) => ({ cle, ...p })),
    vaisseaux_combat: Object.entries(FICHES_COMBAT_EXEMPLE).filter(([cle]) => cle !== 'le-colibri').map(([cle, f]) => ({ cle, ...f })),
  });
  const garde = (nature: string, cle: string): Any => lireCatalogueGestion(app.db, mj, u, 'swn/seance', { nature }).elements.find((e) => e.cle === cle);
  return { app, u, sys, mj, univers, fiches, orak, acces, importer, repondre, garde, donnees: (nature: string, cle: string): Any => garde(nature, cle)?.donnees.donnees };
}
type Monde = Awaited<ReturnType<typeof monde>>;
/** A prepared session with one ground fight against a profile. */
function preparer(m: Monde, cle: string, titre: string, profil: string): void {
  poserSeance(m.app.db, m.mj, m.u, cle, { titre });
  poserElements(m.app.db, m.mj, m.u, { seance: cle }, { elements: [{ cle: `combat-${cle}`, genre: 'swn/rencontre', forme: 1, donnees: { titre: 'Le hangar', lignes: [{ cle: 'a', profil, camp: 'ennemi', vue: 'silhouette' }] } }] });
}

// ───────────────────────────────────────────────────────────── the accesses

test('ce que la page lit puis réécrit tel quel ne change rien ; une version périmée n’écrit rien', async () => {
  const m = await monde();
  const a = m.acces();
  const [rhea] = (await a.lister('profils')).filter((e) => e.cle === 'rhea-maddox');
  assert.deepEqual([rhea!.nom, rhea!.resume, rhea!.origine, rhea!.donnees], ['Rhea Maddox', PROFILS_EXEMPLE['rhea-maddox']!.resume, 'univers', PROFILS_EXEMPLE['rhea-maddox']!.donnees]);
  const tel = { ...rhea!.enveloppe, cle: rhea!.cle, nom: rhea!.nom, resume: rhea!.resume, donnees: rhea!.donnees! };
  assert.deepEqual(await a.ecrire('profils', tel, rhea!.version), { ecrit: true, signalements: [] });
  assert.equal(m.garde('profils', 'rhea-maddox').version, rhea!.version);
  assert.equal((await a.ecrire('profils', { ...tel, nom: 'Rhea' }, rhea!.version)).ecrit, true);
  await assert.rejects(a.ecrire('profils', { ...tel, nom: 'Perdu' }, rhea!.version), ElementChange);
  await assert.rejects(a.ecrire('profils', { ...tel, nom: 'Perdu' }, null), ElementChange, 'a new element never lands on an existing one');
  assert.equal(m.garde('profils', 'rhea-maddox').nom, 'Rhea');
});

test('un refus du serveur revient avec son champ, celui du contenu comme celui du rangement ; une réserve n’empêche pas d’écrire', async () => {
  const m = await monde();
  const a = m.acces();
  const garde = PROFILS_EXEMPLE['gardes-du-relais']!.donnees;
  const arme = await a.ecrire('profils', { cle: 'neuf', nom: 'Neuf', donnees: { ...garde, actions: [{ cle: 'tir', nom: 'Tir', t: 'arme', arme: 'inconnue' }], declencheurs: [] } }, null);
  assert.deepEqual(arme, { ecrit: false, fautes: new Map([['actions.0.arme', 'élément inconnu : equipement/inconnue']]) });
  const lie = await a.ecrire('profils', { cle: 'neuf', nom: 'Neuf', donnees: { ...garde, fiche: 'rhea-maddox' } }, null);
  assert.deepEqual([lie.ecrit, !lie.ecrit && [...lie.fautes.keys()]], [false, ['fiche']]);
  const navire = await a.ecrire('vaisseaux_combat', { cle: 'neuf', nom: 'Neuf', donnees: { ...FICHES_COMBAT_EXEMPLE['le-butor']!.donnees, fiche: 'la-mante' } }, null);
  assert.deepEqual(navire, { ecrit: false, fautes: new Map([['fiche', 'Cette fiche a déjà une fiche de combat : La Mante.']]) });
  const perdu = await a.ecrire('profils', { cle: 'neuf', nom: 'Neuf', donnees: { ...garde, appartient: ['nulle-part'] } }, null);
  assert.deepEqual(perdu, { ecrit: true, signalements: ['fiche inconnue, lien ignoré : nulle-part'] });
});

test('les conceptions viennent avec la clé de leur fiche ; ce que le lecteur n’a pas est vide ou absent', async () => {
  const m = await monde();
  const a = m.acces();
  assert.ok((await a.lireConceptions()).some((c) => c.cle === m.orak.cle && c.fiche === m.orak.id && c.titre === "Vent d'Orak"));
  const equipement = new Map((await a.lireEquipement()).map((e) => [e.cle, [e.degats, e.estArme]]));
  assert.deepEqual([equipement.get('fusil-du-relais'), equipement.get('besace')], [['1d10', true], [null, false]]);
  assert.deepEqual(await a.lireFiche('relais-kestrel'), { id: m.fiches.relais, cle: 'relais-kestrel', titre: 'Relais Kestrel', type: 'lieu' });
  assert.equal(await a.lireFiche('nulle-part'), null);
  // A player, and the GM who looks as one, do not manage.
  poserVisibilite(m.app.db, m.mj, m.univers, 'swn/seance', { joueur: true });
  for (const autre of [m.acces('lea'), m.acces('antor', '?mode=joueur')]) {
    await assert.rejects(autre.lister('profils'), (e: Any) => e.statut === 404);
    assert.equal(await autre.lireCombat('la-mante'), null, 'the ship of an NPC crew');
  }
});

test('effacer dit d’abord ce qui s’en sert, et n’écrit qu’une fois confirmé ; un joueur ne lit ni n’efface', async () => {
  const m = await monde();
  const a = m.acces();
  preparer(m, 'soir', 'Le quai 9', 'gardes-du-relais');
  assert.deepEqual(await a.lireUsages('profils', 'gardes-du-relais'), { seances: [{ cle: 'soir', titre: 'Le quai 9', statut: 'preparee', ou: ['combat au sol « Le hangar »'] }], profils: [] });
  await assert.rejects(a.effacer('supprimer', 'profils', 'gardes-du-relais', 1, false), ElementUtilise);
  await assert.rejects(a.effacer('supprimer', 'profils', 'gardes-du-relais', 7, true), ElementChange);
  await assert.rejects(a.effacer('original', 'profils', 'gardes-du-relais', 1, true), /pas d’original/);
  await assert.rejects(m.acces('lea').effacer('supprimer', 'profils', 'gardes-du-relais', 1, true), (e: Any) => e.statut === 404);
  await assert.rejects(m.acces('lea').lireUsages('profils', 'gardes-du-relais'), (e: Any) => e.statut === 404);
  assert.ok(m.garde('profils', 'gardes-du-relais'));
  await a.effacer('supprimer', 'profils', 'gardes-du-relais', 1, true);
  assert.equal(m.garde('profils', 'gardes-du-relais'), undefined);
});

// ───────────────────────────────────────────────────────────── the page, in a real DOM

function chargerPlaywright(): Any | null {
  const forcees = process.env.HARNAIS_RACINES_PLAYWRIGHT;
  const racines = forcees !== undefined ? forcees.split(':').filter(Boolean) : [process.cwd(), '/usr/lib/node_modules', '/usr/local/lib/node_modules'];
  for (const r of racines) {
    try {
      const pw = createRequire(r.replace(/\/?$/, '/'))('playwright');
      const chemin = pw.chromium.executablePath();
      if (chemin && existsSync(chemin)) return pw;
    } catch {
      /* next */
    }
  }
  return null;
}
const pw = chargerPlaywright();

const ENTREE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, useParams } from 'react-router-dom';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import '/src/ui/index.ts';
import Catalogues from '/src/outils/swn/seance/catalogues/index.tsx';
function Ecran() { return h(Catalogues, { universId: Number(useParams().id), description: {}, suffixeMode: '' }); }
const routeur = createBrowserRouter([{ path: '/univers/:id/outils/swn/seance', element: h(Ecran) }, { path: '*', element: h('p', null, 'Ailleurs') }]);
createRoot(document.getElementById('racine')).render(h(FournisseurToasts, null, h(RouterProvider, { router: routeur })));
`;

describe('La gestion des profils et des vaisseaux sur les vraies routes (DOM réel)', { skip: pw ? false : 'Playwright or its Chromium is missing', timeout: 600000 }, () => {
  let vite: ViteDevServer;
  let cache = '';
  let base = '';
  let navigateur: Any;
  const erreurs: string[] = [];

  before(async () => {
    if (!pw) return;
    // Its own cache of dependencies: two servers that optimise into the same folder at the same time break each other's page.
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-catalogues-'));
    vite = await createServer({
      configFile: false, cacheDir: cache, root: `${import.meta.dirname}/../../../../..`, server: { port: 0, host: '127.0.0.1' }, logLevel: 'silent',
      plugins: [react(), {
        name: 'essai-catalogues',
        resolveId: (id) => (id === '/essai-catalogues.tsx' ? '\0essai-catalogues.tsx' : null),
        load: (id) => (id === '\0essai-catalogues.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            if (!(req.url ?? '').startsWith('/univers/')) return next();
            res.setHeader('content-type', 'text/html');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html lang="fr"><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-catalogues.tsx"></script></body></html>'));
          });
        },
      }],
    });
    await vite.listen();
    base = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`;
    navigateur = await pw.chromium.launch({ args: ['--no-sandbox'] });
  });
  after(async () => {
    await navigateur?.close();
    await vite?.close();
    if (cache) rmSync(cache, { recursive: true, force: true });
  });

  async function ouvrir(m: Monde, suite = '', compte = 'antor'): Promise<Any> {
    const p = await (await navigateur.newContext({ viewport: { width: 1366, height: 1024 } })).newPage();
    p.on('pageerror', (e: Error) => erreurs.push(e.message));
    await p.route('**/api/**', async (r: Any) => {
      const q = r.request();
      const url = new URL(q.url());
      const rendu = await m.repondre(compte, q.method(), url.pathname + url.search, q.postData() === null ? undefined : q.postDataJSON());
      return r.fulfill({ status: rendu.statut, contentType: rendu.type, body: rendu.brut });
    });
    await p.goto(`${base}/univers/${m.u}/outils/swn/seance${suite}`);
    return p;
  }
  const bouton = (p: Any, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
  const section = (p: Any, name: string) => p.getByRole('region', { name, exact: true });
  const dit = (p: Any, texte: string) => p.getByText(texte, { exact: true }).first().waitFor();
  const adresse = (p: Any) => new URL(p.url()).searchParams;

  test('un profil de la liste vide à la table : créer, corriger, lier, retoucher, masquer', async () => {
    const m = await monde();
    const p = await ouvrir(m);
    await bouton(p, 'Nouveau profil').click();
    await p.getByRole('heading', { level: 1, name: 'Nouveau profil de PNJ' }).waitFor();
    await p.getByLabel('Nom', { exact: true }).fill('Éclaireuse du relais');
    assert.equal(await p.getByLabel('Clé (ne changera plus)').inputValue(), 'eclaireuse-du-relais');

    // An unfinished profile is not sent; what is missing is said, and where.
    const chiffres = section(p, 'Chiffres');
    await chiffres.getByLabel('Dés de vie').fill('2');
    await chiffres.getByLabel('CA', { exact: true }).fill('14');
    await chiffres.getByLabel('Attaque', { exact: true }).fill('2');
    await section(p, 'Actions').getByRole('button', { name: 'Ajouter une action' }).click();
    await section(p, 'Actions').getByLabel('Nom', { exact: true }).fill('Tir de loin');
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Rien n’est enregistré', { exact: false }).waitFor();
    assert.deepEqual(await p.locator('.cat-a-corriger li').allInnerTexts(), ['Actions, « Tir de loin », Arme : à remplir', 'Sauvegarde : à remplir, puisqu’il n’hérite d’aucun profil']);
    assert.equal(m.garde('profils', 'eclaireuse-du-relais'), undefined);
    await section(p, 'Actions').getByLabel('Arme', { exact: true }).selectOption({ label: 'Fusil du relais (1d10)' });
    assert.equal(await p.locator('.cat-a-corriger li').count(), 1);
    await chiffres.getByLabel('Sauvegarde', { exact: true }).fill('14');
    await chiffres.getByLabel('Ne teste jamais').check();
    await section(p, 'Tel qu’il se joue').getByText('2 DV · 9 PV · CA 14 · attaque +2').waitFor();

    await bouton(p, 'Rattacher à une fiche').click();
    await p.getByLabel('Chercher une fiche').fill('relais kes');
    await p.getByRole('option', { name: /Relais Kestrel/ }).click();
    await p.getByRole('link', { name: 'Relais Kestrel' }).waitFor();
    await bouton(p, 'Enregistrer').click();
    await dit(p, '« Éclaireuse du relais » enregistré');
    await p.getByRole('heading', { level: 1, name: 'Éclaireuse du relais' }).waitFor();
    assert.equal(adresse(p).get('element'), 'eclaireuse-du-relais');
    assert.deepEqual(m.donnees('profils', 'eclaireuse-du-relais'), {
      v: 1, espece: 'humain', appartient: ['relais-kestrel'], dv: 2, ca: 14, attaque: 2, moral: null, sauvegarde: 14,
      actions: [{ cle: 'tir-de-loin', nom: 'Tir de loin', t: 'arme', arme: 'fusil-du-relais' }] });

    // Renamed after its first saving, an action keeps its key; a draft is not lost without a word.
    await section(p, 'Actions').getByRole('button', { name: 'Modifier « Tir de loin »' }).click();
    await section(p, 'Actions').getByLabel('Nom', { exact: true }).fill('Tir posé');
    await bouton(p, 'Profils de PNJ').click();
    await p.getByRole('alertdialog').getByRole('button', { name: 'Rester' }).click();
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Modifications non enregistrées').waitFor({ state: 'detached' });
    assert.deepEqual(m.donnees('profils', 'eclaireuse-du-relais').actions.map((x: Any) => [x.cle, x.nom]), [['tir-de-loin', 'Tir posé']]);

    await bouton(p, 'Profils de PNJ').click();
    await p.getByLabel('Chercher').fill('ECLAIREUSE');
    await p.getByText('1 profil', { exact: true }).waitFor();
    await bouton(p, 'Gestes sur « Éclaireuse du relais »').click();
    await p.getByRole('menuitem', { name: 'Masquer aux joueurs' }).click();
    await dit(p, 'Masqué aux joueurs');
    assert.equal(m.garde('profils', 'eclaireuse-du-relais').masque, true);
    assert.deepEqual(erreurs, []);
  });

  test('un profil du système : en hériter, le remplacer pour l’univers, en retirer un autre et le rétablir', async () => {
    const m = await monde();
    await m.importer({ profils: ['Rôdeur', 'Traqueur'].map((nom) => ({ cle: nom === 'Rôdeur' ? 'rodeur' : 'traqueur', nom, donnees: {
      v: 1, espece: 'creature', dv: 2, ca: 13, attaque: 3, sauvegarde: 14, actions: [{ cle: 'griffes', nom: 'Griffes', t: 'naturelle', degats: '1d6' }, { cle: 'bond', nom: 'Bond', t: 'naturelle', degats: '1d4' }] } })) }, `systemes/${m.sys}`);
    const p = await ouvrir(m);
    await bouton(p, 'Gestes sur « Rôdeur »').click();
    await p.getByRole('menuitem', { name: 'Créer un profil qui en hérite' }).click();
    await p.getByLabel('Nom', { exact: true }).fill('Rôdeur des glaces');
    assert.equal(await section(p, 'Chiffres').getByLabel('CA', { exact: true }).getAttribute('placeholder'), '13 (hérité)');
    await bouton(p, 'Ne pas garder « Bond »').click();
    await bouton(p, 'Modifier « Griffes »').click();
    await section(p, 'Actions').getByLabel('Dégâts', { exact: true }).fill('2d6');
    await bouton(p, 'Enregistrer').click();
    await dit(p, '« Rôdeur des glaces » enregistré');
    assert.deepEqual(m.donnees('profils', 'rodeur-des-glaces'), { v: 1, espece: 'creature', base: 'rodeur', sans: ['bond'], actions: [{ cle: 'griffes', nom: 'Griffes', t: 'naturelle', degats: '2d6' }] });

    await bouton(p, 'Profils de PNJ').click();
    await bouton(p, /^Traqueur/).click();
    await p.getByText('L’enregistrer ici crée la version de cet univers', { exact: false }).waitFor();
    await section(p, 'Chiffres').getByLabel('CA', { exact: true }).fill('15');
    await bouton(p, 'Enregistrer').click();
    await dit(p, 'Remplacé pour l’univers');
    assert.deepEqual([m.garde('profils', 'traqueur').origine, m.donnees('profils', 'traqueur').ca], ['remplace', 15]);

    await bouton(p, 'Profils de PNJ').click();
    await bouton(p, 'Gestes sur « Rôdeur »').click();
    await p.getByRole('menuitem', { name: 'Retirer de cet univers' }).click();
    await dit(p, 'Retiré de l’univers');
    // Its heir no longer holds: the list says so.
    await p.getByRole('listitem').filter({ hasText: 'Rôdeur des glaces' }).getByText('À corriger').waitFor();
    await bouton(p, 'Gestes sur « Rôdeur »').click();
    await p.getByRole('menuitem', { name: 'Rétablir dans cet univers' }).click();
    await p.getByText('À corriger').waitFor({ state: 'detached' });
    assert.equal(m.garde('profils', 'rodeur').origine, 'systeme');
    assert.deepEqual(erreurs, []);
  });

  /** Holds the reads that follow the application of the catalogue; what it returns lets them go and waits for the page. */
  async function retenirRelecture(p: Any): Promise<() => Promise<void>> {
    let lacher = () => {};
    const porte = new Promise<void>((r) => { lacher = r; });
    let retient = false;
    const retenues: string[] = [];
    await p.route('**/api/**', async (r: Any) => {
      const chemin = new URL(r.request().url()).pathname;
      if (chemin.endsWith('/catalogue/application')) retient = true;
      else if (retient) { retenues.push(chemin); await porte; }
      return r.fallback();
    });
    return async () => {
      assert.notEqual(retenues.length, 0, 'the page reads the catalogues again');
      const finies = retenues.map((chemin) => p.waitForResponse((x: Any) => new URL(x.url()).pathname === chemin));
      lacher();
      await Promise.all(finies);
      // What the page does once its reads are in is done by the next frames.
      await p.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 0)));
    };
  }

  /** A copy of « Gardes du relais » saved, the reads that follow held until `relacher`. */
  async function enregistrerLecturesRetenues(m: Monde): Promise<{ p: Any; relacher: () => Promise<void> }> {
    const p = await ouvrir(m);
    const relacher = await retenirRelecture(p);
    await bouton(p, 'Gestes sur « Gardes du relais »').click();
    await p.getByRole('menuitem', { name: 'Dupliquer' }).click();
    await section(p, 'Identité').getByLabel('Nom').fill('Gardes du quai');
    await bouton(p, 'Enregistrer').click();
    await dit(p, '« Gardes du quai » enregistré');
    return { p, relacher };
  }

  test('revenu à la liste pendant la relecture qui suit un enregistrement, le MJ y reste et le nouveau profil y est', async () => {
    const m = await monde();
    const { p, relacher } = await enregistrerLecturesRetenues(m);
    await bouton(p, 'Profils de PNJ').click();
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    await relacher();
    await bouton(p, /^Gardes du quai/).waitFor();
    assert.equal(await p.getByRole('heading', { level: 1 }).innerText(), 'Règles de séance');
    assert.equal(adresse(p).get('element'), null);
    assert.deepEqual(erreurs, []);
  });

  test('reparti sur une création de même adresse pendant la relecture, le MJ y reste', async () => {
    const m = await monde();
    const { p, relacher } = await enregistrerLecturesRetenues(m);
    const depart = adresse(p).toString();
    await bouton(p, 'Profils de PNJ').click();
    await bouton(p, 'Gestes sur « Gardes du relais »').click();
    await p.getByRole('menuitem', { name: 'Dupliquer' }).click();
    await p.getByRole('heading', { level: 1, name: 'Nouveau profil de PNJ' }).waitFor();
    assert.equal(adresse(p).toString(), depart);
    await relacher();
    assert.equal(await p.getByRole('heading', { level: 1 }).innerText(), 'Nouveau profil de PNJ');
    assert.equal(adresse(p).toString(), depart);
    assert.deepEqual(erreurs, []);
  });

  test('resté sur la création pendant la relecture, le MJ voit s’ouvrir le nouveau profil', async () => {
    const m = await monde();
    const { p, relacher } = await enregistrerLecturesRetenues(m);
    await relacher();
    await p.getByRole('heading', { level: 1, name: 'Gardes du quai' }).waitFor();
    assert.equal(adresse(p).get('element'), 'gardes-du-quai');
    assert.deepEqual(erreurs, []);
  });

  /** The same, from a creation whose address `suite` is opened directly: that history entry has no key. */
  async function retenirPuisEnregistrer(m: Monde, suite: string, nom: string): Promise<{ p: Any; relacher: () => Promise<void> }> {
    const p = await ouvrir(m, suite);
    const relacher = await retenirRelecture(p);
    await section(p, 'Identité').getByLabel('Nom').fill(nom);
    await bouton(p, 'Enregistrer').click();
    await dit(p, `« ${nom} » enregistré`);
    return { p, relacher };
  }
  const COPIE_DIRECTE = '?onglet=profils&nouveau=1&copie=gardes-du-relais';
  /** Another screen reached as the links of the assistant and of a rendered text do: an entry without state, then `popstate`. */
  async function partirParUnLien(p: Any): Promise<void> {
    await p.evaluate(() => { window.history.pushState(null, '', '/ailleurs'); window.dispatchEvent(new PopStateEvent('popstate')); });
    await p.getByText('Ailleurs', { exact: true }).waitFor();
  }

  test('adresse de création ouverte directement, resté sur place : le nouveau profil s’ouvre', async () => {
    const m = await monde();
    const { p, relacher } = await retenirPuisEnregistrer(m, COPIE_DIRECTE, 'Gardes du môle');
    await relacher();
    await p.getByRole('heading', { level: 1, name: 'Gardes du môle' }).waitFor();
    assert.equal(adresse(p).get('element'), 'gardes-du-mole');
    assert.deepEqual(erreurs, []);
  });

  test('adresse de création ouverte directement, revenu à la liste : le MJ y reste', async () => {
    const m = await monde();
    const { p, relacher } = await retenirPuisEnregistrer(m, COPIE_DIRECTE, 'Gardes du môle');
    await bouton(p, 'Profils de PNJ').click();
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    await relacher();
    await bouton(p, /^Gardes du môle/).waitFor();
    assert.equal(adresse(p).get('element'), null);
    assert.deepEqual(erreurs, []);
  });

  test('parti vers un autre écran par un lien pendant la relecture, le MJ y reste', async () => {
    const m = await monde();
    const { p, relacher } = await enregistrerLecturesRetenues(m);
    await partirParUnLien(p);
    await relacher();
    const ou = new URL(p.url());
    assert.equal(ou.pathname + ou.search, '/ailleurs');
    assert.deepEqual(erreurs, []);
  });

  test('revenu à la liste par « Précédent » pendant la relecture, le MJ y reste', async () => {
    const m = await monde();
    const { p, relacher } = await enregistrerLecturesRetenues(m);
    await p.goBack();
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    await relacher();
    await bouton(p, /^Gardes du quai/).waitFor();
    assert.equal(adresse(p).get('element'), null);
    assert.deepEqual(erreurs, []);
  });

  test('une nouvelle fiche de combat : revenu à la liste pendant la relecture, le MJ y reste et la fiche y est', async () => {
    const m = await monde();
    const { p, relacher } = await retenirPuisEnregistrer(m, '?onglet=vaisseaux&nouveau=1&copie=le-butor', 'La Gabare');
    await bouton(p, 'Vaisseaux de combat').click();
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    await relacher();
    await bouton(p, /^La Gabare/).waitFor();
    assert.equal(adresse(p).get('element'), null);
    assert.equal(adresse(p).get('onglet'), 'vaisseaux');
    assert.deepEqual(erreurs, []);
  });

  test('parti puis revenu par « Précédent » sur la création enregistrée, le nouveau profil s’ouvre', async () => {
    const m = await monde();
    const { p, relacher } = await enregistrerLecturesRetenues(m);
    await bouton(p, 'Profils de PNJ').click();
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    await p.goBack();
    await p.getByRole('heading', { level: 1, name: 'Nouveau profil de PNJ' }).waitFor();
    await relacher();
    await p.getByRole('heading', { level: 1, name: 'Gardes du quai' }).waitFor();
    assert.equal(adresse(p).get('element'), 'gardes-du-quai');
    assert.deepEqual(erreurs, []);
  });

  test('le retour cliqué entre le changement d’adresse vers le nouveau profil et son affichage mène à la liste', async () => {
    const m = await monde();
    const p = await ouvrir(m);
    await bouton(p, 'Gestes sur « Gardes du relais »').click();
    await p.getByRole('menuitem', { name: 'Dupliquer' }).click();
    await section(p, 'Identité').getByLabel('Nom').fill('Gardes du quai');
    // The click lands once the address names the new element, before the router shows it. A string: the code runs in the page.
    await p.evaluate(`(() => {
      const remplacer = window.history.replaceState.bind(window.history);
      window.history.replaceState = (etat, titre, adresse) => {
        remplacer(etat, titre, adresse);
        if (!String(adresse).includes('element=')) return;
        window.history.replaceState = remplacer;
        (async () => {
          for (let i = 0; i < 20; i++) await null;
          window.titreAuClic = document.querySelector('h1').textContent;
          document.querySelector('.cat-retour').click();
        })();
      };
    })()`);
    await bouton(p, 'Enregistrer').click();
    await p.waitForFunction('window.titreAuClic !== undefined');
    assert.equal(await p.evaluate('window.titreAuClic'), 'Nouveau profil de PNJ', 'the click came before the new profile was shown');
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    await bouton(p, /^Gardes du quai/).waitFor();
    assert.equal(adresse(p).get('element'), null);
    assert.equal(await p.getByRole('alertdialog').count(), 0);
    assert.deepEqual(erreurs, []);
  });

  test('un profil enregistré puis retouché : quitter pose encore la question, « Rester » garde la retouche', async () => {
    const m = await monde();
    const p = await ouvrir(m);
    await bouton(p, 'Gestes sur « Gardes du relais »').click();
    await p.getByRole('menuitem', { name: 'Dupliquer' }).click();
    await section(p, 'Identité').getByLabel('Nom').fill('Gardes du quai');
    await bouton(p, 'Enregistrer').click();
    await p.getByRole('heading', { level: 1, name: 'Gardes du quai' }).waitFor();
    // Saved once more in place: this editor stays, with what it has just written.
    await section(p, 'Identité').getByLabel('Résumé').fill('Ceux du quai');
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Modifications non enregistrées').waitFor({ state: 'detached' });
    await section(p, 'Identité').getByLabel('Résumé').fill('Retouche non enregistrée');
    await bouton(p, 'Profils de PNJ').click();
    await p.getByRole('alertdialog').getByRole('button', { name: 'Rester' }).click();
    assert.equal(await section(p, 'Identité').getByLabel('Résumé').inputValue(), 'Retouche non enregistrée');
    assert.equal(adresse(p).get('element'), 'gardes-du-quai');
    assert.deepEqual(erreurs, []);
  });

  test('une nouvelle fiche de combat, le retour cliqué avant son affichage : la liste, sans question', async () => {
    const m = await monde();
    const p = await ouvrir(m, '?onglet=vaisseaux&nouveau=1&copie=le-butor');
    await section(p, 'Identité').getByLabel('Nom').fill('La Gabare');
    await p.evaluate(`(() => {
      const remplacer = window.history.replaceState.bind(window.history);
      window.history.replaceState = (etat, titre, adresse) => {
        remplacer(etat, titre, adresse);
        if (!String(adresse).includes('element=')) return;
        window.history.replaceState = remplacer;
        (async () => {
          for (let i = 0; i < 20; i++) await null;
          window.titreAuClic = document.querySelector('h1').textContent;
          document.querySelector('.cat-retour').click();
        })();
      };
    })()`);
    await bouton(p, 'Enregistrer').click();
    await p.waitForFunction('window.titreAuClic !== undefined');
    assert.equal(await p.evaluate('window.titreAuClic'), 'Nouvelle fiche de combat', 'the click came before the new sheet was shown');
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    await bouton(p, /^La Gabare/).waitFor();
    assert.equal(adresse(p).get('element'), null);
    assert.equal(await p.getByRole('alertdialog').count(), 0);
    assert.deepEqual(erreurs, []);
  });

  test('la relecture échoue après l’écriture : la page montre encore la création, la quitter ne demande rien', async () => {
    const m = await monde();
    const p = await ouvrir(m, '?onglet=profils&nouveau=1&copie=gardes-du-relais');
    await section(p, 'Identité').getByLabel('Nom').fill('Gardes du quai');
    let ecrit = false;
    await p.route('**/api/**', async (r: Any) => {
      if (r.request().method() !== 'GET') { if (r.request().url().includes('/catalogue/application')) ecrit = true; return r.fallback(); }
      return ecrit ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Panne d’essai"}' }) : r.fallback();
    });
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Panne d’essai').waitFor();
    assert.ok(m.garde('profils', 'gardes-du-quai'), 'the profile was written');
    assert.equal(await p.getByRole('heading', { level: 1 }).innerText(), 'Nouveau profil de PNJ');
    await bouton(p, 'Profils de PNJ').click();
    await p.getByRole('heading', { level: 1, name: 'Règles de séance' }).waitFor();
    assert.equal(await p.getByRole('alertdialog').count(), 0);
    assert.deepEqual(erreurs, []);
  });

  test('après un enregistrement réussi, une retouche dont l’écriture est refusée reste retenue', async () => {
    const m = await monde();
    const p = await ouvrir(m, '?onglet=profils&nouveau=1&copie=gardes-du-relais');
    await section(p, 'Identité').getByLabel('Nom').fill('Gardes du quai');
    await bouton(p, 'Enregistrer').click();
    await p.getByRole('heading', { level: 1, name: 'Gardes du quai' }).waitFor();
    await p.route('**/api/**', async (r: Any) => (r.request().method() === 'GET' ? r.fallback()
      : r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Panne d’essai"}' })));
    await section(p, 'Identité').getByLabel('Résumé').fill('Jamais écrite');
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Panne d’essai').waitFor();
    await bouton(p, 'Profils de PNJ').click();
    await p.getByRole('alertdialog').getByRole('button', { name: 'Rester' }).click();
    assert.equal(await section(p, 'Identité').getByLabel('Résumé').inputValue(), 'Jamais écrite');
    assert.deepEqual(erreurs, []);
  });

  test('un vaisseau de PNJ : coque d’une conception, équipage d’un bloc, puis chiffres repris à la main sous la même clé', async () => {
    const m = await monde();
    const p = await ouvrir(m, '?onglet=vaisseaux&nouveau=1');
    await p.getByLabel('Nom', { exact: true }).fill('Le Vent');
    const coque = section(p, 'Coque');
    await coque.getByRole('radio', { name: 'D’une conception' }).click();
    await coque.getByLabel('Conception').selectOption(m.orak.cle);
    assert.equal(await coque.locator('input, textarea').count(), 0, 'no figure can be typed');
    await coque.getByText('Ses chiffres seront lus une fois la fiche enregistrée.').waitFor();
    const equipage = section(p, 'Équipage');
    await equipage.getByLabel('Points de commandement').fill('5');
    await equipage.getByLabel('Compétence').fill('2');
    await equipage.getByLabel('Qualité').fill('vétéran');
    await bouton(p, 'Enregistrer').click();
    await coque.getByText('Moteur').waitFor();
    // Its weapons are known once the design is read: the bonus of each, by default the skill + 2.
    const laser = equipage.getByLabel('Laser');
    assert.equal(await laser.getAttribute('placeholder'), '+4 (habituel)');
    await laser.fill('6');
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Modifications non enregistrées').waitFor({ state: 'detached' });
    assert.deepEqual(m.donnees('vaisseaux_combat', 'le-vent'), { v: 1, coque: { source: 'conception', conception: m.orak.cle }, equipage: { genre: 'pnj', pc: 5, competence: 2, niveau: 'vétéran', bonus: { laser: 6 } } });
    const lu = lireCombat(m.app.db, m.mj, m.u, 'le-vent').combat!;

    await coque.getByRole('radio', { name: 'Saisis ici' }).click();
    assert.equal(await coque.getByLabel('PV', { exact: true }).inputValue(), String(lu.pv));
    await coque.getByLabel('PV', { exact: true }).fill('40');
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Modifications non enregistrées').waitFor({ state: 'detached' });
    const saisi = m.donnees('vaisseaux_combat', 'le-vent');
    assert.deepEqual([saisi.coque.source, saisi.coque.pv, saisi.coque.armes.map((x: Any) => x.cle), saisi.equipage.bonus], ['saisie', 40, lu.armes.map((x) => x.cle), { laser: 6 }]);
    assert.equal(m.garde('vaisseaux_combat', 'le-vent').version, 3);

    // The crew of the players: no figure is left on the sheet.
    await equipage.getByRole('radio', { name: 'Les joueurs' }).click();
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Modifications non enregistrées').waitFor({ state: 'detached' });
    assert.deepEqual(m.donnees('vaisseaux_combat', 'le-vent').equipage, { genre: 'joueurs' });
    assert.deepEqual(erreurs, []);
  });

  test('ce qu’une séance a changé d’un vaisseau issu d’une conception se lit sur sa fiche, et se rend à la conception', async () => {
    const m = await monde();
    const nue = { v: 1, coque: { source: 'conception', conception: m.orak.cle }, equipage: { genre: 'joueurs' } };
    await m.importer({ vaisseaux_combat: [{ cle: 'le-vent', nom: 'Le Vent', donnees: nue }] });
    const { ca, armes } = lireCombat(m.app.db, m.mj, m.u, 'le-vent').combat!;
    const ajustements = { ca: ca + 2, armes: { [armes[0]!.id]: null }, armes_en_plus: [{ cle: 'harpon', nom: 'Harpon', degats: '1d8', perforant: 3 }] };
    await m.importer({ vaisseaux_combat: [{ cle: 'le-vent', nom: 'Le Vent', donnees: { ...nue, coque: { ...nue.coque, ajustements } } }] });
    const p = await ouvrir(m, '?onglet=vaisseaux&element=le-vent');
    const cadre = p.getByRole('group', { name: 'Changé après une séance' });
    await cadre.getByText(`CA : ${ca + 2} (conception : ${ca})`, { exact: true }).waitFor();
    assert.deepEqual(await cadre.getByRole('listitem').allInnerTexts(), [`CA : ${ca + 2} (conception : ${ca})`, `Arme retirée : ${armes[0]!.nom}`, 'Arme en plus : Harpon, 1d8, perforant 3']);
    if (process.env.CATALOGUES_CAPTURES) await p.screenshot({ path: join(process.env.CATALOGUES_CAPTURES, 'fiche-de-combat-ajustee.png'), animations: 'disabled' });
    await bouton(p, 'Revenir aux chiffres de la conception').click();
    await cadre.waitFor({ state: 'detached' });
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Modifications non enregistrées').waitFor({ state: 'detached' });
    assert.deepEqual(m.donnees('vaisseaux_combat', 'le-vent'), nue);
    assert.equal(lireCombat(m.app.db, m.mj, m.u, 'le-vent').combat!.ca, ca);
    assert.deepEqual(erreurs, []);
  });

  test('un élément changé ailleurs entre-temps n’est pas écrasé', async () => {
    const m = await monde();
    const p = await ouvrir(m, '?onglet=vaisseaux&element=le-butor');
    await section(p, 'Identité').getByLabel('Nom').fill('Le Butor gris');
    await m.importer({ vaisseaux_combat: [{ cle: 'le-butor', ...FICHES_COMBAT_EXEMPLE['le-butor']!, nom: 'Le Butor noir' }] });
    await bouton(p, 'Enregistrer').click();
    await p.getByText('Cet élément a changé depuis que vous l’avez ouvert', { exact: false }).waitFor();
    assert.equal(m.garde('vaisseaux_combat', 'le-butor').nom, 'Le Butor noir');
  });

  test('supprimer un profil : la boîte nomme la séance préparée, annuler ne touche à rien, confirmer ramène à la liste', async () => {
    const m = await monde();
    preparer(m, 'soir', 'Le quai 9', 'gardes-du-relais');
    const p = await ouvrir(m);
    const boite = p.getByRole('alertdialog');
    await bouton(p, 'Gestes sur « Gardes du relais »').click();
    await p.getByRole('menuitem', { name: 'Supprimer…' }).click();
    await boite.getByText('1 séance s’en sert :').waitFor();
    assert.match(await boite.innerText(), /Séance « Le quai 9 », préparée\s+combat au sol « Le hangar »/);
    await boite.getByRole('button', { name: 'Annuler' }).click();
    await boite.waitFor({ state: 'detached' });
    assert.ok(m.garde('profils', 'gardes-du-relais'));

    await bouton(p, 'Gestes sur « Gardes du relais »').click();
    await p.getByRole('menuitem', { name: 'Supprimer…' }).click();
    await boite.getByRole('button', { name: 'Supprimer le profil' }).click();
    await dit(p, '« Gardes du relais » supprimé');
    await bouton(p, 'Gestes sur « Gardes du relais »').waitFor({ state: 'detached' });
    assert.equal(m.garde('profils', 'gardes-du-relais'), undefined);

    // From its editor, with something typed: the box is the only question.
    await bouton(p, /^Rhea Maddox/).click();
    await section(p, 'Chiffres').getByLabel('CA', { exact: true }).fill('11');
    await bouton(p, 'Autres gestes').click();
    await p.getByRole('menuitem', { name: 'Supprimer…' }).click();
    await boite.getByText('Aucune séance à jouer ne s’en sert.').waitFor();
    // A session takes it in while the box is open: nothing goes, and the box says it.
    preparer(m, 'autre', 'La relève', 'rhea-maddox');
    await boite.getByRole('button', { name: 'Supprimer le profil' }).click();
    await boite.getByText('Séance « La relève », préparée', { exact: false }).waitFor();
    assert.ok(m.garde('profils', 'rhea-maddox'));
    await boite.getByRole('button', { name: 'Supprimer le profil' }).click();
    await dit(p, '« Rhea Maddox » supprimé');
    await p.getByRole('tab', { name: /Profils/ }).waitFor();
    assert.equal(await p.getByRole('alertdialog').count(), 0);
    assert.equal(adresse(p).get('element'), null);
    assert.equal(m.garde('profils', 'rhea-maddox'), undefined);
    assert.deepEqual(erreurs, []);
  });

  test('revenir à l’original d’un vaisseau remplacé : la page ouverte reprend les chiffres du système', async () => {
    const m = await monde();
    const butor = FICHES_COMBAT_EXEMPLE['le-butor']!;
    await m.importer({ vaisseaux_combat: [{ cle: 'le-butor', ...butor, nom: 'Le Butor d’origine', donnees: { ...butor.donnees, coque: { ...butor.donnees.coque, pv: 77 } } }] }, `systemes/${m.sys}`);
    const p = await ouvrir(m, '?onglet=vaisseaux&element=le-butor');
    const pv = section(p, 'Coque').getByLabel('PV', { exact: true });
    await pv.fill('41');
    await bouton(p, 'Autres gestes').click();
    assert.equal(await p.getByRole('menuitem', { name: 'Supprimer…' }).count(), 0);
    await p.getByRole('menuitem', { name: 'Revenir à l’original…' }).click();
    const boite = p.getByRole('alertdialog');
    await boite.getByText('Aucune séance à jouer ne s’en sert.').waitFor();
    await boite.getByRole('button', { name: 'Revenir à l’original' }).click();
    await p.getByRole('heading', { level: 1, name: 'Le Butor d’origine' }).waitFor();
    assert.equal(await pv.inputValue(), '77');
    assert.deepEqual([m.garde('vaisseaux_combat', 'le-butor').origine, m.donnees('vaisseaux_combat', 'le-butor').coque.pv], ['systeme', 77]);
    assert.equal(await p.getByText('Modifications non enregistrées').count(), 0);
    assert.deepEqual(erreurs, []);
  });

  test('un joueur ouvre le vaisseau qu’il pilote, en lecture ; le reste de la page n’existe pas pour lui', async () => {
    const m = await monde();
    poserVisibilite(m.app.db, m.mj, m.univers, 'swn/seance', { joueur: true });
    await m.importer({ vaisseaux_combat: [{ cle: 'barque', nom: 'La Barque', donnees: { ...FICHES_COMBAT_EXEMPLE['le-butor']!.donnees, fiche: 'relais-kestrel', equipage: { genre: 'joueurs' } } }] });
    const p = await ouvrir(m, '?onglet=vaisseaux&element=barque', 'lea');
    await p.getByRole('heading', { level: 1, name: 'La Barque' }).waitFor();
    await p.getByText('Canon léger').waitFor();
    assert.equal(await p.getByRole('button').count(), 0);
    for (const suite of ['', '?onglet=vaisseaux&element=la-mante', '?onglet=profils&element=rhea-maddox']) {
      const q = await ouvrir(m, suite, 'lea');
      await q.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
    }
    assert.deepEqual(erreurs, []);
  });
});
