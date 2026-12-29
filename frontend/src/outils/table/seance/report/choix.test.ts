// The choices of the report: what a line offers, what it is worth before anyone touches it, and what is sent.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { schemaChoixReport, type LigneReport } from '../../../../../../src/outils/table/seance/contrat';
import { MAX_CHOIX, choixDe, cleLigne, cocheDe, decisionInitiale, direCote, direEnvoi, enClair, estALaMain, optionsDe } from './choix';
import { REPORT_ESSAI } from './essai-report';

const ILSE = REPORT_ESSAI.participants[0]!;
const [PV, TENSION, PLACE, EFFORT, FUSEES, , CARNET, TROUSSE] = ILSE.lignes as [LigneReport, ...LigneReport[]];

test('ce qui n’a changé que d’un côté est déjà choisi ; un conflit et ce qui se fait à la main attendent le MJ', () => {
  assert.deepEqual([PV, TENSION, EFFORT, FUSEES, CARNET, TROUSSE].map((l) => decisionInitiale(l!)), ['plus_tard', 'seance', 'fiche', 'fait', 'plus_tard', 'defait']);
  const seulementLaFiche: LigneReport = { ...(TENSION as Extract<LigneReport, { sorte: 'champ' }>), seance: 1, fiche: 3, proposition: 'garder' };
  assert.equal(decisionInitiale(seulementLaFiche), 'fiche');
  assert.deepEqual(ILSE.lignes.filter(estALaMain), [CARNET]);
});

test('chaque touche dit ce qu’elle écrit ; une différence qui redonne une des deux valeurs n’est pas proposée', () => {
  const dites = (l: LigneReport) => optionsDe(l).map((o) => o.libelle);
  assert.deepEqual(dites(PV), ['Séance : 5', 'Fiche : 10', 'Les deux : 6', 'Plus tard']);
  assert.deepEqual(dites(TENSION!), ['Séance : 2', 'Fiche : 1', 'Plus tard']);
  assert.deepEqual(dites(PLACE!), ['Séance', 'Fiche : prêt', 'Plus tard']);
  assert.deepEqual(dites(EFFORT!), [], 'déjà pareil des deux côtés');
  assert.deepEqual(dites(FUSEES!), ['Reporter', 'Laisser de côté', 'Plus tard']);
  assert.deepEqual(dites(CARNET!), ['C’est noté', 'Laisser de côté', 'Plus tard']);
  assert.deepEqual(dites(TROUSSE!), ['Défaire', 'Plus tard']);
  assert.deepEqual(dites({ ...TROUSSE, jouable: false } as LigneReport), ['C’est défait', 'Plus tard']);
});

test('ce qui part : un choix par ligne décidée, à sa forme, et jamais ce qui est remis à plus tard', () => {
  const sans = choixDe(ILSE, {});
  for (const c of sans) assert.ok(schemaChoixReport.safeParse(c).success);
  assert.deepEqual(sans.map((c) => (c.sorte === 'champ' ? [c.chemin, c.choix] : [c.entree, c.statut])), [
    ['/tension', 'seance'], ['/objets/2/etat', 'seance'], ['/effort', 'fiche'], ['se.11', 'fait'], ['se.14', 'fait'], ['se.8', 'defait'],
  ]);
  const avec = choixDe(ILSE, { [cleLigne(ILSE.cle, PV)]: 'difference', [cleLigne(ILSE.cle, CARNET!)]: 'fait', [cleLigne(ILSE.cle, FUSEES!)]: 'ecarte', [cleLigne(ILSE.cle, TROUSSE!)]: 'plus_tard' });
  assert.deepEqual(avec.map((c) => (c.sorte === 'champ' ? c.choix : `${c.entree} ${c.statut}`)), ['difference', 'seance', 'seance', 'fiche', 'se.11 ecarte', 'se.14 fait', 'se.12 fait']);
  assert.equal(choixDe({ cle: 'x', lignes: Array.from({ length: 230 }, () => FUSEES!) }, {}).length, MAX_CHOIX);
});

test('un vaisseau : rien n’est choisi d’avance ; une ligne sans conflit se coche, un conflit garde ses choix', () => {
  const colibri = REPORT_ESSAI.participants[1]!;
  assert.ok(colibri.lignes.every((l) => l.attend));
  assert.deepEqual(choixDe(colibri, {}), []);
  assert.deepEqual(colibri.lignes.map((l) => cocheDe(l)?.decision ?? null), ['seance', null, 'seance', 'seance', 'seance']);
  assert.deepEqual(ILSE.lignes.map(cocheDe), ILSE.lignes.map(() => null), 'les autres lignes ne se cochent pas');
  const [ca, vitesse] = colibri.lignes as [LigneReport, LigneReport];
  assert.deepEqual(choixDe(colibri, { [cleLigne(colibri.cle, ca)]: 'seance', [cleLigne(colibri.cle, vitesse)]: 'fiche' }).map((c) => c.sorte === 'champ' && [c.chemin, c.choix]), [['/chiffres/ca', 'seance'], ['/chiffres/vitesse', 'fiche']]);
  const creer: LigneReport = { sorte: 'durable', entree: 'se.20', n: 1, libelle: 'Créer la fiche de combat', statut: 'a_faire', action: { type: 'creer_fiche' }, jouable: true, attend: true };
  assert.deepEqual([decisionInitiale(creer), cocheDe(creer)?.decision, cocheDe(creer)?.sinon.valeur, cocheDe({ ...creer, jouable: false })], ['plus_tard', 'fait', 'ecarte', null]);
});

test('un choix ne passe jamais à une ligne dont les valeurs ont changé, ni à celle d’un autre', () => {
  const bougee = { ...PV, fiche: 8 } as LigneReport;
  const decisions = { [cleLigne(ILSE.cle, PV)]: 'seance' as const };
  assert.equal(choixDe({ cle: ILSE.cle, lignes: [PV] }, decisions).length, 1);
  assert.deepEqual(choixDe({ cle: ILSE.cle, lignes: [bougee] }, decisions), []);
  assert.deepEqual(choixDe({ cle: 'pj.dorian-hale', lignes: [PV] }, decisions), []);
});

test('les valeurs se lisent en mots', () => {
  assert.deepEqual([5, 'pret', 'Voile levée', null, '', true, {}, []].map(enClair), ['5', 'prêt', 'Voile levée', 'aucun', 'aucun', 'oui', 'aucun', 'aucun']);
  assert.equal(enClair({ a: { nom: 'Badge du quai', qte: 1 }, b: { nom: 'Ration', qte: 3 } }), 'Badge du quai, 3 Ration');
  assert.equal(enClair({ soin: 2 }), 'soin 2');
  assert.deepEqual([direCote(9, 5), direCote(9, 9)], ['9 → 5', '9']);
  assert.deepEqual([direEnvoi(3, 0), direEnvoi(3, 3), direEnvoi(3, 1), direEnvoi(1, 1)], ['Rien n’est choisi', '3 lignes', '1 ligne, 2 pour plus tard', '1 ligne']);
});
