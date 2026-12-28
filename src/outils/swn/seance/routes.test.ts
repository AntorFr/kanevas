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
