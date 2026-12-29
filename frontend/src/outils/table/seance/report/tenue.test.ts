// The report between the page and the server: its two calls, a lost answer that is written once, and what the panel says after a
// write, a refusal and a failure.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hasardDuNavigateur } from '../donnees/hasard';
import { accesReportHttp, reportPerime } from '../donnees/report';
import { choixDe } from './choix';
import { REPORT_ESSAI, serveurReport } from './essai-report';
import { PERIME, tenirReport } from './tenue';

/** The page on the invented server; `pannes` answers are lost AFTER the server played, `coupures` before. */
function monde() {
  const serveur = serveurReport();
  const appels: [string, string][] = [];
  const pannes = { reponse: 0, avant: 0 };
  const appeler = async <T>(methode: string, chemin: string, corps?: unknown): Promise<T> => {
    appels.push([methode, chemin]);
    if (pannes.avant > 0) { pannes.avant -= 1; throw Object.assign(new Error('coupé'), { statut: 0 }); }
    const r = serveur.repondre(methode, corps);
    if (methode === 'PUT' && pannes.reponse > 0) { pannes.reponse -= 1; throw Object.assign(new Error('coupé'), { statut: 0 }); }
    if (r.statut !== 200) throw Object.assign(new Error((r.corps as { message: string }).message), { statut: r.statut, code: (r.corps as { code: string }).code });
    return structuredClone(r.corps) as T;
  };
  const acces = accesReportHttp(7, 'balise-muette-1', { appeler, hasard: hasardDuNavigateur() });
  return { serveur, appels, pannes, acces, tenue: tenirReport(acces) };
}
const ILSE = REPORT_ESSAI.participants[0]!;

test('lire, écrire pour un participant, relire : ce qui est réglé n’est plus proposé', async () => {
  const { tenue, serveur, appels } = monde();
  const vus: (string | null)[] = [];
  tenue.abonner(() => vus.push(tenue.etat().ecrit));
  await tenue.relire();
  assert.deepEqual(tenue.etat().lu, REPORT_ESSAI);
  await tenue.ecrire(ILSE, choixDe(ILSE, {}));
  const url = '/api/univers/7/outils/table/seance/seances/balise-muette-1/report';
  assert.deepEqual(appels, [['GET', url], ['PUT', url], ['GET', url]]);
  assert.deepEqual([serveur.recus[0]!.participant, serveur.recus[0]!.empreinte, serveur.recus[0]!.choix.length], ['pj.ilse-varn', ILSE.empreinte, 6]);
  assert.deepEqual(tenue.etat().lu!.participants[0]!.lignes.map((l) => l.libelle), [ILSE.lignes[0]!.libelle, ILSE.lignes[6]!.libelle], 'le conflit et la ligne à la main restent');
  assert.deepEqual(tenue.etat().avis, { participant: 'pj.ilse-varn', echec: false, phrase: 'Ilse Varn : 6 lignes réglées.' });
  assert.deepEqual([vus.includes('pj.ilse-varn'), vus.at(-1)], [true, null]);
});

test('une fiche qui a changé : rien n’est écrit, la page relit et le dit', async () => {
  const { tenue, serveur, acces } = monde();
  await tenue.relire();
  serveur.bouger('pj.ilse-varn');
  await tenue.ecrire(ILSE, choixDe(ILSE, {}));
  assert.deepEqual([serveur.recus, tenue.etat().avis], [[], { participant: 'pj.ilse-varn', echec: true, phrase: PERIME }]);
  assert.equal(tenue.etat().lu!.participants[0]!.empreinte, 'f'.repeat(32));
  await assert.rejects(acces.ecrire(ILSE, choixDe(ILSE, {})), reportPerime);
});

test('une réponse perdue repart sous le même jeton : la fiche n’est écrite qu’une fois', async () => {
  const { tenue, serveur, pannes, appels } = monde();
  await tenue.relire();
  pannes.reponse = 2;
  const choix = choixDe(ILSE, {});
  await tenue.ecrire(ILSE, choix);
  assert.match(tenue.etat().avis!.phrase, /rien ne sera compté deux fois/);
  assert.equal(tenue.etat().lu!.participants[0]!.lignes.length, ILSE.lignes.length, 'rien n’est relu : les mêmes choix repartent tels quels');
  await tenue.ecrire(tenue.etat().lu!.participants[0]!, choix);
  assert.equal(serveur.recus.length, 1);
  assert.equal(tenue.etat().avis!.echec, false);
  assert.equal(appels.filter(([m]) => m === 'PUT').length, 3);
});

test('une lecture qui échoue garde ce qui était lu ; rien ne part sans choix', async () => {
  const { tenue, pannes, serveur } = monde();
  pannes.avant = 1;
  await tenue.relire();
  assert.deepEqual([tenue.etat().lu, tenue.etat().echec], [null, 'Le report n’a pas pu se lire.']);
  await tenue.relire();
  assert.equal(tenue.etat().echec, null);
  pannes.avant = 1;
  await tenue.relire();
  assert.deepEqual([tenue.etat().lu, tenue.etat().echec], [REPORT_ESSAI, 'Le report n’a pas pu se lire.']);
  await tenue.ecrire(ILSE, []);
  assert.deepEqual(serveur.recus, []);
});
