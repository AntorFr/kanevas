// The tools of the session on the MCP door (session model § 7.8): a real MCP client, real tokens, a real base; only the
// sign-in is the stub's. The world is invented, its game tool too.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import type { DeclarationModule } from '../declaration.js';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'seance-mcp-'));
delete process.env.DB_PATH;

const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { poserModules } = await import('../registre.js');
const { table, tableSeance } = await import('./index.js');
const { brancherDepotArtefact, outilsSeance, PAGE_OUTILS_SEANCE } = await import('./assistant.js');
const { z } = await import('zod');
const { monterApi, semerMondeApi } = await import('../../routes/monde-routes-api.js');
const { catalogueDe } = await import('../../services/assistant/catalogue.js');
const { cleDeUnivers } = await import('../../services/cles.js');
const { assurerCompte } = await import('../../services/comptes.js');
const { creerFiche } = await import('../../services/fiches.js');
const { creerJeton } = await import('../../services/jetons.js');
const { ajouterMembre } = await import('../../services/membres.js');
const { poserActivation } = await import('../../services/outils.js');
const { creerEtRattacherSysteme } = await import('../../services/systemes.js');
const { suivreSeance } = await import('../../services/table/flux.js');
const { ouvrirAnnexe } = await import('../../services/table/journal.js');
const { jouer, moteurDesOutils } = await import('../../services/table/jouer.js');
const { creerUnivers } = await import('../../services/univers.js');
const { phrase } = await import('./seance/dire.js');
const { moduleFil } = await import('./seance/fil.js');
const { decideurSocle } = await import('./seance/socle.js');
const { OUTILS_MCP_SEANCE } = await import('./seance/portes.js');

type Any = Record<string, any>;

/** An invented game tool: one kind of participant, one genre of element (shape 2), two people in reserve. */
const jeu: DeclarationModule = {
  nom: 'jeu', libelle: 'Jeu', reglagesCommuns: {},
  outils: [{
    cle: 'jeu/regles', libelle: 'Règles du jeu', description: 'd', type: 'aide', portee: 'tous', dependances: [], usages: [], reglages: {},
    visibiliteParDefaut: { mj: true, joueur: false }, ecran: { libelle: 'Règles du jeu', icone: 'Map', phrase: 'Une phrase', groupe: 'systeme' },
    seance: {
      modules: () => [{
        cle: 'jeu/heros', role: 'entite', regles: 1, forme: 1, commandes: {}, chemins: [],
        vide: () => ({}), valider: (etat) => ({ etat }), migrer: (etat) => etat, decider: () => ({ entrees: [] }), vue: () => null, dire: () => '',
      }],
      mesures: [], genresParticipant: [{ genre: 'jeu/heros', module: 'jeu/heros', libelle: 'Héros' }],
      genresElement: [{
        genre: 'jeu/duel', libelle: 'Duel', forme: 2, schema: z.strictObject({ titre: z.string().min(1) }),
        migrer: (d) => d, verifier: () => null,
      }],
      lies: () => [], amorcer: (_db, _acteur, _universId, { source }) => ({ source }),
      reserve: () => [['ilse-varn', 'Ilse Varn'], ['noor-castellan', 'Noor Castellan']]
        .map(([source, nom]) => ({ genre: 'jeu/heros', source: source!, nom: nom!, amorce: { source } })),
      descendre: () => ({}), contexte: (part) => part, proposerReport: () => [], reporter: () => ({ ecarts: [], durables: [] }),
    },
  }],
};
// The session's tool as the assembly declares it: with its assistant tools.
poserModules([{ ...table, outils: [{ ...tableSeance, outilsAssistant: outilsSeance }] }, jeu]);
type Cli = InstanceType<typeof Client>;

const LECTURES = ['seance_artefacts_lister', 'seance_elements_lire', 'seance_journal_lire', 'seance_lire', 'seance_lister', 'seance_manques', 'seance_report_lire'];
const ECRITURES = ['seance_artefact_retirer', 'seance_branche_regler', 'seance_composer', 'seance_confier', 'seance_element_poser', 'seance_element_retirer', 'seance_poser', 'seance_report_ecrire', 'seance_supprimer'];
// Laying a display is offered from the moment its routes are laid (`routes-artefacts.ts`).
const TOUS = [...LECTURES, ...ECRITURES, 'seance_artefact_poser'].sort();

const apps: { close(): Promise<unknown> }[] = [];
after(async () => { for (const a of apps) await a.close(); });

/** Antor leads « Les confins », where the session and the invented tool are on; Léa plays there. Two scenarios. */
async function monde() {
  const app = await monterApi();
  apps.push(app);
  semerMondeApi(app.db);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const db = app.db;
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  const u = creerUnivers(db, antor, { nom: 'Les confins' }).id;
  creerEtRattacherSysteme(db, antor, u, { nom: 'Système d’essai' });
  poserActivation(db, antor, { niveau: 'univers', id: u }, tableSeance.cle, true);
  poserActivation(db, antor, { niveau: 'univers', id: u }, 'jeu/regles', true);
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  const cle = cleDeUnivers(db, u)!;
  const scenario = (titre: string, sections: string[]) => {
    const f = creerFiche(db, antor, u, { type: 'aventure', titre, sections: sections.map((s) => ({ titre: s, joueursLisent: false })) });
    return {
      id: f.id,
      cle: (db.prepare('SELECT cle FROM fiches WHERE id = ?').get(f.id) as { cle: string }).cle,
      sections: (db.prepare('SELECT cle FROM sections WHERE fiche_id = ? ORDER BY ordre').all(f.id) as { cle: string }[]).map((s) => s.cle),
    };
  };
  const client = async (compte: number, niveau: 'lecture' | 'ecriture' = 'ecriture'): Promise<Cli> => {
    const jeton = creerJeton(db, compte, { nom: 'Agent', dureeJours: 30, acces: { tous: true, niveauTous: niveau } } as never, app.horloge()).valeur;
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp/${cle}`), { requestInit: { headers: { authorization: `Bearer ${jeton}` } } }));
    return c;
  };
  const compte = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  return {
    db, u, antor, lea, client, compte,
    balise: scenario('La balise muette', ['Le quai', 'Le relais']),
    dette: scenario('Une dette à solder', ['Le comptoir']),
  };
}
type Monde = Awaited<ReturnType<typeof monde>>;

const noms = async (c: Cli) => (await c.listTools()).tools.map((t) => t.name).filter((n) => n.startsWith('seance_')).sort();

/** One call: what it answered, or how it refused. */
async function appel(c: Cli, name: string, args: Any = {}): Promise<{ refus: boolean; texte: string; d: Any; code?: string; champ?: string }> {
  const r = await c.callTool({ name, arguments: args }) as { isError?: boolean; structuredContent?: Any; content: { text: string }[] };
  const texte = r.content[0]!.text;
  return { refus: r.isError === true, texte, d: r.isError ? {} : JSON.parse(texte) as Any, code: r.structuredContent?.code, champ: r.structuredContent?.champ };
}
const ok = async (c: Cli, name: string, args: Any = {}): Promise<Any> => {
  const r = await appel(c, name, args);
  assert.equal(r.refus, false, `${name} : ${r.texte}`);
  return r.d;
};
/** A refusal: its code, and no event anywhere in it. */
const non = async (c: Cli, name: string, args: Any, code: string, champ?: string) => {
  const r = await appel(c, name, args);
  assert.equal(r.refus, true, `${name} aurait dû refuser : ${r.texte}`);
  assert.equal(r.code, code, r.texte);
  if (champ !== undefined) assert.equal(r.champ, champ, r.texte);
  assert.doesNotMatch(r.texte, /evenement|seance_ecrite/);
};

const obstacle = (titre: string) => ({ titre, approches: [] });

test('porte mcp : le MJ a les outils de préparation, le jeton de lecture les seules lectures, le joueur aucun', async () => {
  const m = await monde();
  const mj = await m.client(m.antor);
  assert.deepEqual(await noms(mj), TOUS);
  const lecture = await m.client(m.antor, 'lecture');
  assert.deepEqual(await noms(lecture), LECTURES);
  // A write called by name with a reading token is a name the door does not offer.
  const r = await appel(lecture, 'seance_poser', { seance: 's', titre: 'T' });
  assert.equal(r.refus, true);
  assert.equal(m.compte('seance_seances'), 0);
  const joueuse = await m.client(m.lea);
  assert.deepEqual(await noms(joueuse), []);
  assert.equal((await appel(joueuse, 'seance_lister')).refus, true);
  // The tool switched off in the universe takes its tools with it.
  poserActivation(m.db, m.antor, { niveau: 'univers', id: m.u }, 'jeu/regles', false);
  poserActivation(m.db, m.antor, { niveau: 'univers', id: m.u }, tableSeance.cle, false);
  assert.deepEqual(await noms(mj), []);
});

test('les noms offerts sont ceux du contrat, aucun paramètre ne dit qui appelle, et les deux portes ont les mêmes', async () => {
  const m = await monde();
  brancherDepotArtefact(() => { throw new Error('unused'); });
  try {
    assert.deepEqual(await noms(await m.client(m.antor)), [...OUTILS_MCP_SEANCE].sort());
    const offerts = (porte: 'mcp' | 'assistant') => catalogueDe(m.db, m.antor, m.u, { porte, niveau: 'ecriture' }).outils.filter((o) => o.nom.startsWith('seance_'));
    assert.deepEqual(offerts('assistant').map((o) => o.nom), offerts('mcp').map((o) => o.nom));
    for (const o of offerts('mcp')) {
      for (const k of Object.keys(o.schema.shape)) assert.doesNotMatch(k, /compte|univers|role|rôle|niveau|jeton|porte\b/i, `${o.nom}.${k}`);
      const r = await o.executer({ inconnu: 1 }) as Any;
      assert.equal(r.ok, false, o.nom);
      assert.equal(r.evenement, undefined);
    }
  } finally {
    brancherDepotArtefact(null);
  }
});

test('seance_poser et seance_lister : créer, rejouer sans effet, refuser une version périmée', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  const cree = await ok(c, 'seance_poser', { seance: 'soiree-1', titre: 'La balise' });
  assert.deepEqual([cree.seance.version, cree.inchangee], [1, false]);
  assert.equal(cree.evenement.type, 'seance_ecrite');
  assert.deepEqual(cree.evenement.cible, { type: 'seance', cle: 'soiree-1' });
  await non(c, 'seance_poser', { seance: 'soiree-1', titre: 'La balise' }, 'seance_existante');
  const meme = await ok(c, 'seance_poser', { seance: 'soiree-1', titre: 'La balise', version_lue: 1 });
  assert.equal(meme.inchangee, true);
  assert.equal(meme.evenement, undefined);
  const changee = await ok(c, 'seance_poser', { seance: 'soiree-1', titre: 'La balise muette', serie: 'Confins', version_lue: 1 });
  assert.equal(changee.seance.version, 2);
  assert.equal(changee.evenement.libelle, 'Séance « La balise muette » modifiée');
  await non(c, 'seance_poser', { seance: 'soiree-1', titre: 'Autre', version_lue: 1 }, 'seance_perimee');
  await non(c, 'seance_poser', { seance: 'Pas Une Clé', titre: 'T' }, 'cle_invalide', 'cle');
  await non(c, 'seance_poser', { seance: 'x' }, 'invalide', 'titre');
  const liste = await ok(c, 'seance_lister');
  assert.deepEqual([liste.seances.map((s: Any) => s.titre), liste.curseur], [['La balise muette'], null]);
  await non(c, 'seance_lister', { curseur: 'inconnue' }, 'curseur_invalide', 'curseur');
  await non(c, 'seance_lire', { seance: 'inconnue' }, 'introuvable');
});

test('seance_composer et seance_lire : ce qui est lu se redonne tel quel, tout s’applique ou rien', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée' });
  const composee = await ok(c, 'seance_composer', {
    seance: 's', version_lue: 1,
    scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }],
    scenes: [
      { cle: 'quai', titre: 'Le quai', fiche: m.balise.cle, section: m.balise.sections[0] },
      { cle: 'comptoir', titre: 'Le comptoir', fiche: m.dette.cle, section: m.dette.sections[0] },
      { cle: 'improvisee', titre: 'Improvisée' },
    ],
    participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }],
  });
  assert.equal(composee.evenement.libelle, 'Séance « Soirée » composée');
  const lue = await ok(c, 'seance_lire', { seance: 's' });
  assert.equal(lue.seance.version, composee.seance.version);
  assert.deepEqual(lue.participants, [{ cle: 'heros.ilse-varn', genre: 'jeu/heros', source: 'ilse-varn', nom: 'Ilse Varn', confie: null }]);
  assert.deepEqual(lue.reserve, [{ genre: 'jeu/heros', source: 'noor-castellan', nom: 'Noor Castellan' }]);
  assert.equal(lue.scenes[0].html, undefined);
  const annexe = lue.scenes[1];
  assert.equal(annexe.section, m.dette.sections[0]);
  assert.equal(annexe.section_seance, `dette.${m.dette.sections[0]}`);
  // Giving the lists back as they were read changes nothing.
  const redonnee = await ok(c, 'seance_composer', {
    seance: 's', version_lue: lue.seance.version,
    scenarios: lue.scenarios.map((s: Any) => ({ fiche: s.fiche, ...(s.prefixe ? { prefixe: s.prefixe } : {}) })),
    scenes: lue.scenes.map((s: Any) => ({ cle: s.cle, titre: s.titre, ...(s.fiche ? { fiche: s.fiche, section: s.section } : {}) })),
    participants: lue.participants.map((p: Any) => ({ genre: p.genre, source: p.source })),
  });
  assert.equal(redonnee.inchangee, true);
  assert.equal(redonnee.evenement, undefined);
  // The scenes are fine, the participants are not: nothing of the call is written.
  await non(c, 'seance_composer', {
    seance: 's', version_lue: lue.seance.version, scenes: [], participants: [{ genre: 'jeu/inconnu', source: 'x' }],
  }, 'genre_inconnu', 'participants[0].genre');
  assert.equal((await ok(c, 'seance_lire', { seance: 's' })).scenes.length, 3);
  await non(c, 'seance_composer', { seance: 's', version_lue: 1, scenes: [] }, 'seance_perimee');
  await non(c, 'seance_composer', { seance: 's', version_lue: lue.seance.version }, 'invalide', 'scenes');
  const une = await ok(c, 'seance_lire', { seance: 's', scene: 'quai' });
  assert.equal(typeof une.scene.html, 'string');
  assert.equal(une.scenarios, undefined);
  await non(c, 'seance_lire', { seance: 's', scene: 'nulle-part' }, 'introuvable');
});

test('les éléments : le schéma d’un genre, poser, rejouer, refuser d’écraser sans avoir lu, retirer', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  const vide = await ok(c, 'seance_elements_lire', { scenario: m.balise.cle });
  assert.deepEqual([vide.elements, vide.curseur], [[], null]);
  assert.ok(vide.genres.some((g: Any) => g.genre === 'obstacle' && g.schema === undefined));
  assert.ok(vide.genres.some((g: Any) => g.genre === 'jeu/duel' && g.forme === 2));
  // Every genre known here says the shape of its data.
  for (const g of vide.genres) {
    const lu = await ok(c, 'seance_elements_lire', { scenario: m.balise.cle, genre: g.genre });
    assert.equal(lu.genres[0].schema.type, 'object', g.genre);
  }
  await non(c, 'seance_elements_lire', {}, 'invalide', 'seance');
  await non(c, 'seance_elements_lire', { scenario: m.balise.cle, seance: 's' }, 'invalide', 'seance');
  await non(c, 'seance_elements_lire', { scenario: m.balise.cle, genre: 'rien' }, 'genre_inconnu', 'genre');

  const grille = { scenario: m.balise.cle, element: 'grille', genre: 'obstacle', donnees: obstacle('La grille'), section: m.balise.sections[0] };
  const pose = await ok(c, 'seance_element_poser', grille);
  assert.deepEqual([pose.element.version, pose.element.forme, pose.inchangee], [1, 1, false]);
  assert.deepEqual(pose.evenement.cible, { type: 'fiche', ficheId: m.balise.id });
  const rejoue = await ok(c, 'seance_element_poser', grille);
  assert.deepEqual([rejoue.inchangee, rejoue.evenement], [true, undefined]);
  assert.equal(pose.evenement.libelle, 'Élément « grille » écrit (scénario « La balise muette »)');
  const autre = { ...grille, donnees: obstacle('La grille soudée') };
  await non(c, 'seance_element_poser', autre, 'version_requise', 'version_lue');
  await non(c, 'seance_element_poser', { ...autre, version_lue: 7 }, 'element_perime', 'version_lue');
  assert.equal((await ok(c, 'seance_elements_lire', { scenario: m.balise.cle })).elements[0].donnees.titre, 'La grille');
  const change = await ok(c, 'seance_element_poser', { ...autre, version_lue: 1 });
  assert.equal(change.element.version, 2);
  await non(c, 'seance_element_poser', { ...grille, element: 'b', donnees: { titre: 'B' } }, 'element_invalide', 'approches');
  await non(c, 'seance_element_poser', { ...grille, element: 'a.b' }, 'invalide', 'element');
  await non(c, 'seance_element_poser', { ...grille, scenario: 'aventure:absente' }, 'introuvable');

  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée' });
  const sien = await ok(c, 'seance_element_poser', { seance: 's', element: 'improvise', genre: 'trouvaille', donnees: { nom: 'Un jeton', sert: 'payer' } });
  assert.deepEqual(sien.evenement.cible, { type: 'seance', cle: 's' });

  await non(c, 'seance_element_retirer', { scenario: m.balise.cle, element: 'grille', version_lue: 1 }, 'element_perime', 'version_lue');
  await non(c, 'seance_element_retirer', { scenario: m.balise.cle, element: 'absent', version_lue: 1 }, 'introuvable');
  const retire = await ok(c, 'seance_element_retirer', { scenario: m.balise.cle, element: 'grille', version_lue: 2 });
  assert.equal(retire.retire, 'grille');
  assert.equal(retire.evenement.type, 'seance_ecrite');
  assert.equal(m.compte('seance_elements'), 1);
});

test('les listes sans page dans leur service sont coupées en pages, et les manques disent ce qui est cité', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée' });
  const n = PAGE_OUTILS_SEANCE + 3;
  for (let i = 0; i < n; i++) {
    await ok(c, 'seance_element_poser', { seance: 's', element: `son-${i}`, genre: 'son', donnees: { son: `absent-${i}`, favori: false } });
  }
  const p1 = await ok(c, 'seance_elements_lire', { seance: 's' });
  assert.equal(p1.elements.length, PAGE_OUTILS_SEANCE);
  const p2 = await ok(c, 'seance_elements_lire', { seance: 's', curseur: p1.curseur });
  assert.deepEqual([p2.elements.length, p2.curseur], [3, null]);
  assert.equal(new Set([...p1.elements, ...p2.elements].map((e: Any) => e.cle)).size, n);
  await non(c, 'seance_elements_lire', { seance: 's', curseur: 'nulle' }, 'curseur_invalide', 'curseur');
  const q1 = await ok(c, 'seance_manques', { seance: 's' });
  assert.equal(q1.manques.length, PAGE_OUTILS_SEANCE);
  assert.equal(q1.manques[0].quoi, 'son');
  const q2 = await ok(c, 'seance_manques', { seance: 's', curseur: q1.curseur });
  assert.deepEqual([q2.manques.length, q2.curseur], [3, null]);
});

/** Plays on the session as the screen would: the tools themselves cannot. */
function jouerALaTable(m: Monde, seance: string, commandes: Any[]): void {
  const moteur = moteurDesOutils({
    preparer: () => ({ fil: moduleFil({ elements: [], scenes: [] }), element: () => undefined }),
    decideur: decideurSocle,
    apport: (_db, _a, _s, _lue, cs) => (cs.some((x) => x.sorte === 'table/socle:ouvrir') ? [] : undefined),
    phrase: (e, n) => phrase(e, n),
  });
  jouer(m.db, moteur, { compteId: m.antor }, m.u, seance, { geste: `geste-${commandes[0]!.sorte}`.slice(0, 40), commandes: commandes.map((x) => ({ forme: 1, donnees: {}, ...x })) });
}

test('seance_journal_lire : les phrases, les filtres, le curseur ; et aucun outil ne joue', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée' });
  assert.deepEqual(await ok(c, 'seance_journal_lire', { seance: 's' }), { lignes: [], curseur: null, journaux: [] });
  jouerALaTable(m, 's', [{ sorte: 'table/socle:ouvrir' }]);
  jouerALaTable(m, 's', [{ sorte: 'table/fil:noter', donnees: { texte: 'Le sas reste clos.' } }]);
  const journal = await ok(c, 'seance_journal_lire', { seance: 's' });
  assert.equal(journal.lignes.length, 2);
  for (const l of journal.lignes) {
    assert.equal(l.compte, true);
    assert.notEqual(l.phrase, l.entree.sorte, 'une phrase, pas la sorte');
  }
  assert.match(journal.lignes[1].phrase, /Le sas reste clos\./);
  assert.deepEqual((await ok(c, 'seance_journal_lire', { seance: 's', sorte: 'table/fil:noter' })).lignes.map((l: Any) => l.rang), [2]);
  const suite = await ok(c, 'seance_journal_lire', { seance: 's', curseur: '1' });
  assert.deepEqual([suite.lignes.map((l: Any) => l.rang), suite.journaux], [[2], undefined]);
  await non(c, 'seance_journal_lire', { seance: 's', journal: 999 }, 'introuvable');
  await non(c, 'seance_journal_lire', { seance: 's', curseur: 'x' }, 'invalide', 'curseur');

  // Every tool, on a session that is open: none adds an entry nor moves a state.
  const photo = () => JSON.stringify(['seance_entrees', 'seance_etats', 'seance_annulations'].map((t) => m.db.prepare(`SELECT * FROM ${t}`).all()));
  const avant = photo();
  const lue = await ok(c, 'seance_lire', { seance: 's' });
  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée ouverte', version_lue: lue.seance.version });
  const v = (await ok(c, 'seance_lire', { seance: 's' })).seance.version;
  await ok(c, 'seance_composer', { seance: 's', version_lue: v, scenes: [{ cle: 'ajoutee', titre: 'Ajoutée' }] });
  await ok(c, 'seance_element_poser', { seance: 's', element: 'x', genre: 'trouvaille', donnees: { nom: 'X', sert: 'rien' } });
  await ok(c, 'seance_element_retirer', { seance: 's', element: 'x', version_lue: 1 });
  await ok(c, 'seance_lister');
  await ok(c, 'seance_artefacts_lister');
  await ok(c, 'seance_manques', { seance: 's' });
  await ok(c, 'seance_elements_lire', { seance: 's' });
  assert.equal(photo(), avant);
});

test('seance_confier : un membre par son identifiant, ou personne ; rejoué sans effet', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée' });
  await ok(c, 'seance_composer', { seance: 's', version_lue: 1, participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }] });
  const lire = () => ok(c, 'seance_lire', { seance: 's' });
  assert.deepEqual((await lire()).membres, [{ membre: 'antor', role: 'mj' }, { membre: 'lea', role: 'joueur' }]);
  const participant = 'heros.ilse-varn';
  const confie = await ok(c, 'seance_confier', { seance: 's', participant, membre: 'lea' });
  assert.deepEqual([confie.confie, confie.inchangee, confie.evenement.libelle], ['lea', false, '« Ilse Varn » confié à lea (séance « Soirée »)']);
  assert.equal((await lire()).participants[0].confie, 'lea');
  const encore = await ok(c, 'seance_confier', { seance: 's', participant, membre: 'lea' });
  assert.deepEqual([encore.inchangee, encore.evenement], [true, undefined]);
  await non(c, 'seance_confier', { seance: 's', participant, membre: 'inconnue' }, 'membre_inconnu', 'membre');
  await non(c, 'seance_confier', { seance: 's', participant: 'heros.absent', membre: 'lea' }, 'introuvable');
  await non(c, 'seance_confier', { seance: 's', participant }, 'invalide', 'membre');
  assert.equal((await ok(c, 'seance_confier', { seance: 's', participant, membre: null })).confie, null);
  assert.equal((await lire()).participants[0].confie, null);
});

test('seance_supprimer : la version lue est exigée, une branche à régler la retient, puis tout part sauf les scénarios', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée' });
  await ok(c, 'seance_element_poser', { seance: 's', element: 'x', genre: 'trouvaille', donnees: { nom: 'X', sert: 'rien' } });
  jouerALaTable(m, 's', [{ sorte: 'table/socle:ouvrir' }]);
  await non(c, 'seance_supprimer', { seance: 's' }, 'invalide', 'version_lue');
  await non(c, 'seance_supprimer', { seance: 'inconnue', version_lue: 1 }, 'introuvable');
  const { version } = (await ok(c, 'seance_lire', { seance: 's' })).seance;
  await non(c, 'seance_supprimer', { seance: 's', version_lue: version + 1 }, 'seance_perimee');

  const { id } = m.db.prepare("SELECT id FROM seance_seances WHERE cle = 's'").get() as { id: number };
  const annexe = ouvrirAnnexe(m.db, { universId: m.u, genre: 'branche', seanceId: id, compteId: m.antor, origine: 's:b1:x', le: '2031-01-01T00:00:00.000Z' }).id;
  assert.equal((await appel(c, 'seance_supprimer', { seance: 's', version_lue: version })).refus, true);
  assert.equal(m.compte('seance_seances'), 1);
  // seance_branche_regler: marked, marked again without effect, taken back; the living session does not move.
  const etats = () => JSON.stringify(m.db.prepare('SELECT * FROM seance_etats').all());
  const avant = etats();
  await non(c, 'seance_branche_regler', { seance: 's', journal: 999, regle: true }, 'introuvable');
  await non(c, 'seance_branche_regler', { seance: 's', journal: annexe }, 'invalide', 'regle');
  const regler = (regle: boolean) => ok(c, 'seance_branche_regler', { seance: 's', journal: annexe, regle });
  const reglee = await regler(true);
  assert.equal(reglee.inchangee, false);
  assert.ok(reglee.journal.regle_le);
  assert.equal(reglee.evenement.libelle, 'Partie jouée à part réglée (séance « Soirée »)');
  const encore = await regler(true);
  assert.deepEqual([encore.inchangee, encore.evenement, encore.journal.regle_le], [true, undefined, reglee.journal.regle_le]);
  assert.equal((await regler(false)).journal.regle_le, null);
  await regler(true);
  assert.equal(etats(), avant);

  const partie = await ok(c, 'seance_supprimer', { seance: 's', version_lue: version });
  assert.deepEqual([partie.supprimee, partie.evenement.libelle, partie.evenement.cible], ['s', 'Séance « Soirée » supprimée', { type: 'seance' }]);
  assert.deepEqual([m.compte('seance_seances'), m.compte('seance_elements'), m.compte('seance_entrees')], [0, 0, 0]);
  await non(c, 'seance_supprimer', { seance: 's', version_lue: version }, 'introuvable');
});

test('seance_artefacts_lister et seance_artefact_retirer : la liste sans les fichiers, par pages ; retirer demande la version lue', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  assert.deepEqual(await ok(c, 'seance_artefacts_lister'), { artefacts: [], curseur: null });
  const fichier = m.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, cle_origine, visibilite, ajoute_par, ajoute_le) VALUES (?, 'tableau.zip', 'application/zip', 1, 'x', 'archive-tableau', 'mj', ?, '2031-01-01T00:00:00.000Z')").run(m.u, m.antor).lastInsertRowid;
  const poser = m.db.prepare("INSERT INTO seance_artefacts (univers_id, cle, fichier_id, manifeste, contenu, modifie_le) VALUES (?, ?, ?, ?, ?, '2031-01-01T00:00:00.000Z')");
  for (let i = 0; i < PAGE_OUTILS_SEANCE + 1; i++) {
    poser.run(m.u, `tableau-${String(i).padStart(2, '0')}`, fichier, JSON.stringify({ v: 1, nom: 'Tableau', entree: 'index.html' }), JSON.stringify([{ chemin: 'index.html', type: 'text/html', taille: 1, decalage: 0, compresse: 1, methode: 0 }]));
  }
  const p1 = await ok(c, 'seance_artefacts_lister');
  assert.equal(p1.artefacts.length, PAGE_OUTILS_SEANCE);
  assert.deepEqual(p1.artefacts[0], { cle: 'tableau-00', fichier: 'archive-tableau', forme: 1, manifeste: { v: 1, nom: 'Tableau', entree: 'index.html' }, version: 1, fichiers: 1 });
  assert.deepEqual((await ok(c, 'seance_artefacts_lister', { curseur: p1.curseur })).artefacts.map((x: Any) => x.cle), [`tableau-${PAGE_OUTILS_SEANCE}`]);
  await non(c, 'seance_artefacts_lister', { curseur: 'nulle' }, 'curseur_invalide', 'curseur');
  await non(c, 'seance_artefact_retirer', { artefact: 'tableau-00' }, 'invalide', 'version_lue');
  await non(c, 'seance_artefact_retirer', { artefact: 'tableau-00', version_lue: 2 }, 'artefact_perime', 'version_lue');
  await non(c, 'seance_artefact_retirer', { artefact: 'inconnu', version_lue: 1 }, 'introuvable');
  const retire = await ok(c, 'seance_artefact_retirer', { artefact: 'tableau-00', version_lue: 1 });
  assert.deepEqual([retire.retire, retire.evenement.libelle], ['tableau-00', 'Affichage « tableau-00 » retiré']);
  assert.equal(m.compte('seance_artefacts'), PAGE_OUTILS_SEANCE);
  assert.equal(m.compte('fichiers'), 1, 'l’archive reste dans la médiathèque');
});

test('une écriture d’un agent prévient l’écran ouvert ; une lecture, un refus et une écriture sans effet ne disent rien', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée' });
  const signaux: string[] = [];
  const suivi = suivreSeance(m.db, { compteId: m.antor }, m.u, 's', false, { ecrire: (t) => { signaux.push(t); }, fermer: () => {} });
  suivi.commencer();
  try {
    const tour = async () => { await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); return signaux.splice(0).length; };
    assert.equal(await tour(), 1);
    await ok(c, 'seance_lire', { seance: 's' });
    await non(c, 'seance_poser', { seance: 's', titre: 'Autre' }, 'seance_existante');
    await ok(c, 'seance_poser', { seance: 's', titre: 'Soirée', version_lue: 1 });
    assert.equal(await tour(), 0);
    await ok(c, 'seance_element_poser', { seance: 's', element: 'x', genre: 'trouvaille', donnees: { nom: 'X', sert: 'rien' } });
    assert.equal(await tour(), 1);
  } finally { suivi.liberer(); }
});

test('seance_artefact_poser : absent tant que le service des affichages n’est pas branché', async () => {
  const m = await monde();
  const c = await m.client(m.antor);
  brancherDepotArtefact(null);
  assert.ok(!(await noms(c)).includes('seance_artefact_poser'));
  const recus: unknown[] = [];
  brancherDepotArtefact((_db, _acteur, universId, cle, corps) => {
    recus.push([universId, cle, corps]);
    return { cle, fichier: corps.fichier, forme: 1, manifeste: { v: 1, nom: 'Tableau', entree: 'index.html' }, contenu: [], version: (corps.version_lue ?? 0) + 1 };
  });
  try {
    const d = await ok(c, 'seance_artefact_poser', { artefact: 'tableau', fichier: 'archive-tableau' });
    assert.deepEqual(recus, [[m.u, 'tableau', { fichier: 'archive-tableau' }]]);
    assert.equal(d.artefact.version, 1);
    assert.equal(d.artefact.contenu, undefined);
    assert.equal(d.evenement.libelle, 'Affichage « tableau » déposé');
  } finally {
    brancherDepotArtefact(null);
  }
});
