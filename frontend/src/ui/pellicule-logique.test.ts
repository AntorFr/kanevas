// Review tests of kanevas-pellicule-visionneuse: the pure rules of the film strip viewer (AD-pellicule-4),
// written from the exit criterion, expected values spelled out.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  compteur,
  decisionGlissement,
  hauteurScene,
  indiceDebut,
  indiceFin,
  indiceParTouche,
  indicePrecedent,
  indiceSuivant,
  lireDiapositives,
  phraseImage,
  type NoeudLu,
} from './pellicule-logique';

test('pas de bouclage : la dernière reste la dernière, la première reste la première', () => {
  assert.equal(indiceSuivant(3, 4), 3);
  assert.equal(indiceSuivant(0, 4), 1);
  assert.equal(indicePrecedent(0, 4), 0);
  assert.equal(indicePrecedent(3, 4), 2);
  assert.equal(indiceSuivant(0, 1), 0);
  assert.equal(indicePrecedent(0, 1), 0);
});

test('Début et Fin, et les touches de la visionneuse', () => {
  assert.equal(indiceDebut(), 0);
  assert.equal(indiceFin(4), 3);
  assert.equal(indiceParTouche('Home', 2, 4), 0);
  assert.equal(indiceParTouche('End', 1, 4), 3);
  assert.equal(indiceParTouche('ArrowRight', 3, 4), 3);
  assert.equal(indiceParTouche('ArrowLeft', 0, 4), 0);
  assert.equal(indiceParTouche('ArrowRight', 1, 4), 2);
  assert.equal(indiceParTouche('a', 1, 4), null);
});

test('glissement : 39 px → rien, 40 px vers la gauche → suivante, vers la droite → précédente', () => {
  assert.equal(decisionGlissement(-39, 0), null);
  assert.equal(decisionGlissement(39, 0), null);
  assert.equal(decisionGlissement(-40, 0), 'suivante');
  assert.equal(decisionGlissement(40, 0), 'precedente');
  assert.equal(decisionGlissement(-120, 5), 'suivante');
});

test('glissement plus vertical qu’horizontal → rien', () => {
  assert.equal(decisionGlissement(-60, 80), null);
  assert.equal(decisionGlissement(60, -61), null);
  assert.equal(decisionGlissement(-60, 59), 'suivante');
});

test('phrase « Image 3 sur 4 : Aldric blessé » et compteur « 3 / 4 »', () => {
  assert.equal(phraseImage(2, 4, 'Aldric blessé'), 'Image 3 sur 4 : Aldric blessé');
  assert.equal(phraseImage(0, 4, ''), 'Image 1 sur 4');
  assert.equal(compteur(2, 4), '3 / 4');
});

test('hauteur de scène : 480 à 1280, 420 à 834, 300 à 390', () => {
  assert.equal(hauteurScene(1280), 480);
  assert.equal(hauteurScene(834), 420);
  assert.equal(hauteurScene(390), 300);
  assert.equal(hauteurScene(760), 300);
  assert.equal(hauteurScene(761), 420);
});

// A hand-made tree.
function el(nom: string, attrs: Record<string, string>, enfants: NoeudLu[] = [], texte = ''): NoeudLu {
  return {
    nodeType: 1,
    nodeName: nom.toUpperCase(),
    textContent: texte || enfants.map((e) => e.textContent ?? '').join(''),
    childNodes: enfants,
    getAttribute: (n: string) => attrs[n] ?? null,
  };
}
const img = (src: string, alt: string) => el('img', { src, alt });

test('lecture : une image dans un .bloc-mj est marquée, le cadre « Image réservée au MJ. » n’est pas une diapositive', () => {
  const cadre = el('div', { class: 'image-reservee' }, [], 'Image réservée au MJ.');
  const bloc = {
    childNodes: [
      el('p', {}, [img('/f/1', 'Quais')]),
      el('div', { class: 'bloc-mj' }, [el('p', {}, [img('/f/2', 'Cave')])]),
      cadre,
      el('p', {}, [img('/f/3', 'Port')]),
    ],
  };
  const l = lireDiapositives(bloc);
  assert.deepEqual(l.diapositives, [
    { src: '/f/1', alt: 'Quais', mj: false },
    { src: '/f/2', alt: 'Cave', mj: true },
    { src: '/f/3', alt: 'Port', mj: false },
  ]);
  assert.deepEqual(l.autres, [cadre]);
});

test('lecture : le retour à la ligne entre deux images n’est pas une non-diapositive ; le texte seul, si', () => {
  const br = el('br', {});
  const l = lireDiapositives({ childNodes: [el('p', {}, [img('/f/1', 'a'), br, img('/f/2', 'b')])] });
  assert.equal(l.diapositives.length, 2);
  assert.equal(l.autres.length, 0);
  const t = lireDiapositives({ childNodes: [el('p', {}, [], 'Légende')] });
  assert.equal(t.diapositives.length, 0);
  assert.equal(t.autres.length, 1);
});
