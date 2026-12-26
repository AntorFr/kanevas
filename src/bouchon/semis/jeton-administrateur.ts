import type { Db } from '../../db/db.js';
import { estampilleAdminPosable, poserEstampilleAdmin } from '../../services/comptes.js';
import { creerJetonAdministrateurDeValeur, empreinteDe } from '../../services/jetons.js';

/** The stub token of level « administrateur » (AD-portes-3): the account `admin`, every universe, content permission. */
export const JETON_BOUCHON_ADMIN = 'kvs_bouchon_admin_Tn5Wq8RcZ2mLx7Vb4HsJd9KpYf3Ga6Ue';

/**
 * Seeds the administrator stub token and the admin stamp of its account, on a fresh base and on a base seeded before it
 * existed (called at every stub start). Written once: the token then ages like a real one, and only a sign-in of `admin`
 * at `/connexion-bouchon` renews the stamp.
 */
export function semerJetonAdministrateur(db: Db): void {
  // A base migrated short of 0063 (the migration tests) has no admin stamp, nor the level: nothing to seed.
  if (!estampilleAdminPosable(db)) return;
  const compte = db.prepare("SELECT id FROM comptes WHERE username = 'admin'").get() as { id: number } | undefined;
  if (!compte) return;
  const id = compte.id;
  const present = db.prepare('SELECT 1 FROM jetons_api WHERE empreinte = ?').get(empreinteDe(JETON_BOUCHON_ADMIN));
  if (present) return;
  const maintenant = new Date();
  creerJetonAdministrateurDeValeur(db, id, { nom: 'Jeton administrateur du bouchon', dureeJours: 365, valeur: JETON_BOUCHON_ADMIN }, maintenant);
  poserEstampilleAdmin(db, id, true, maintenant);
}
