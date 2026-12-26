import { env } from '../config/env.js';

/** Authelia group that makes an instance admin (B-6, AD-86). */
export const GROUPE_ADMIN = 'parents';

/** The instance admin: a session of the main provider carrying the group (AD-connexion-5); the second never is. */
export function estAdminSession(session: { groups: string[]; fournisseur: string }): boolean {
  return session.fournisseur === 'principal' && session.groups.includes(GROUPE_ADMIN);
}

/** Who may create a universe: the instance admin, and everyone in stub mode (AD-connexion-6). */
export const peutCreerUnivers = (session: { groups: string[]; fournisseur: string }): boolean =>
  Boolean(env.KANEVAS_STUB) || estAdminSession(session);
