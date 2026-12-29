// Mount of the universe menu for the component test (menu-univers.test.ts): a page the test drives in a real browser.
// The scenario comes in `window.__essai`; nothing here is loaded by the app.
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';

import { lignesMenu } from '../../menu';
import '../../ui';
import { MenuUnivers, type ChargeMenu } from '../MenuUnivers';

interface Scenario {
  univers: 'ok' | 'erreur' | 'chargement';
  role: 'mj' | 'joueur';
  courant?: string;
  phraseLongue?: string;
  nombreUnivers?: number;
  ouvert?: boolean;
  entrees?: 'aucune';
}
const w = window as unknown as { __essai: Scenario; __recharges: number; __deconnexions: number; __theme: string };
const s = w.__essai;
w.__recharges = 0;
w.__deconnexions = 0;
w.__theme = 'clair';

const blocs = lignesMenu({
  ref: 'essai',
  role: s.role,
  mode: 'mj',
  groupes: [],
  entrees: [],
  enregistre: () => true,
  client: () => undefined,
});
if (s.phraseLongue) {
  const base = blocs.gauche.find((b) => b.bloc === 'outils-univers')!;
  base.lignes = base.lignes.map((l) => (l.cle === 'base' ? { ...l, phrase: s.phraseLongue } : l));
}
const univers: ChargeMenu<never[] | { id: number; cle: string; nom: string; description: string; role: 'mj' | 'joueur' }[]> =
  s.univers === 'ok'
    ? { etat: 'ok', valeur: Array.from({ length: s.nombreUnivers ?? 2 }, (_, i) => ({ id: i + 1, cle: `u${i + 1}`, nom: `Univers ${i + 1}`, description: '', role: 'mj' as const })) }
    : { etat: s.univers };

createRoot(document.getElementById('racine')!).render(
  <MemoryRouter initialEntries={['/univers/essai']}>
    <MenuUnivers
      nom="Essai Kanka"
      role={s.role}
      universId={1}
      refUnivers="essai"
      blocs={blocs}
      courant={s.courant}
      univers={univers as never}
      rechargerUnivers={() => void (w.__recharges += 1)}
      moi={{ etat: 'ok', valeur: { username: 'antor', nom: 'antor', groups: [], limites: { contenuSection: 1 } } }}
      theme="clair"
      setTheme={(t) => void (w.__theme = t)}
      deconnecter={() => void (w.__deconnexions += 1)}
      ouvertInitial={s.ouvert}
    />
  </MemoryRouter>,
);
