// Tests of the routes of the session (session model § 7.8, § 8.3, § 10, § 11.5), written from the model and from `ROUTES_SEANCE`: each
// one through the session door AND the token door of the GM who leads, against the schema it names in `portes.ts`.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { z } from 'zod';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { CLE_REGLES, DUEL, SEANCE, fiches, mondeTable } = await import('./monde-table.js');
const { poserActivation } = await import('../../services/outils.js');
type Monde = Awaited<ReturnType<typeof mondeTable>>;
type Appel = Monde['portes']['session'];
const portes = await import('./seance/portes.js');
// Written as a word of its own, the reach of the session would read as the folder of that name (docs/systemes/harnais/portee.md).
const { PORTEES_PARTICIPANT } = await import('./seance/types-fil.js');
const { ROUTES_SEANCE, RACINE_SEANCE, RACINE_SEANCE_JETON } = portes;

const S = `/seances/${SEANCE}`;
/** To play and to be told at once are matters of the screens: a token prepares. */
const PAS_PAR_JETON = ['GET /seances/:cle/flux', 'POST /seances/:cle/commandes', 'PUT /seances/:cle/direct'];

/** An answer of 200, read by the strict schema its route names. */
function lu<T>(r: { statusCode: number; body: string; json(): unknown }, schema: z.ZodType<T>): T {
  assert.equal(r.statusCode, 200, r.body);
  const v = schema.safeParse(r.json());
  assert.ok(v.success, v.success ? '' : JSON.stringify(v.error.issues.slice(0, 3)));
  return v.data;
}
const refuse = (r: { statusCode: number; body: string; json(): unknown }, statut: number, code: string, champ?: string): void => {
  assert.equal(r.statusCode, statut, r.body);
  const c = r.json() as { code: string; champ?: string; message: string };
  assert.equal(c.code, code);
  assert.ok(c.message.length > 0);
  if (champ !== undefined) assert.equal(c.champ, champ);
};

test('chaque route nommée au contrat est servie aux deux portes, sauf ce qui se joue à l’écran, par jeton', async () => {
  const w = await mondeTable();
  const absentes = (racine: string) => ROUTES_SEANCE.filter((r) => !w.app.hasRoute({ method: r.methode, url: `${racine}${r.chemin}` })).map((r) => `${r.methode} ${r.chemin}`);
  assert.deepEqual(absentes(RACINE_SEANCE), []);
  assert.deepEqual(absentes(RACINE_SEANCE_JETON), PAS_PAR_JETON);
  await w.app.close();
});

for (const nom of ['session', 'jeton'] as const) {
  describe(`la préparation, porte ${nom}`, () => {
    let w: Monde;
    let appel: Appel;
    before(async () => { w = await mondeTable(); appel = w.portes[nom]; });
    after(() => w.app.close());

    test('créer, lire, lister, modifier, supprimer une séance', async () => {
      const creee = lu(await appel('PUT', '/seances/essai', { titre: 'Un essai' }), portes.schemaSeanceLue);
      assert.deepEqual([creee.titre, creee.statut, creee.ouverture, creee.version], ['Un essai', 'preparee', 'personne', 1]);
      assert.deepEqual(lu(await appel('GET', '/seances/essai'), portes.schemaSeanceLue), creee);
      refuse(await appel('PUT', '/seances/essai', { titre: 'Encore' }), 409, 'seance_existante');
      const changee = lu(await appel('PUT', '/seances/essai', { titre: 'Un autre titre', version_lue: 1 }), portes.schemaSeanceLue);
      assert.equal(changee.version, 2);
      refuse(await appel('PUT', '/seances/essai', { titre: 'Trop tard', version_lue: 1 }), 409, 'seance_perimee');
      refuse(await appel('PUT', '/seances/essai', { titre: 'x', version_lue: 2, statut: 'close' }), 400, 'demande_invalide', 'statut');
      refuse(await appel('PUT', '/seances/Mauvaise.Cle', { titre: 'x' }), 400, 'cle_invalide', 'cle');
      const liste = lu(await appel('GET', '/seances'), portes.schemaSeancesLues);
      assert.deepEqual([liste.seances.map((s) => s.cle), liste.curseur], [['essai'], null]);
      refuse(await appel('GET', '/seances?curseur=inconnu'), 400, 'curseur_invalide', 'curseur');
      refuse(await appel('GET', '/seances?page=2'), 400, 'demande_invalide', 'page');
      const r = await appel('DELETE', '/seances/essai');
      assert.deepEqual([r.statusCode, r.body], [204, '']);
      assert.equal((await appel('GET', '/seances/essai')).statusCode, 404);
      assert.equal((await appel('DELETE', '/seances/essai')).statusCode, 404);
    });

    test('la liste se lit par pages, au curseur', async () => {
      for (let i = 0; i < 51; i += 1) assert.equal((await appel('PUT', `/seances/s-${i}`, { titre: `Séance ${i}` })).statusCode, 200);
      const une = lu(await appel('GET', '/seances'), portes.schemaSeancesLues);
      assert.equal(une.seances.length, 50);
      const deux = lu(await appel('GET', `/seances?curseur=${une.curseur}`), portes.schemaSeancesLues);
      assert.deepEqual([deux.seances.map((s) => s.cle), deux.curseur], [['s-0'], null]);
      for (let i = 0; i < 51; i += 1) await appel('DELETE', `/seances/s-${i}`);
    });

    test('composer : scénarios, scènes, participants, dans l’ordre donné ; une version périmée est refusée', async () => {
      await w.preparer(appel);
      const p = lu(await appel('GET', `${S}/preparation`), portes.schemaPreparation);
      assert.deepEqual(p.scenarios.map((s) => [s.fiche, s.prefixe]), [[w.balise.cle, ''], [w.dette.cle, 'dette']]);
      assert.deepEqual(p.scenes.map((s) => [s.cle, s.section]), [['quai', 'le-quai-9'], ['relais', 'le-relais-kestrel']]);
      assert.deepEqual(p.participants.map((x) => [x.cle, x.nom, x.confie]), [['pj.ilse-varn', 'Ilse Varn', null], ['pj.dorian-hale', 'Dorian Hale', null]]);
      assert.deepEqual(p.reserve.map((x) => x.source), ['mina-ostrow']);
      assert.ok(p.elements.some((e) => e.cle === 'dette.echeance') && p.elements.some((e) => e.cle === DUEL));
      assert.equal(p.scenes[0]!.fichiers.find((f) => f.cle === 'plan-du-quai')?.nom, 'plan-du-quai.png');
      assert.deepEqual(p.manques, lu(await appel('GET', `${S}/manques`), portes.schemaManquesLus).manques);
      assert.deepEqual(p.reserve, lu(await appel('GET', `${S}/reserve`), portes.schemaReserveLue).reserve);
      for (const [quoi, liste] of [['scenarios', []], ['scenes', []], ['participants', []]] as const) {
        refuse(await appel('PUT', `${S}/${quoi}`, { version_lue: 1, [quoi]: liste }), 409, 'seance_perimee');
      }
      refuse(await appel('PUT', `${S}/scenes`, { version_lue: 4, scenes: [{ cle: 'x', titre: 'X', fiche: 'inconnue', section: 'y' }] }), 400, 'scenario_inconnu', 'scenes[0].fiche');
      refuse(await appel('PUT', `${S}/participants`, { version_lue: 4, participants: [{ genre: 'autre/genre', source: 'x' }] }), 400, 'genre_inconnu', 'participants[0].genre');
    });

    test('vérifier : un son manquant, une image sans fichier, un participant absent', async () => {
      const { manques } = lu(await appel('GET', `${S}/manques`), portes.schemaManquesLus);
      const dits = manques.map((m) => `${m.quoi} ${m.cle}`);
      for (const attendu of ['son theme-des-confins', 'image relais-kestrel', 'participant pj.mina-ostrow', 'fiche osric-tallow']) assert.ok(dits.includes(attendu), attendu);
      assert.ok(!dits.includes('image plan-du-quai'));
    });

    test('confier un participant, le reprendre ; un compte étranger est refusé', async () => {
      const chemin = `${S}/participants/pj.dorian-hale/confie`;
      assert.equal((await appel('PUT', chemin, { compteId: w.comptes.teo })).statusCode, 204);
      const confie = async () => lu(await appel('GET', `${S}/preparation`), portes.schemaPreparation).participants.find((x) => x.cle === 'pj.dorian-hale')!.confie;
      assert.equal(await confie(), w.comptes.teo);
      refuse(await appel('PUT', chemin, { compteId: w.comptes.mira }), 400, 'membre_inconnu', 'compteId');
      assert.equal((await appel('PUT', chemin, { compteId: null })).statusCode, 204);
      assert.equal(await confie(), null);
      assert.equal((await appel('PUT', `${S}/participants/pj.personne/confie`, { compteId: null })).statusCode, 404);
    });

    for (const porteur of ['un scénario', 'une séance'] as const) {
      test(`les éléments d’${porteur} : rejouables par clé, rien n’est supprimé par omission`, async () => {
        const base = porteur === 'un scénario' ? `/scenarios/${encodeURIComponent(w.dette.cle)}` : S;
        const avant = lu(await appel('GET', `${base}/elements`), portes.schemaElementsLus);
        const image = { cle: 'vue-du-port', genre: 'image', forme: 1, donnees: { fichier: 'plan-du-quai', titre: 'Le port', surprise: false } };
        const poser = async (corps: object) => appel('PUT', `${base}/elements`, corps);
        assert.deepEqual(lu(await poser({ elements: [image] }), portes.schemaRapportElements), { creees: 1, mises_a_jour: 0, inchangees: 0, refusees: 0, refus: [] });
        assert.equal(lu(await poser({ elements: [image] }), portes.schemaRapportElements).inchangees, 1);
        const apres = lu(await appel('GET', `${base}/elements`), portes.schemaElementsLus);
        assert.deepEqual(apres.elements.map((e) => e.cle).sort(), [...avant.elements.map((e) => e.cle), 'vue-du-port'].sort());
        const perime = lu(await poser({ elements: [{ ...image, version_lue: 7 }] }), portes.schemaRapportElements);
        assert.deepEqual([perime.refusees, perime.refus[0]!.cle], [1, 'vue-du-port']);
        refuse(await poser({ elements: [image], empreinte: avant.empreinte }), 409, 'elements_perimes');
        // The rank of the element at fault comes with its field: a batch of five hundred is corrected in one place.
        const faux = await poser({ elements: [image, { ...image, cle: 'autre', genre: 'inconnu' }] });
        refuse(faux, 400, 'genre_inconnu', 'genre');
        assert.equal((faux.json() as { index: number }).index, 1);
        assert.equal((await appel('DELETE', `${base}/elements/vue-du-port`)).statusCode, 204);
        assert.equal((await appel('DELETE', `${base}/elements/vue-du-port`)).statusCode, 404);
        assert.deepEqual(lu(await appel('GET', `${base}/elements`), portes.schemaElementsLus), avant);
      });
    }

    test('un lot d’éléments de plus d’un mébioctet passe', async () => {
      const texte = 'Un texte à lire, long. '.repeat(320).trim();
      const elements = Array.from({ length: 150 }, (_, i) => ({ cle: `moment-${i}`, genre: 'moment', forme: 1, donnees: { titre: `Moment ${i}`, presentation: 'hotes', lire: texte } }));
      assert.ok(JSON.stringify(elements).length > 1024 * 1024);
      const r = await appel('PUT', `${S}/elements`, { elements });
      assert.equal(lu(r, portes.schemaRapportElements).creees, 150);
    });

    test('les artefacts : listés avec leur manifeste et leurs fichiers, puis retirés ; le fichier reste', async () => {
      const { artefacts } = lu(await appel('GET', '/artefacts'), portes.schemaArtefactsLus);
      assert.deepEqual(artefacts.map((a) => [a.cle, a.fichier, a.version, a.contenu.length]), [['tableau-de-course', 'archive-du-tableau', 1, 4]]);
      assert.equal((await appel('DELETE', '/artefacts/tableau-de-course')).statusCode, 204);
      assert.equal((await appel('DELETE', '/artefacts/tableau-de-course')).statusCode, 404);
      assert.deepEqual(lu(await appel('GET', '/artefacts'), portes.schemaArtefactsLus).artefacts, []);
      assert.equal(w.db.prepare("SELECT COUNT(*) FROM fichiers WHERE cle_origine = 'plan-du-quai'").pluck().get(), 1);
    });
  });

  describe(`le jeu, porte ${nom}`, () => {
    let w: Monde;
    let appel: Appel;
    before(async () => { w = await mondeTable(); appel = w.portes[nom]; await w.preparer(); });
    after(() => w.app.close());
    // Only a screen plays; what was played is then read through each door.
    const jouer = (...commandes: Parameters<Monde['lot']>) => w.portes.session('POST', `${S}/commandes`, w.lot(...commandes));

    test('ouvrir amorce chacun par son outil ; une fiche qui ne se lit plus refuse, et dit laquelle', async () => {
      fiches.illisibles.add('dorian-hale');
      refuse(await jouer({ sorte: 'table/socle:ouvrir' }), 409, 'fiche_illisible', 'pj.dorian-hale');
      assert.equal(lu(await appel('GET', S), portes.schemaSeanceLue).statut, 'preparee');
      fiches.illisibles.clear();
      const r = lu(await jouer({ sorte: 'table/socle:ouvrir' }), portes.schemaLotReponse);
      assert.deepEqual(r.versions, { fil: 1, 'entite:pj.ilse-varn': 1, 'entite:pj.dorian-hale': 1 });
      assert.equal(r.entrees[0]!.entree.acteur.porte, 'ecran');
      assert.equal(lu(await appel('GET', S), portes.schemaSeanceLue).statut, 'ouverte');
    });

    test('un lot est tout ou rien, son refus dit le rang ; un geste renvoyé est répondu, pas rejoué', async () => {
      const faux = await jouer({ sorte: 'table/fil:noter', donnees: { texte: 'Une note.' } }, { sorte: 'table/fil:lancer', donnees: { scene: 'nulle-part', mise_en_place: 'tout' } });
      refuse(faux, 400, 'scene_inconnue', 'scene');
      assert.equal((faux.json() as { index: number }).index, 1);
      const lot = w.lot({ sorte: 'table/fil:lancer', donnees: { scene: 'quai', mise_en_place: 'tout' } });
      const une = lu(await w.portes.session('POST', `${S}/commandes`, lot), portes.schemaLotReponse);
      const deux = lu(await w.portes.session('POST', `${S}/commandes`, lot), portes.schemaLotReponse);
      assert.deepEqual(deux, une);
      assert.equal(une.versions.fil, 2);
      refuse(await w.portes.session('POST', `${S}/commandes`, { ...w.lot({ sorte: 'table/fil:noter', donnees: { texte: 'x' } }), attendus: { fil: 1 } }), 409, 'seance_perimee');
      refuse(await w.portes.session('POST', `${S}/commandes`, { commandes: [] }), 400, 'lot_invalide');
      refuse(await jouer({ sorte: 'table/socle:reporter', donnees: { participant: 'pj.ilse-varn', choix: [] } }), 400, 'commande_reservee');
    });

    test('ce que nomme la préparation existe ou refuse : une image, un son, une fiche', async () => {
      refuse(await jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'image', image: 'jamais-deposee' } } }), 400, 'image_absente', 'vue.image');
      refuse(await jouer({ sorte: 'table/fil:son', donnees: { lecture: 'musique', son: 'jamais-depose' } }), 400, 'son_absent', 'son');
      refuse(await jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'portrait', fiche: 'inconnue' } } }), 400, 'fiche_inconnue', 'vue.fiche');
      lu(await jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'image', image: 'plan-du-quai' } } }), portes.schemaLotReponse);
    });

    test('ouvrir l’écran de jeu : le rôle, la séance, les scénarios, les modules', async () => {
      const jeu = lu(await appel('GET', `${S}/jeu`), portes.schemaJeuLu);
      assert.equal(jeu.role, 'mj');
      assert.deepEqual(jeu.scenarios.map((s) => s.prefixe), ['', 'dette']);
      assert.deepEqual(jeu.modules.map((m) => m.cle), ['table/socle', 'table/fil', 'essai/heros', 'essai/figurant', 'essai/duel']);
    });

    test('les états, tous ou ceux qu’on nomme ; un espace inconnu est absent de la réponse', async () => {
      const tous = lu(await appel('GET', `${S}/etats`), portes.schemaEtatsLus).etats;
      assert.deepEqual(Object.keys(tous).sort(), ['entite:pj.dorian-hale', 'entite:pj.ilse-varn', 'fil']);
      const deux = lu(await appel('GET', `${S}/etats?espaces=fil,${encodeURIComponent('entite:pj.ilse-varn')},episode:rien`), portes.schemaEtatsLus).etats;
      assert.deepEqual(Object.keys(deux).sort(), ['entite:pj.ilse-varn', 'fil']);
      refuse(await appel('GET', `${S}/etats?espace=fil`), 400, 'demande_invalide', 'espace');
    });

    test('les versions disent ce qui a changé : un geste, l’en-tête, la préparation', async () => {
      const lire = async () => lu(await appel('GET', `${S}/versions`), portes.schemaVersionsLues);
      const avant = await lire();
      assert.deepEqual(await lire(), avant, 'reading changes nothing');
      lu(await jouer({ sorte: 'table/fil:noter', donnees: { texte: 'Ils ont payé la taxe.' } }), portes.schemaLotReponse);
      const joue = await lire();
      assert.deepEqual([joue.versions.fil! - avant.versions.fil!, joue.seance, joue.preparation], [1, avant.seance, avant.preparation]);
      lu(await appel('PUT', `/scenarios/${encodeURIComponent(w.balise.cle)}/elements`, { elements: [{ cle: 'un-son', genre: 'son', forme: 1, donnees: { son: 'alarme', favori: false } }] }), portes.schemaRapportElements);
      const pose = await lire();
      assert.deepEqual([pose.versions, pose.seance], [joue.versions, joue.seance]);
      assert.notEqual(pose.preparation, joue.preparation);
      assert.equal((await appel('PUT', `${S}/participants/pj.dorian-hale/confie`, { compteId: w.comptes.teo })).statusCode, 204);
      assert.notEqual((await lire()).preparation, pose.preparation, 'who holds a participant is of the preparation');
    });

    test('le journal, sa phrase, ses filtres, ses branches ; les orphelins de l’univers', async () => {
      const { lignes, curseur } = lu(await appel('GET', `${S}/journal`), portes.schemaJournalLu);
      assert.equal(curseur, null);
      assert.ok(lignes.every((l) => 'phrase' in l && l.phrase.length > 0 && !l.phrase.startsWith('table/')), 'the core says its own sentences');
      const notes = lu(await appel('GET', `${S}/journal?sorte=${encodeURIComponent('table/fil:noter')}`), portes.schemaJournalLu).lignes;
      assert.equal(notes.length, 1);
      const suite = lu(await appel('GET', `${S}/journal?apres=${lignes[0]!.rang}`), portes.schemaJournalLu).lignes;
      assert.deepEqual(suite, lignes.slice(1));
      refuse(await appel('GET', `${S}/journal?limite=3`), 400, 'demande_invalide');

      w.db.prepare(`INSERT INTO seance_journaux (univers_id, genre, seance_id, origine, cree_le) SELECT univers_id, 'branche', id, ? , '2031-01-01T00:00:00.000Z' FROM seance_seances WHERE cle = ?`).run(`${SEANCE}:b1:x`, SEANCE);
      w.db.prepare(`INSERT INTO seance_journaux (univers_id, genre, origine, cree_le) VALUES (?, 'orphelin', 'jamais-vue:b1:x', '2031-01-01T00:00:00.000Z')`).run(w.u);
      const [branche] = lu(await appel('GET', `${S}/journaux`), portes.schemaJournauxAnnexesLus).journaux;
      assert.equal(branche!.genre, 'branche');
      assert.equal(lu(await appel('GET', `${S}/journaux/${branche!.id}`), portes.schemaJournalAnnexeLu).etats, null);
      assert.deepEqual(lu(await appel('GET', `${S}/journal?journal=${branche!.id}`), portes.schemaJournalLu).lignes, []);
      refuse(await appel('PUT', `${S}/journaux/${branche!.id}/regle`, { regle: 'oui' }), 400, 'demande_invalide', 'regle');
      assert.notEqual(lu(await appel('PUT', `${S}/journaux/${branche!.id}/regle`, { regle: true }), portes.schemaJournalAnnexe).regle_le, null);
      assert.equal((await appel('GET', `${S}/journaux/999`)).statusCode, 404);
      assert.equal((await appel('GET', `${S}/journaux/abc`)).statusCode, 404);
      assert.deepEqual(lu(await appel('GET', '/orphelins'), portes.schemaOrphelinsLus).journaux.map((j) => j.origine), ['jamais-vue:b1:x']);
    });

    test('la vue de la table, et le média qu’elle cite : les octets du fichier, jamais une clé', async () => {
      const r = await appel('GET', `${S}/vue`);
      const { vue, pour } = lu(r, portes.schemaVueLue);
      assert.equal(pour, undefined, 'the GM reads what the table sees');
      assert.ok(vue.vue.genre === 'image' && vue.vue.media !== null);
      assert.ok(!r.body.includes('plan-du-quai') && !r.body.includes('pj.'));
      const jeton = (vue.vue as { media: string }).media;
      const m = await appel('GET', `${S}/vue/medias/${jeton}`);
      assert.equal(m.statusCode, 200);
      assert.deepEqual(m.rawPayload, w.plan);
      assert.deepEqual([m.headers['content-type'], m.headers['cache-control'], m.headers['x-content-type-options']], ['image/png', 'private, no-store', 'nosniff']);
      assert.equal((await appel('GET', `${S}/vue/medias/jinconnu`)).statusCode, 404);
      // Shown no more, served no more.
      lu(await jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'image', image: 'salle-des-machines' } } }), portes.schemaLotReponse);
      assert.equal((await appel('GET', `${S}/vue/medias/${jeton}`)).statusCode, 404);
    });

    test('la séance emportée : 423 sur tout ce qui la change, les lectures et la délégation restent ouvertes', async () => {
      w.emporter();
      const { version } = lu(await appel('GET', S), portes.schemaSeanceLue);
      refuse(await jouer({ sorte: 'table/fil:noter', donnees: { texte: 'x' } }), 423, 'seance_emportee');
      refuse(await appel('PUT', S, { titre: 'x', version_lue: version }), 423, 'seance_emportee');
      refuse(await appel('PUT', `${S}/scenes`, { version_lue: version, scenes: [] }), 423, 'seance_emportee');
      refuse(await appel('PUT', `${S}/elements`, { elements: [{ cle: 'x', genre: 'son', forme: 1, donnees: { son: 'alarme', favori: false } }] }), 423, 'seance_emportee');
      refuse(await appel('DELETE', S), 423, 'seance_emportee');
      assert.equal(lu(await appel('GET', S), portes.schemaSeanceLue).bail!.appareil, 'Tablette');
      assert.equal(lu(await appel('GET', `${S}/versions`), portes.schemaVersionsLues).bail, 'b1');
      assert.equal((await appel('PUT', `${S}/participants/pj.dorian-hale/confie`, { compteId: null })).statusCode, 204);
    });
  });
}

test('le dessin d’un outil suit le MJ en direct : l’écran de la table le lit, rien n’entre au journal', async () => {
  const w = await mondeTable();
  await w.ouvrir();
  w.ouvrirAux('membres');
  const mj = w.portes.session;
  const direct = (lieu: string, module = 'essai/plan', appel: Appel = mj) => appel('PUT', `${S}/direct`, { module, reglages: { lieu } });
  const vues = async () => Promise.all([mj('GET', `${S}/vue?role=affichage`), w.session('lea')('GET', `${S}/vue`)].map(async (r) => {
    const { vue } = lu(await r, portes.schemaVueLue).vue;
    return vue.genre === 'outil' ? (vue.donnees as { lieu: string }).lieu : vue.genre;
  }));
  // Nothing of it is on the screen: too late, or too early, and nothing is kept for later.
  assert.ok((await direct('pont')).statusCode < 300);
  await w.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'outil', module: 'essai/plan', reglages: { lieu: 'cale' } } } });
  assert.deepEqual(await vues(), ['cale', 'cale']);
  const avant = [(await mj('GET', `${S}/journal`)).body, (await mj('GET', `${S}/etats`)).body];
  assert.ok((await direct('pont')).statusCode < 300);
  assert.deepEqual(await vues(), ['pont', 'pont']);
  assert.ok((await direct('soute')).statusCode < 300);
  assert.ok((await direct('ailleurs', 'essai/autre')).statusCode < 300);
  assert.deepEqual(await vues(), ['soute', 'soute']);
  await direct('crypte');
  assert.deepEqual(await vues(), ['cale', 'cale'], 'not for the players: the place shown by a gesture');
  assert.deepEqual([(await mj('GET', `${S}/journal`)).body, (await mj('GET', `${S}/etats`)).body], avant);

  refuse(await mj('PUT', `${S}/direct`, { module: 'essai/plan', reglages: {}, texte: 'x' }), 400, 'demande_invalide');
  assert.equal((await mj('PUT', '/seances/inconnue/direct', { module: 'essai/plan', reglages: {} })).statusCode, 404);
  assert.equal((await direct('pont', 'essai/plan', w.session('lea'))).statusCode, 404);
  assert.equal((await mj('PUT', `${S}/direct`, { module: 'essai/plan', reglages: { lieu: 'x'.repeat(70_000) } })).statusCode, 413);
  await w.jouer({ sorte: 'table/fil:masquer' });
  assert.deepEqual(await vues(), ['rien', 'rien']);
  await w.app.close();
});

test('un portrait de fiche montre l’illustration de la fiche, et la fiche d’un autre univers n’existe pas', async () => {
  const w = await mondeTable();
  await w.ouvrir();
  const { creerFiche } = await import('../../services/fiches.js');
  const creer = (u: number, compte: number, titre: string): string => {
    const { id } = creerFiche(w.db, compte, u, { type: 'aventure', titre, sections: [] });
    return w.db.prepare('SELECT cle FROM fiches WHERE id = ?').pluck().get(id) as string;
  };
  const cle = creer(w.u, w.comptes.antor, 'Osric Tallow');
  w.db.prepare("UPDATE fiches SET illustration_fichier_id = (SELECT id FROM fichiers WHERE cle_origine = 'plan-du-quai') WHERE cle = ?").run(cle);
  await w.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'portrait', fiche: cle } } });
  const { vue } = lu(await w.portes.session('GET', `${S}/vue`), portes.schemaVueLue);
  assert.equal(vue.vue.genre, 'portrait');
  assert.deepEqual((await w.portes.session('GET', `${S}/vue/medias/${(vue.vue as { media: string }).media}`)).rawPayload, w.plan);
  const etrangere = creer(w.ailleurs, w.comptes.mira, 'Garrick Pell');
  refuse(await w.portes.session('POST', `${S}/commandes`, w.lot({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'portrait', fiche: etrangere } } })), 400, 'fiche_inconnue');
  await w.app.close();
});

test('sans outil de règles actif, la préparation se lit et la séance ne s’ouvre pas', async () => {
  const w = await mondeTable();
  await w.preparer();
  poserActivation(w.db, w.comptes.antor, { niveau: 'univers', id: w.u }, CLE_REGLES, false);
  for (const chemin of [`${S}/preparation`, `${S}/manques`, `${S}/jeu`, `${S}/versions`]) assert.equal((await w.portes.session('GET', chemin)).statusCode, 200, chemin);
  refuse(await w.portes.session('POST', `${S}/commandes`, w.lot({ sorte: 'table/socle:ouvrir' })), 409, 'fiche_illisible', 'pj.ilse-varn');
  await w.app.close();
});

test('une lecture n’écrit rien, et n’est jamais un POST', async () => {
  const w = await mondeTable();
  await w.ouvrir();
  await w.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'quai', mise_en_place: 'tout' } });
  const chemins = ROUTES_SEANCE.filter((r) => r.methode === 'GET' && !r.chemin.endsWith('/flux'))
    .map((r) => r.chemin.replace(':cle', SEANCE).replace(':fiche', encodeURIComponent(w.balise.cle))
      .replace(':journal', '1').replace(':jeton', 'x').replace(':artefact', 'tableau-de-course').replace('*', 'index.html'));
  assert.ok(chemins.length > 12);
  // The first use of a token stamps the token, which is not of the session.
  await w.portes.jeton('GET', '/seances');
  const avant = w.db.prepare('SELECT total_changes()').pluck().get();
  for (const chemin of chemins) for (const appel of [w.portes.session, w.portes.jeton]) await appel('GET', chemin);
  assert.equal(w.db.prepare('SELECT total_changes()').pluck().get(), avant);
  // The two POST of the session are writes: the commands of the play, and the lease a device takes.
  assert.deepEqual(ROUTES_SEANCE.filter((r) => (r.methode as string) === 'POST').map((r) => r.chemin), ['/seances/:cle/commandes', '/seances/:cle/bail']);
  await w.app.close();
});

describe('qui n’a pas le droit de voir n’apprend rien', () => {
  let w: Monde;
  before(async () => { w = await mondeTable(); await w.ouvrir(); await w.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'quai', mise_en_place: 'tout' } }); });
  after(() => w.app.close());

  /** Every route laid, with an address that would answer the GM. */
  const adresses = () => ROUTES_SEANCE.map((r) => [r.methode, r.chemin
    .replace(':cle', r.chemin.startsWith('/artefacts') ? 'tableau-de-course' : SEANCE).replace(':fiche', encodeURIComponent(w.balise.cle))
    .replace(':participant', 'pj.ilse-varn').replace(':element', 'ronde').replace(':journal', '1').replace(':jeton', 'x')
    .replace(':artefact', 'tableau-de-course').replace('*', 'index.html')] as const);
  /** The 404 of an address nobody laid, once its own words (method, path) are taken out. */
  const inconnue = async (appel: Appel): Promise<string> => (await appel('GET', '/adresse-que-personne-ne-pose')).body;

  test('outil fermé aux joueurs, MJ d’un autre univers, MJ en mode joueur : la même réponse qu’une adresse inconnue, partout', async () => {
    for (const appel of [w.session('lea'), w.session('mira'), w.session('antor', { joueur: true }), w.session('mira', { univers: w.ailleurs })]) {
      const attendu = await inconnue(appel);
      for (const [methode, chemin] of adresses()) {
        const r = await appel(methode, chemin, methode === 'GET' ? undefined : {});
        assert.deepEqual([r.statusCode, r.body], [404, attendu], `${methode} ${chemin}`);
      }
    }
    assert.equal((await w.app.inject({ method: 'GET', url: `/api/univers/${w.u}/outils/table/seance/seances` })).statusCode, 401, 'without a session');
  });

  test('séance ouverte aux membres : un joueur lit la vue, son journal et l’en-tête, et rien d’autre', async () => {
    w.ouvrirAux('membres');
    const lea = w.session('lea');
    const ouvertes = ['/seances', S, `${S}/jeu`, `${S}/journal`, `${S}/vue`];
    const attendu = await inconnue(lea);
    for (const [methode, chemin] of adresses()) {
      if (chemin.endsWith('/flux')) continue;
      const r = await lea(methode, chemin, methode === 'GET' ? undefined : {});
      if (methode === 'GET' && ouvertes.includes(chemin)) assert.equal(r.statusCode, 200, `${chemin} ${r.body}`);
      else assert.deepEqual([r.statusCode, r.body], [404, attendu], `${methode} ${chemin}`);
    }
    const jeu = lu(await lea('GET', `${S}/jeu`), portes.schemaJeuLu);
    assert.deepEqual([jeu.role, jeu.scenarios, jeu.seance.bail], ['joueur', [], null]);
    // The door of the commands is not open to players yet: a batch that would hold is not even judged.
    const lot = { geste: 'geste-de-lea', commandes: [{ sorte: 'essai/heros:vie', forme: 1, pour: 'x', donnees: { delta: 1 } }] };
    assert.equal((await lea('POST', `${S}/commandes`, lot)).statusCode, 404);
  });

  test('un joueur reçoit en plus ce qui est à lui, nommé par son identifiant public ; l’écran de la table et le MJ ne le reçoivent pas', async () => {
    w.ouvrirAux('membres');
    await w.jouer({ sorte: 'table/socle:episode_creer', donnees: { cle: 'c1', module: 'essai/duel', element: DUEL } });
    const lea = await w.session('lea')('GET', `${S}/vue`);
    const pid = w.db.prepare("SELECT pid FROM seance_participants WHERE cle = 'pj.ilse-varn'").pluck().get();
    assert.deepEqual(lu(lea, portes.schemaVueLue).pour, [{ module: 'essai/heros', qui: pid, donnees: { vie: 10 } }, { module: 'essai/duel', donnees: { tour: 0 } }]);
    for (const secret of ['pj.', 'entite:', 'episode:', DUEL, 'plan-du-quai', 'Vigiles']) assert.ok(!lea.body.includes(secret), secret);
    assert.deepEqual(lu(await w.session('teo')('GET', `${S}/vue`), portes.schemaVueLue).pour, [], 'who holds nobody');
    for (const appel of [w.session('lea'), w.portes.session, w.session('antor', { joueur: true })]) {
      assert.equal('pour' in lu(await appel('GET', `${S}/vue?role=affichage`), portes.schemaVueLue), false);
    }
    // A GM in player mode is a player: their account holds nobody.
    assert.deepEqual(lu(await w.session('antor', { joueur: true })('GET', `${S}/vue`), portes.schemaVueLue).pour, []);
  });

  test('une pièce qui nomme un espace est jetée entière, le reste arrive', async () => {
    w.ouvrirAux('membres');
    await w.jouer({ sorte: 'table/socle:participant_ajouter', donnees: { cle: 'garde.quai', genre: 'essai/figurant', nom: 'Un garde', portee: PORTEES_PARTICIPANT[0], source: null, amorce: { nombre: 1 } } });
    assert.equal((await w.portes.session('PUT', `${S}/participants/garde.quai/confie`, { compteId: w.comptes.lea })).statusCode, 204);
    const r = await w.session('lea')('GET', `${S}/vue`);
    assert.ok(lu(r, portes.schemaVueLue).pour!.every((x) => x.module !== 'essai/figurant'));
    assert.ok(!r.body.includes('entite:'));
  });

  test('le média montré se lit par un joueur alors que son fichier est réservé au MJ ; un autre fichier, jamais', async () => {
    w.ouvrirAux('membres');
    const lea = w.session('lea');
    await w.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'image', image: 'plan-du-quai' } } });
    const media = (lu(await lea('GET', `${S}/vue`), portes.schemaVueLue).vue.vue as { media: string }).media;
    assert.deepEqual((await lea('GET', `${S}/vue/medias/${media}`)).rawPayload, w.plan);
    for (const faux of ['plan-du-quai', 'salle-des-machines', '1', '__proto__']) assert.equal((await lea('GET', `${S}/vue/medias/${faux}`)).statusCode, 404, faux);
  });

  test('le journal d’un joueur : ses parts seules, ni entrée, ni rang, ni heure, ni filtre', async () => {
    w.ouvrirAux('participants');
    const r = await w.session('lea')('GET', `${S}/journal`);
    lu(r, portes.schemaJournalJoueur);
    for (const secret of ['"entree"', '"rang"', '"le"', 'srv.']) assert.ok(!r.body.includes(secret), secret);
    refuse(await w.session('lea')('GET', `${S}/journal?scene=quai`), 400, 'demande_invalide');
    assert.equal((await w.session('teo')('GET', S)).statusCode, 404, 'open to those who hold someone');
    assert.deepEqual(lu(await w.session('teo')('GET', '/seances'), portes.schemaSeancesLues).seances, []);
  });

  test('retiré de l’univers, un joueur ne lit plus rien dès la requête suivante', async () => {
    w.ouvrirAux('membres');
    assert.equal((await w.session('teo')('GET', `${S}/vue`)).statusCode, 200);
    w.db.prepare('DELETE FROM membres WHERE compte_id = ?').run(w.comptes.teo);
    assert.equal((await w.session('teo')('GET', `${S}/vue`)).statusCode, 404);
  });
});

test('un lot d’import ne s’écrit pas depuis l’écran ; une faute d’un module rend 500 sans dire laquelle', async () => {
  const w = await mondeTable();
  await w.ouvrir();
  refuse(await w.portes.session('PUT', `${S}/elements?lot=1`, { elements: [{ cle: 'x', genre: 'son', forme: 1, donnees: { son: 'alarme', favori: false } }] }), 400, 'lot_invalide', 'lot');
  await w.jouer({ sorte: 'table/socle:episode_creer', donnees: { cle: 'c1', module: 'essai/duel', element: DUEL } });
  // A state its module would never lay: the module fails on it, which is neither a refusal nor something to tell.
  w.db.prepare("UPDATE seance_etats SET etat = '{\"tour\":0}' WHERE espace = 'episode:c1'").run();
  const r = await w.portes.session('POST', `${S}/commandes`, w.lot({ sorte: 'essai/duel:regler', espace: 'episode:c1', donnees: { coup: 'c-x', sur: 'pj.ilse-varn' } }));
  assert.equal(r.statusCode, 500, r.body);
  assert.ok(!r.body.includes('essai/duel') && !r.body.includes('coups'));
  await w.app.close();
});
