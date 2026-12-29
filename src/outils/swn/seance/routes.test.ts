import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { fichierExemple, fichierSysteme, mondeCatalogues } = await import('../monde-catalogues-seance.js');

type Monde = Awaited<ReturnType<typeof mondeCatalogues>>;
type Reponse = Awaited<ReturnType<Monde['session']>>;
const ok = (r: Reponse): any => {
  assert.equal(r.statusCode, 200, r.body);
  return r.json();
};
/** Les deux portes sur la même adresse : la session du MJ, et un jeton de lecture qui porte l'outil. */
const portes = (m: Monde) => {
  const lecture = m.jeton('antor', 'lecture');
  return [
    ['session', (chemin: string) => m.session('antor', 'GET', chemin)],
    ['jeton', (chemin: string) => m.parJeton(lecture, 'GET', chemin)],
  ] as const;
};
async function rempli() {
  const m = await mondeCatalogues();
  const ecriture = m.jeton('antor', 'ecriture');
  ok(await m.equiper());
  const r = ok(await m.parJeton(ecriture, 'PUT', '/catalogue?niveau=univers', fichierExemple()));
  assert.deepEqual(r.refus, []);
  return { ...m, ecriture };
}

test('un lot importé deux fois par jeton ne change rien, aux deux niveaux ; le jeton relit chaque niveau', async () => {
  const m = await mondeCatalogues();
  const t = m.jeton('antor', 'ecriture');
  ok(await m.equiper());
  for (const [niveau, fichier] of [['systeme', fichierSysteme()], ['univers', fichierExemple()]] as const) {
    const lire = async () => ok(await m.parJeton(t, 'GET', `/catalogue?niveau=${niveau}`));
    const n = [fichier.profils.length, fichier.vaisseaux_combat.length];
    const compte = (r: any, champ: string) => [r.natures.profils[champ], r.natures.vaisseaux_combat[champ]];
    const un = ok(await m.parJeton(t, 'PUT', `/catalogue?niveau=${niveau}`, fichier));
    assert.deepEqual([compte(un, 'ajoutes'), un.refusTotal, un.versionCatalogue], [n, 0, fichier.version], niveau);
    const avant = await lire();
    const deux = ok(await m.parJeton(t, 'PUT', `/catalogue?niveau=${niveau}`, { ...fichier, version: 'autre' }));
    assert.deepEqual([compte(deux, 'inchanges'), compte(deux, 'modifies'), deux.versionCatalogue], [n, [0, 0], fichier.version], niveau);
    assert.deepEqual(await lire(), avant, niveau);
  }
  const systeme = ok(await m.parJeton(t, 'GET', '/catalogue?niveau=systeme'));
  assert.deepEqual(systeme.elements.map((e: any) => [e.nature, e.cle, e.origine]), [['profils', 'rodeur', 'systeme'], ['vaisseaux_combat', 'vedette', 'systeme']]);
  const univers = ok(await m.parJeton(t, 'GET', '/catalogue?nature=profils'));
  assert.deepEqual(univers.elements.map((e: any) => [e.cle, e.origine]), [['gardes-du-relais', 'univers'], ['rhea-maddox', 'univers'], ['rodeur', 'systeme']]);
  assert.deepEqual(univers, ok(await m.session('antor', 'GET', '/catalogue/gestion?nature=profils')), 'la même lecture que l’écran');
});

test('un profil se lit écrit et déplié, par les deux portes : les dés de ses armes viennent de l’équipement', async () => {
  const m = await rempli();
  for (const [nom, lire] of portes(m)) {
    const p = ok(await lire('/profils/gardes-du-relais'));
    assert.deepEqual([p.cle, p.nom, p.version, p.origine, p.masque, p.faute], ['gardes-du-relais', 'Gardes du relais', 1, 'univers', false, null], nom);
    assert.equal(p.donnees.actions[0].degats, undefined, 'écrit : l’arme seule');
    assert.deepEqual([p.resolu.actions.fusil.degats, p.resolu.actions.fusil.fois, p.resolu.manques], ['1d10', 1, []], nom);
    assert.equal((await lire('/profils/personne')).statusCode, 404);
  }
});

test('la carte d’une séance se lit par les deux portes, la même', async () => {
  const m = await rempli();
  const [parSession, parJeton] = portes(m).map(([, lire]) => lire) as [(c: string) => Promise<Reponse>, (c: string) => Promise<Reponse>];
  const carte = ok(await parJeton('/carte'));
  assert.ok(carte.galaxies[0].systemes.length > 0);
  assert.deepEqual(carte, ok(await parSession('/carte')));
  assert.equal((await m.parJeton(m.jeton('antor', 'lecture', ['table/seance']), 'GET', '/carte')).statusCode, 401, 'un jeton sans cet outil ne la lit pas');
});

test('un profil hérite d’un profil du système : la lecture le déplie', async () => {
  const m = await rempli();
  ok(await m.parJeton(m.ecriture, 'PUT', '/catalogue?niveau=systeme', fichierSysteme()));
  ok(await m.parJeton(m.ecriture, 'PUT', '/catalogue', { catalogue: 'swn/seance', version: 'h', profils: [{ cle: 'rodeur-alpha', nom: 'Rôdeur alpha', donnees: { v: 1, espece: 'creature', base: 'rodeur', dv: 5 } }] }));
  const p = ok(await m.session('antor', 'GET', '/profils/rodeur-alpha'));
  assert.deepEqual([p.donnees.ca, p.resolu.ca, p.resolu.dv], [undefined, 13, 5]);
});

test('une fiche de combat se lit résolue : saisie, puis calculée depuis sa conception', async () => {
  const m = await rempli();
  ok(await m.parJeton(m.ecriture, 'PUT', '/catalogue', { catalogue: 'swn/seance', version: 'c', vaisseaux_combat: [
    { cle: 'orak', nom: 'Vent d’Orak', donnees: { v: 1, coque: { source: 'conception', conception: m.orak }, equipage: { genre: 'joueurs' } } },
    { cle: 'sans', nom: 'Sans conception', donnees: { v: 1, coque: { source: 'conception', conception: 'nulle-part' }, equipage: { genre: 'joueurs' } } },
  ] }));
  for (const [nom, lire] of portes(m)) {
    const mante = ok(await lire('/vaisseaux_combat/la-mante'));
    assert.deepEqual([mante.combat.origine, mante.combat.pv, mante.combat.ca, mante.manques], ['saisie', 25, 14, []], nom);
    const orak = ok(await lire('/vaisseaux_combat/orak'));
    assert.deepEqual([orak.combat.origine, orak.combat.conception, orak.donnees.coque.pv], ['conception', m.orak, undefined], nom);
    assert.ok(orak.combat.pv > 0);
    const sans = ok(await lire('/vaisseaux_combat/sans'));
    assert.deepEqual([sans.combat, sans.manques], [null, [{ quoi: 'conception_introuvable', cle: 'nulle-part' }]], nom);
    assert.equal((await lire('/vaisseaux_combat/aucune')).statusCode, 404);
  }
});

test('ce qui est lié à une fiche de lore : la sienne, puis ceux qui s’y rattachent, par sa clé comme par son numéro', async () => {
  const m = await rempli();
  for (const [nom, lire] of portes(m)) {
    for (const ref of ['relais-kestrel', String(m.fiches.relais)]) {
      const p = ok(await lire(`/fiches/${ref}/profils`));
      assert.deepEqual([p.fiche, p.rattaches.map((x: any) => x.cle)], [null, ['gardes-du-relais', 'rhea-maddox']], nom);
      const c = ok(await lire(`/fiches/${ref}/vaisseaux_combat`));
      assert.deepEqual([c.fiche, c.rattaches.map((x: any) => x.cle)], [null, ['la-mante']], nom);
    }
    assert.equal(ok(await lire('/fiches/rhea-maddox/profils')).fiche.cle, 'rhea-maddox');
    assert.equal(ok(await lire('/fiches/la-mante/vaisseaux_combat')).fiche.combat.pv, 25);
    for (const nature of ['profils', 'vaisseaux_combat']) assert.equal((await lire(`/fiches/fiche-inconnue/${nature}`)).statusCode, 404);
  }
});

test('ranger par jeton : masquer sur la version lue, retirer ce qui vient du système, jamais ce que l’univers a écrit', async () => {
  const m = await rempli();
  ok(await m.parJeton(m.ecriture, 'PUT', '/catalogue?niveau=systeme', fichierSysteme()));
  const masque = (version: number, valeur = true) => m.parJeton(m.ecriture, 'PUT', '/catalogue/profils/rhea-maddox/masque', { masque: valeur, version });
  assert.deepEqual([ok(await masque(1)).masque, ok(await m.session('antor', 'GET', '/profils/rhea-maddox')).masque], [true, true]);
  const perime = await masque(1, false);
  assert.deepEqual([perime.statusCode, perime.json().code], [409, 'donnee_modifiee']);

  const retrait = (cle: string, retire: unknown) => m.parJeton(m.ecriture, 'PUT', `/catalogue/vaisseaux_combat/${cle}/retrait`, { retire });
  assert.deepEqual(ok(await retrait('vedette', true)), { retire: true });
  assert.equal((await m.session('antor', 'GET', '/vaisseaux_combat/vedette')).statusCode, 404);
  assert.deepEqual(ok(await retrait('vedette', false)), { retire: false });
  ok(await m.session('antor', 'GET', '/vaisseaux_combat/vedette'));
  const refus = await retrait('la-mante', true);
  assert.deepEqual([refus.statusCode, refus.json().code], [400, 'element_remplace']);
  assert.equal((await retrait('vedette', 'oui')).statusCode, 400);
});

test('un jeton de lecture n’écrit rien ; un jeton d’un autre outil n’ouvre rien ; sans jeton non plus', async () => {
  const m = await rempli();
  const lecture = m.jeton('antor', 'lecture');
  for (const [chemin, corps] of [
    ['/catalogue', fichierExemple('x')], ['/catalogue/profils/rhea-maddox/masque', { masque: true, version: 1 }], ['/catalogue/profils/rhea-maddox/retrait', { retire: true }],
  ] as const) {
    const r = await m.parJeton(lecture, 'PUT', chemin, corps);
    assert.deepEqual([r.statusCode, r.json().code], [403, 'lecture_seule'], chemin);
  }
  const autre = m.jeton('antor', 'ecriture', ['swn/personnages']);
  for (const t of [autre, 'kvs_rien']) {
    for (const chemin of ['/profils/rhea-maddox', '/vaisseaux_combat/la-mante', '/fiches/rhea-maddox/profils', '/catalogue']) {
      assert.equal((await m.parJeton(t, 'GET', chemin)).statusCode, 401, chemin);
    }
    assert.equal((await m.parJeton(t, 'PUT', '/catalogue/profils/rhea-maddox/retrait', { retire: true })).statusCode, 401);
  }
});

const LECTURES = ['/profils/rhea-maddox', '/vaisseaux_combat/la-mante', '/fiches/rhea-maddox/profils', '/fiches/relais-kestrel/vaisseaux_combat'];

test('l’outil est caché aux joueurs : une joueuse, un MJ redevenu joueur et un outil éteint reçoivent la réponse d’une adresse inconnue', async () => {
  const m = await rempli();
  const inconnue = await m.session('lea', 'GET', '/nulle-part/ici');
  for (const chemin of LECTURES) {
    const r = await m.session('lea', 'GET', chemin);
    assert.deepEqual([r.statusCode, r.body], [inconnue.statusCode, inconnue.body], chemin);
  }
  // Seul un MJ reçoit un jeton d'outil : ce qu'il ouvre suit le rôle du moment.
  const ancien = m.jetonDAncienMJ();
  for (const chemin of [...LECTURES, '/catalogue']) assert.equal((await m.parJeton(ancien, 'GET', chemin)).statusCode, 404, chemin);
  const lecture = m.jeton('antor', 'lecture');
  m.eteindre();
  for (const chemin of LECTURES) {
    assert.equal((await m.session('antor', 'GET', chemin)).body, inconnue.body, chemin);
    assert.equal((await m.parJeton(lecture, 'GET', chemin)).statusCode, 404, chemin);
  }
  ok(await m.parJeton(lecture, 'GET', '/catalogue'));
});

test('même si le MJ ouvre l’outil aux joueurs, aucun chiffre ne leur arrive par ces portes', async () => {
  const m = await rempli();
  m.montrerAuxJoueurs();
  const t = m.jetonDAncienMJ();
  for (const lire of [(c: string) => m.session('lea', 'GET', c), (c: string) => m.parJeton(t, 'GET', c)]) {
    assert.equal((await lire('/profils/rhea-maddox')).statusCode, 404);
    assert.equal((await lire('/vaisseaux_combat/la-mante')).statusCode, 404);
    assert.deepEqual(ok(await lire('/fiches/rhea-maddox/profils')), { fiche: { cle: 'rhea-maddox', nom: 'Rhea Maddox', resume: 'Celle qui tient le relais ; 4 DV' }, rattaches: [] });
    assert.deepEqual(ok(await lire('/fiches/relais-kestrel/vaisseaux_combat')), { fiche: null, rattaches: [] });
    assert.equal((await lire('/fiches/la-mante/vaisseaux_combat')).statusCode, 404, 'une fiche qu’elle ne lit pas');
  }
  assert.equal((await m.parJeton(t, 'GET', '/catalogue')).statusCode, 404, 'le catalogue entier reste au MJ');
});

test('un niveau, une nature ou un paramètre répété mal dits sont refusés avec leur nom', async () => {
  const m = await rempli();
  for (const [q, champ] of [['niveau=galaxie', 'niveau'], ['nature=licornes', 'nature'], ['nature=profils&nature=profils', 'nature']] as const) {
    const r = await m.parJeton(m.ecriture, 'GET', `/catalogue?${q}`);
    assert.deepEqual([r.statusCode, r.json().champ], [400, champ], q);
  }
});

// ───────────────────────────────────────────────────────────── supprimer, revenir à l'original

const { SEANCE_EXEMPLE } = await import('./exemples/seance-exemple.js');
const { poserElements } = await import('../../../services/table/elements.js');
const { poserParticipants, poserSeance } = await import('../../../services/table/seances.js');

const element = (m: Monde, nature: string, cle: string) => async () => (await m.session('antor', 'GET', `/catalogue/gestion?nature=${nature}`)).json().elements.find((e: any) => e.cle === cle);
/** Une séance qui joue la rencontre de l'exemple, l'accrochage, et où Rhea Maddox est attendue. */
function seancePreparee(m: Monde, cle: string, titre: string): void {
  poserSeance(m.db, m.mj, m.u, cle, { titre });
  const elements = SEANCE_EXEMPLE.paquet.elements.filter((e) => ['swn/rencontre', 'swn/engagement'].includes(e.genre)).map(({ cle: c, genre, forme, donnees }) => ({ cle: c, genre, forme, donnees }));
  poserElements(m.db, m.mj, m.u, { seance: cle }, { elements });
  const { version } = m.db.prepare('SELECT version FROM seance_seances WHERE cle = ?').get(cle) as { version: number };
  poserParticipants(m.db, m.mj, m.u, cle, { version_lue: version, participants: [{ genre: 'swn/pnj', source: 'rhea-maddox', nom: 'Rhea Maddox' }, { genre: 'swn/vaisseau', source: 'la-mante', nom: 'La Mante' }] });
}
/** Les deux portes qui écrivent, sur les mêmes adresses. */
const plumes = (m: Monde & { ecriture: string }) => [
  ['session', (method: 'GET' | 'PUT' | 'DELETE', chemin: string, corps?: object) => m.session('antor', method, chemin, corps)],
  ['jeton', (method: 'GET' | 'PUT' | 'DELETE', chemin: string, corps?: object) => m.parJeton(m.ecriture, method, chemin, corps)],
] as const;

test('supprimer un élément de l’univers, par les deux portes : sur la version lue, et il n’en reste rien', async () => {
  for (const [nature, cle] of [['profils', 'gardes-du-relais'], ['vaisseaux_combat', 'le-butor']] as const) {
    for (const i of [0, 1]) {
      const m = await rempli();
      const [porte, appeler] = plumes(m)[i]!;
      const lu = element(m, nature, cle);
      const adresse = `/catalogue/${nature}/${cle}`;
      assert.deepEqual(ok(await appeler('GET', `${adresse}/usages`)), { seances: [], profils: [] }, porte);
      const perime = await appeler('DELETE', `${adresse}?version=9`);
      assert.deepEqual([perime.statusCode, perime.json().code], [409, 'donnee_modifiee'], porte);
      for (const q of ['', '?version=un', '?version=0']) assert.deepEqual([(await appeler('DELETE', adresse + q)).statusCode, (await appeler('DELETE', adresse + q)).json().champ], [400, 'version'], q);
      assert.ok(await lu(), 'rien n’est parti');
      assert.deepEqual(ok(await appeler('DELETE', `${adresse}?version=1`)), { supprime: true }, porte);
      assert.equal(await lu(), undefined);
      assert.equal((await appeler('DELETE', `${adresse}?version=1`)).statusCode, 404);
      assert.equal((await appeler('GET', `${adresse}/usages`)).statusCode, 404);
    }
  }
});

test('revenir à l’original : la version de l’univers s’efface, celle du système revient, même masquée ou retirée avant', async () => {
  for (const [nature, cle] of [['profils', 'rodeur'], ['vaisseaux_combat', 'vedette']] as const) {
    for (const i of [0, 1]) {
      const m = await rempli();
      const [porte, appeler] = plumes(m)[i]!;
      const systeme = fichierSysteme();
      ok(await m.parJeton(m.ecriture, 'PUT', '/catalogue?niveau=systeme', systeme));
      const adresse = `/catalogue/${nature}/${cle}`;
      const lu = element(m, nature, cle);
      const original = await lu();
      const dejaLa = await appeler('PUT', `${adresse}/original`, { version: 1 });
      assert.deepEqual([dejaLa.statusCode, dejaLa.json().code], [400, 'element_systeme'], porte);
      const pasLa = await appeler('DELETE', `${adresse}?version=1`);
      assert.deepEqual([pasLa.statusCode, pasLa.json().code], [400, 'element_systeme'], porte);

      // Retiré, puis remplacé par un import : l'original ne doit pas revenir retiré.
      ok(await m.parJeton(m.ecriture, 'PUT', `${adresse}/retrait`, { retire: true }));
      ok(await m.parJeton(m.ecriture, 'PUT', '/catalogue', { catalogue: 'swn/seance', version: 'r', [nature]: [{ ...(systeme[nature] as { cle: string }[])[0]!, nom: 'Le nôtre' }] }));
      ok(await m.parJeton(m.ecriture, 'PUT', `${adresse}/masque`, { masque: true, version: 1 }));
      const nôtre = await lu();
      assert.deepEqual([nôtre.nom, nôtre.origine, nôtre.masque, nôtre.version], ['Le nôtre', 'remplace', true, 2]);
      const refus = await appeler('DELETE', `${adresse}?version=2`);
      assert.deepEqual([refus.statusCode, refus.json().code], [400, 'element_remplace'], porte);
      assert.deepEqual([(await appeler('PUT', `${adresse}/original`, { version: 1 })).json().code], ['donnee_modifiee']);
      assert.deepEqual(ok(await appeler('PUT', `${adresse}/original`, { version: 2 })), { original: true }, porte);
      assert.deepEqual(await lu(), original);
    }
    const m = await rempli();
    const seul = await m.session('antor', 'PUT', '/catalogue/profils/rhea-maddox/original', { version: 1 });
    assert.deepEqual([seul.statusCode, seul.json().code], [400, 'sans_original']);
  }
});

test('ce qui s’en sert est dit, et rien ne s’efface sans confirmation ; une séance close ne compte pas', async () => {
  const m = await rempli();
  ok(await m.parJeton(m.ecriture, 'PUT', '/catalogue', { catalogue: 'swn/seance', version: 'h', profils: [
    { cle: 'sergent', nom: 'Sergent', donnees: { v: 1, espece: 'humain', base: 'gardes-du-relais', dv: 2 } },
    { cle: 'capitaine', nom: 'Capitaine', donnees: { v: 1, espece: 'humain', base: 'sergent', dv: 3 } },
    { cle: 'sirene', nom: 'Sirène', donnees: { v: 1, espece: 'robot', dv: 1, ca: 10, attaque: 0, sauvegarde: 15, actions: [
      { cle: 'alarme', nom: 'Alarme', t: 'pouvoir', cible: 'soi', effets: [{ t: 'invocation', profil: 'gardes-du-relais', nombre: 2 }] }] } },
  ] }));
  seancePreparee(m, 'soir-un', 'Le quai 9');
  seancePreparee(m, 'soir-zero', 'Une vieille soirée');
  m.db.prepare("UPDATE seance_seances SET statut = 'close' WHERE cle = 'soir-zero'").run();
  poserSeance(m.db, m.mj, m.u, 'soir-deux', { titre: 'La relève' });
  poserElements(m.db, m.mj, m.u, { seance: 'soir-deux' }, { elements: [{ cle: 'ronde', genre: 'swn/rencontre', forme: 1, donnees: { titre: 'La ronde', lignes: [{ cle: 'c', profil: 'capitaine', camp: 'ennemi', vue: 'portrait' }] } }] });
  m.db.prepare("UPDATE seance_seances SET statut = 'ouverte' WHERE cle = 'soir-deux'").run();

  const usages = async (nature: string, cle: string) => ok(await m.session('antor', 'GET', `/catalogue/${nature}/${cle}/usages`));
  assert.deepEqual(await usages('profils', 'gardes-du-relais'), {
    seances: [
      { cle: 'soir-deux', titre: 'La relève', statut: 'ouverte', ou: ['combat au sol « La ronde », par « Capitaine »'] },
      { cle: 'soir-un', titre: 'Le quai 9', statut: 'preparee', ou: ['combat au sol « Embuscade au relais »'] },
    ],
    profils: [{ cle: 'sergent', nom: 'Sergent', lien: 'herite' }, { cle: 'sirene', nom: 'Sirène', lien: 'appelle' }],
  });
  assert.deepEqual((await usages('profils', 'rhea-maddox')).seances, [{ cle: 'soir-un', titre: 'Le quai 9', statut: 'preparee', ou: ['combat au sol « Embuscade au relais »', 'participant « Rhea Maddox »'] }]);
  assert.deepEqual((await usages('vaisseaux_combat', 'la-mante')).seances[0].ou, ['combat spatial « Accrochage dans le sillage »', 'participant « La Mante »']);
  assert.deepEqual(await usages('vaisseaux_combat', 'le-butor'), { seances: [], profils: [] });

  const adresse = '/catalogue/vaisseaux_combat/la-mante?version=1';
  const refus = await m.parJeton(m.ecriture, 'DELETE', adresse);
  assert.deepEqual([refus.statusCode, refus.json().code], [409, 'element_utilise']);
  assert.match(refus.json().message, /« Le quai 9 » \(combat spatial « Accrochage dans le sillage »/);
  assert.equal((await m.session('antor', 'DELETE', `${adresse}&confirme=non`)).statusCode, 409);
  assert.ok(await element(m, 'vaisseaux_combat', 'la-mante')());
  ok(await m.session('antor', 'DELETE', `${adresse}&confirme=true`));
  assert.equal(await element(m, 'vaisseaux_combat', 'la-mante')(), undefined);
});

test('une course compte aussi, par la fiche de combat de ses concurrents', async () => {
  const m = await rempli();
  const course = SEANCE_EXEMPLE.paquet.elements.find((e) => e.genre === 'swn/course')!;
  const donnees = structuredClone(course.donnees) as { titre: string; concurrents: { source: object }[] };
  donnees.concurrents[0]!.source = { combat: 'le-butor' };
  poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'La course' });
  poserElements(m.db, m.mj, m.u, { seance: 'soir' }, { elements: [{ cle: course.cle, genre: course.genre, forme: course.forme, donnees }] });
  const u = ok(await m.session('antor', 'GET', '/catalogue/vaisseaux_combat/le-butor/usages'));
  assert.deepEqual(u.seances.map((s: any) => s.ou), [[`course « ${donnees.titre} »`]]);
});

test('effacer reste au MJ et à un jeton qui écrit ; une nature inconnue est refusée ; outil éteint, le rangement répond', async () => {
  const m = await rempli();
  const adresse = '/catalogue/profils/rhea-maddox';
  const lecture = m.jeton('antor', 'lecture');
  for (const [method, chemin, corps] of [['DELETE', `${adresse}?version=1`, undefined], ['PUT', `${adresse}/original`, { version: 1 }]] as const) {
    const r = await m.parJeton(lecture, method, chemin, corps);
    assert.deepEqual([r.statusCode, r.json().code], [403, 'lecture_seule']);
    assert.equal((await m.session('lea', method, chemin, corps)).statusCode, 404);
    assert.equal((await m.session('antor', method, `${chemin}${chemin.includes('?') ? '&' : '?'}mode=joueur`, corps)).statusCode, 403);
    assert.equal((await m.parJeton(m.jeton('antor', 'ecriture', ['swn/personnages']), method, chemin, corps)).statusCode, 401);
  }
  ok(await m.parJeton(lecture, 'GET', `${adresse}/usages`));
  assert.equal((await m.session('lea', 'GET', `${adresse}/usages`)).statusCode, 404);
  const inconnue = await m.session('antor', 'DELETE', '/catalogue/licornes/rhea-maddox?version=1');
  assert.deepEqual([inconnue.statusCode, inconnue.json().champ], [400, 'nature']);
  assert.ok(await element(m, 'profils', 'rhea-maddox')());
  m.eteindre();
  ok(await m.parJeton(m.ecriture, 'DELETE', `${adresse}?version=1`));
});
