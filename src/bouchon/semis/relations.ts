import type { Db } from '../../db/db.js';
import { relierSection } from '../../services/relations.js';
import { fabriquerFiche, type FicheSemee } from './aide.js';
import type { Monde } from './comptes.js';
import type { Fiches } from './fiches.js';

/**
 * `kanevas-import-tenir`: three relations that target Port-Sel (the criteria of its deletion); its place on a map comes with
 * the files (a map is created asynchronously). Then `kanevas-fiches-liees-natures`: relations with a nature (AD-136) and the
 * family « Les Corvalis » (a type). A base short of 0005 has no relations table: nothing to seed there.
 */
export function semerRelations(db: Db, monde: Pick<Monde, 'id' | 'lame'>, fiches: Fiches): void {
  const { id, lame } = monde;
  const { aldric, bran, prieur, ombeline, suie, port, docks, taverne, guilde, rapport } = fiches;
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'relations'").get()) return;
  const fiche = fabriquerFiche(db, id.antor, lame.id);
  relierSection(db, id.antor, lame.id, aldric.id, aldric.sections['Apparence']!, { cibleFicheId: port.id, qualificatif: 'maître de port' });
  relierSection(db, id.antor, lame.id, guilde.id, guilde.sections['Description']!, { cibleFicheId: port.id, qualificatif: 'y fait passer ses cargaisons' });
  relierSection(db, id.antor, lame.id, rapport.id, rapport.sections['Secret — MJ seul']!, { cibleFicheId: port.id, qualificatif: 'surveille' });
  const relier = (src: FicheSemee, section: string, cible: { id: number }, nature: string, qualificatif: string) =>
    relierSection(db, id.antor, lame.id, src.id, src.sections[section]!, { cibleFicheId: cible.id, nature, qualificatif });
  // A base short of 0013 still has the CHECK on `fiches.type`, which does not know « famille ».
  const sqlFiches = (db.prepare("SELECT sql FROM sqlite_master WHERE name = 'fiches'").get() as { sql: string }).sql;
  const corvalis = /CHECK\s*\(\s*type\s+IN/i.test(sqlFiches) ? undefined : fiche('famille', 'Les Corvalis', [{ titre: 'Description', lue: true }]);
  // The E-9 descendant example also needs a creature; pre-0013 bases reject that type too.
  if (taverne && !/CHECK\s*\(\s*type\s+IN/i.test(sqlFiches)) {
    const kraken = fiche('creature', 'Le Kraken des Cales', [{ titre: 'Description', lue: true }]);
    relier(kraken, 'Description', taverne, 'se_situe', 'dort sous la taverne');
  }
  relier(aldric, 'Apparence', port, 'se_situe', 'habite');
  relier(aldric, 'Apparence', guilde, 'membre', 'trésorier');
  relier(prieur, 'Secret — MJ seul', port, 'se_situe', 'se cache');
  // Same for the empty qualifier of a nature (0018): the old `relations` demands one.
  const sqlRelations = (db.prepare("SELECT sql FROM sqlite_master WHERE name = 'relations'").get() as { sql: string }).sql;
  if (docks && !/BETWEEN 1 AND 80/.test(sqlRelations)) relier(suie, 'Apparence', docks, 'se_situe', '');
  relier(ombeline, 'Apparence', guilde, 'membre', 'dirige');
  if (corvalis) {
    relier(bran, 'Apparence', corvalis, 'membre', 'aîné');
    relier(ombeline, 'Apparence', corvalis, 'membre', 'veuve');
  }
}
