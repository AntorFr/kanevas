// Black-box test of kanevas-carte-rendu-zones-routes (B-118): the name of a zone sits inside its polygon and covers no other
// name nor a system's disc; the choice « Par défaut / Toutes / Aucune ». Written from the exit criterion and docs/parcours.md,
// not from the code. Fixture: neutral, invented names; expected values worked out by hand on squares.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placerEtiquettes, type CorpsEtiquette } from './etiquettes';
import { ancreDeZone, rectDansZone, zonesAffichees, type Point } from './zones-affichage';

const mesurer = (t: string) => ({ largeur: [...t].length * 7, hauteur: 14 });
const VUE = { largeur: 800, hauteur: 400 };
const carre = (x0: number, y0: number, x1: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

interface Zone { cle: string; nom: string; contour: Point[] }
interface Pose { cle: string; x: number; y: number; largeur: number; hauteur: number }

/** The names shown, as the map does it: anchor of each zone, one labels pass, keep a name only wholly inside its zone. */
function noms(zones: Zone[], systemes: { x: number; y: number; rayon: number }[] = []): Map<string, Pose> {
  const corps: CorpsEtiquette[] = [];
  for (const z of zones) {
    const a = ancreDeZone({ contour: z.contour });
    assert.ok(a, `ancre de ${z.nom}`);
    corps.push({ cle: `z:${z.cle}`, genre: 'zone', nom: z.nom, x: a.x, y: a.y, rayon: 0 });
  }
  systemes.forEach((s, i) => corps.push({ cle: `s:${i}`, genre: 'etoile', nom: '', x: s.x, y: s.y, rayon: s.rayon }));
  const placees = placerEtiquettes(corps, VUE, mesurer);
  const vus = new Map<string, Pose>();
  for (const z of zones) {
    const e = placees.find((p) => p.cle === `z:${z.cle}`);
    if (e?.visible && rectDansZone(e, { contour: z.contour })) vus.set(z.cle, e);
  }
  return vus;
}
const dedans = (p: Pose, x0: number, y0: number, x1: number, y1: number) => p.x >= x0 && p.y >= y0 && p.x + p.largeur <= x1 && p.y + p.hauteur <= y1;
const seRecouvrent = (a: Pose, b: Pose) => a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.hauteur && b.y < a.y + a.hauteur;
/** Rectangle against disc: the distance of the disc centre to the rectangle is under the radius. */
const touchedisque = (p: Pose, d: { x: number; y: number; rayon: number }) => {
  const dx = Math.max(p.x - d.x, 0, d.x - (p.x + p.largeur));
  const dy = Math.max(p.y - d.y, 0, d.y - (p.y + p.hauteur));
  return dx * dx + dy * dy < d.rayon * d.rayon;
};

const A: Zone = { cle: 'arren', nom: "Bande d'Arren", contour: carre(0, 0, 200, 100) };
const B: Zone = { cle: 'nid', nom: 'Nid des Écumeurs', contour: carre(200, 0, 400, 100) };

test('B-118 : deux zones voisines, chaque nom est posé dans son propre polygone et ne recouvre pas l\'autre', () => {
  const vus = noms([A, B]);
  const a = vus.get('arren'), b = vus.get('nid');
  assert.ok(a, 'le nom de la première zone est posé');
  assert.ok(b, 'le nom de la seconde zone est posé');
  assert.ok(dedans(a, 0, 0, 200, 100), `nom A dans [0,200]x[0,100] : ${JSON.stringify(a)}`);
  assert.ok(dedans(b, 200, 0, 400, 100), `nom B dans [200,400]x[0,100] : ${JSON.stringify(b)}`);
  assert.equal(seRecouvrent(a, b), false);
});

test('B-118 : un système au centre de la zone repousse le nom, qui reste dans la zone sans recouvrir le disque', () => {
  const disque = { x: 100, y: 50, rayon: 12 };
  const vus = noms([A], [disque]);
  const a = vus.get('arren');
  assert.ok(a, 'la zone de 200 x 100 a la place de nommer malgré le système');
  assert.ok(dedans(a, 0, 0, 200, 100), JSON.stringify(a));
  assert.equal(touchedisque(a, disque), false, 'le nom ne recouvre pas le système');
});

test('B-118 : un nom qui ne tient pas dans sa zone disparaît plutôt que de déborder', () => {
  const etroite: Zone = { cle: 'fente', nom: 'Fente des Longs Murmures', contour: carre(0, 0, 30, 100) };
  assert.equal(noms([etroite]).has('fente'), false);
});

test('B-118 : un rectangle qui franchit le bord n\'est pas dans la zone, un rectangle intérieur l\'est', () => {
  const forme = { contour: carre(0, 0, 200, 100) };
  assert.equal(rectDansZone({ x: 50, y: 40, largeur: 80, hauteur: 14 }, forme), true);
  assert.equal(rectDansZone({ x: 150, y: 40, largeur: 80, hauteur: 14 }, forme), false);
  assert.equal(rectDansZone({ x: 50, y: 95, largeur: 80, hauteur: 14 }, forme), false);
});

test('B-118 : l\'ancre d\'une zone en L est dans le L, pas à la moyenne des sommets (120, 120) qui est dehors', () => {
  const L: Point[] = [[0, 0], [300, 0], [300, 60], [60, 60], [60, 300], [0, 300]];
  const a = ancreDeZone({ contour: L });
  assert.ok(a);
  const dansBranche = (a.x >= 0 && a.x <= 300 && a.y >= 0 && a.y <= 60) || (a.x >= 0 && a.x <= 60 && a.y >= 0 && a.y <= 300);
  assert.ok(dansBranche, `ancre (${a.x}, ${a.y}) hors du L`);
});

test('B-118 : « Par défaut » montre les zones à vrai, « Toutes » toutes, « Aucune » aucune ; la zone choisie reste toujours', () => {
  const zones = [{ id: 1, cle: 'cachee', affichage_defaut: false }, { id: 2, cle: 'pirates', affichage_defaut: true }];
  assert.deepEqual(zonesAffichees(zones, 'defaut'), ['pirates']);
  assert.deepEqual(zonesAffichees(zones, 'toutes'), ['cachee', 'pirates']);
  assert.deepEqual(zonesAffichees(zones, 'aucune'), []);
  assert.deepEqual(zonesAffichees(zones, 'aucune', 'cachee'), ['cachee']);
  assert.deepEqual(zonesAffichees(zones, 'defaut', 'cachee'), ['cachee', 'pirates']);
  assert.deepEqual(zonesAffichees([], 'toutes'), []);
});
