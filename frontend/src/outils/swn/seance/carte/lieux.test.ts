import assert from 'node:assert/strict';
import { test } from 'node:test';

// Les lieux de la carte de séance, sur la galaxie inventée : ce que l'on cherche, ce que dit la fiche, ce que touche un doigt.
import { chargerModule } from '../../../../../../src/wasm/charger';
import type { CoeurCarte } from '../../../../../../src/outils/swn/carte/coeur';
import { CARTE_EXEMPLE, MOTS_CACHES } from '../../../../../../src/outils/swn/carte/exemples/carte-exemple';
import { lecteurCarte } from '../../../../../../src/outils/swn/carte/lecteur';
import { chercherLieux, cleEtoile, cleGalaxie, cleInterieure, ficheLieu, lireCle, lireLieu, mondeCarte, viser } from './lieux';

const coeur = await chargerModule<CoeurCarte>('coeur');
const galaxie = CARTE_EXEMPLE.galaxies[0]!;
const [LM, LJ] = [lecteurCarte(coeur, galaxie, 'mj')!, lecteurCarte(coeur, galaxie, 'joueur')!];
const mj = mondeCarte(LM, LJ), joueurs = mondeCarte(LJ, LJ);
const K = { q: 0, r: 0 };
const noms = (l: readonly { nom: string }[]) => l.map((x) => x.nom);

test('une clé de lieu se relit, un signe deux-points ou une barre dans la clé compris', () => {
  assert.deepEqual(lireCle(cleInterieure('astre', { q: -4, r: 12 }, 'a/b:c')), { sorte: 'astre', cle: 'a/b:c', dans: { q: -4, r: 12 } });
  assert.deepEqual(lireCle(cleGalaxie('systeme', '3,4')), { sorte: 'systeme', cle: '3,4', dans: null });
  assert.deepEqual(lireCle(cleEtoile({ q: 1, r: -2 })), { sorte: 'etoile', cle: '', dans: { q: 1, r: -2 } });
});

test('la recherche trouve tous les lieux, sans accent ni majuscule ; le début du nom passe devant, puis les systèmes', () => {
  assert.deepEqual(noms(chercherLieux(mj.lieux(), '').lieux), ['Almadine', 'Corvanne', 'Kestrel', 'La Nasse', 'Le Phare éteint', 'Le Puits', 'Ondre', 'Veyre']);
  assert.deepEqual(noms(chercherLieux(mj.lieux(), 'KEST').lieux), ['Kestrel', 'Relais Kestrel']);
  assert.deepEqual(noms(chercherLieux(mj.lieux(), 'epaves').lieux), ['Les Épaves']);
  assert.deepEqual(noms(chercherLieux(mj.lieux(), 'ambre').lieux), ['Port-Ambre']);
  assert.deepEqual(noms(chercherLieux(mj.lieux(), 'ligue').lieux), ['Ligue des quais']);
  assert.equal(chercherLieux(mj.lieux(), 'relais').lieux[0]!.ou, 'Ombrelle · système Kestrel');
});

test('un nom mal écrit : les plus proches, et rien quand rien ne ressemble', () => {
  const r = chercherLieux(mj.lieux(), 'almadyne');
  assert.deepEqual([r.trouves, r.proches, noms(r.lieux)], [0, true, ['Almadine']]);
  assert.deepEqual(chercherLieux(mj.lieux(), 'zzzzzzzz'), { lieux: [], trouves: 0, proches: true });
  assert.deepEqual(noms(chercherLieux(mj.lieux(), 'qx').lieux), []);
});

test('la fiche d’un système : ce que tous lisent, ce qui est au MJ, ce qu’il contient, les durées de ses routes', () => {
  const f = ficheLieu(mj, 'systeme:kestrel')!;
  assert.deepEqual([f.lieu.genre, f.lieu.ou, f.lieu.mj, f.entrer], ['Système', 'Ligue des quais', false, K]);
  assert.deepEqual(f.textes, ['Un système de passage : on y fait le plein, et l’on n’y reste pas.']);
  assert.deepEqual(f.textesMj, ['Une étoile tranquille.']);
  assert.deepEqual(noms(f.autour).sort(), ['Balise morte', 'Baudry', 'Braise', 'Cache de La Mante', 'Les Épaves', 'Long-Cours', 'Ombrelle']);
  assert.deepEqual(f.routes.map((r) => [r.vers.nom, r.longueur, r.mot, r.jours.join(' '), r.mj]), [
    ['Almadine', 5, 'publique', '6 j 3,5 j 2,7 j', false], ['Veyre', 4, 'publique', '5 j 3 j 2,3 j', false],
    ['Corvanne', 7, 'pirate', '8 j 4,5 j 3,3 j', false], ['Ondre', 6, 'sans type', '7 j 4 j 3 j', false], ['La Nasse', 6, 'privée', '7 j 4 j 3 j', true],
  ]);
});

test('le texte d’une fiche que les joueurs ne lisent pas est au MJ ; une lune et une station sont autour de leur planète', () => {
  const o = ficheLieu(mj, cleInterieure('astre', K, 'ombrelle'))!;
  assert.deepEqual([o.textes.length, o.textesMj.length, noms(o.autour), o.entrer], [1, 1, ['Petite Ombrelle', 'Relais Kestrel', 'Port-Ambre'], null]);
  assert.match(o.textesMj[0]!, /créancier/u);
  const r = ficheLieu(mj, cleInterieure('element', K, 'relais-kestrel'))!;
  assert.deepEqual([r.textes, r.textesMj, r.lieu.mj], [['Un quai, un bar, une balise.'], ['La balise est coupée de la passerelle, à la main.'], false]);
  const c = ficheLieu(mj, cleInterieure('element', K, 'cache-mante'))!;
  assert.deepEqual([c.lieu.mj, c.textes, c.textesMj], [true, [], ['Deux hangars dans la glace.']]);
  assert.deepEqual(ficheLieu(mj, cleInterieure('astre', K, 'braise'))!.textesMj, []);
});

test('zone, route, étoile sans nom : leur fiche dit ce qu’elles touchent', () => {
  assert.deepEqual(noms(ficheLieu(mj, 'zone:ligue-des-quais')!.autour), ['Almadine', 'Corvanne', 'Kestrel', 'La Nasse', 'Ondre', 'Veyre']);
  const r = ficheLieu(mj, 'route:6')!;
  assert.deepEqual([r.lieu.nom, r.lieu.ou, r.lieu.mj, noms(r.autour), r.routes.length], ['Kestrel – La Nasse', 'privée · 6 cases', true, ['Kestrel', 'La Nasse'], 1]);
  const [q, rr] = LM.blocs({ bx: 0, by: 0 }, { bx: 0, by: 0 })!.blocs[0]!.generes[0]!;
  const e = ficheLieu(mj, cleEtoile({ q, r: rr }))!;
  assert.deepEqual([e.lieu.nom, e.entrer, e.autour.length, e.autour.some((l) => l.nom === 'Kestrel'), e.textes.length + e.textesMj.length], ['Étoile sans nom', { q, r: rr }, 4, true, 0]);
});

test('au niveau des joueurs, aucun mot caché : ni lieu, ni recherche, ni fiche', () => {
  const tout = JSON.stringify([joueurs.lieux(), joueurs.lieux().map((l) => ficheLieu(joueurs, l.cle))]);
  for (const mot of MOTS_CACHES) assert.ok(!tout.includes(mot), mot);
  assert.ok(joueurs.lieux().every((l) => !l.mj));
  for (const cle of ['systeme:la-nasse', 'zone:marche-noire', 'route:6', cleInterieure('element', K, 'cache-mante'), cleInterieure('astre', { q: 3, r: -6 }, 'nasse-a')]) {
    assert.ok(lireLieu(mj, cle), cle);
    assert.equal(lireLieu(joueurs, cle), null, cle);
  }
  assert.deepEqual(chercherLieux(joueurs.lieux(), 'nasse').trouves, 0);
});

test('la carte fermée aux joueurs : tout le texte est au MJ', () => {
  const f = ficheLieu(mondeCarte(LM, null), 'systeme:kestrel')!;
  assert.deepEqual([f.textes, f.textesMj.length], [[], 2]);
});

test('aucun lieu lu ne porte le droit d’écrire', () => {
  assert.ok(LM.interieur(0, 0)!.peutEcrire);
  assert.deepEqual([mj.interieur(K)!.peutEcrire, mj.interieur(K)!.versionSysteme], [undefined, undefined]);
});

test('le doigt : le plus proche, à 30 px au plus ; deux lieux confondus se choisissent ; une étoile sans nom s’efface', () => {
  const p = (cle: string, x: number, y = 0, nomme = true) => ({ cle, x, y, nomme });
  assert.deepEqual(viser([p('a', 0), p('b', 40)], 12, 0), ['a']);
  assert.deepEqual(viser([p('a', 0), p('b', 20)], 9, 0), ['a', 'b']);
  assert.deepEqual(viser([p('a', 0)], 31, 0), []);
  assert.deepEqual(viser([p('a', 0), p('e', 12, 0, false)], 5, 0), ['a']);
  assert.deepEqual(viser([p('a', 28), p('e', 0, 0, false)], 1, 0), ['e']);
  // Une lune confondue avec sa planète la laisse passer ; seule sous le doigt, c’est elle.
  assert.deepEqual(viser([p('a', 0), { ...p('lune', 10), planete: 'a' }], 8, 0), ['a']);
  assert.deepEqual(viser([p('a', 0), { ...p('lune', 25), planete: 'a' }], 26, 0), ['lune']);
});
