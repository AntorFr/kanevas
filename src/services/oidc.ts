import * as oidc from 'openid-client';

import { env, SCOPES_PAR_DEFAUT, secondComplet } from '../config/env.js';

/** The two providers, by name (AD-connexion-1): the main one (Authelia) and the optional second. */
export type Fournisseur = 'principal' | 'second';

export type OidcSettings = {
  fournisseur: Fournisseur;
  issuer: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string;
  /** The claim read to find the account, and the account field where it is looked for. */
  cle: { claim: string; champ: 'login' | 'mail' };
  libelle: string;
};

function lireCle(brut: string): OidcSettings['cle'] {
  const i = brut.lastIndexOf(':');
  return { claim: brut.slice(0, i), champ: brut.slice(i + 1) as 'login' | 'mail' };
}

/**
 * Returns the config of a provider if complete, otherwise null (no login possible). The four identity
 * variables go together: setting only some leaves the provider unconfigured and its routes answer 404.
 */
export function getOidcSettings(fournisseur: Fournisseur = 'principal'): OidcSettings | null {
  if (fournisseur === 'second') {
    if (!secondComplet || !getOidcSettings('principal')) return null;
    return {
      fournisseur,
      issuer: env.OIDC_SECOND_ISSUER!,
      clientId: env.OIDC_SECOND_CLIENT_ID!,
      clientSecret: env.OIDC_SECOND_CLIENT_SECRET!,
      redirectUri: env.OIDC_SECOND_REDIRECT_URI!,
      scopes: env.OIDC_SECOND_SCOPES ?? SCOPES_PAR_DEFAUT,
      cle: lireCle(env.OIDC_SECOND_CLE ?? 'email:mail'),
      libelle: env.OIDC_SECOND_LIBELLE ?? 'Compte invité',
    };
  }
  const { OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_REDIRECT_URI } = env;
  if (!OIDC_ISSUER || !OIDC_CLIENT_ID || !OIDC_CLIENT_SECRET || !OIDC_REDIRECT_URI) return null;
  return {
    fournisseur,
    issuer: OIDC_ISSUER,
    clientId: OIDC_CLIENT_ID,
    clientSecret: OIDC_CLIENT_SECRET,
    redirectUri: OIDC_REDIRECT_URI,
    scopes: env.OIDC_SCOPES ?? SCOPES_PAR_DEFAUT,
    cle: lireCle(env.OIDC_CLE ?? 'preferred_username:login'),
    libelle: env.OIDC_LIBELLE ?? 'Compte de la maison',
  };
}

export function isOidcEnabled() {
  return getOidcSettings() !== null;
}

// Lazy discovery, cached per provider: the app must start even if a provider is briefly unreachable.
// A failure clears that provider's cache so the next attempt retries.
const configurations: Partial<Record<Fournisseur, Promise<oidc.Configuration>>> = {};

export function getOidcConfiguration(settings: OidcSettings) {
  const nom = settings.fournisseur;
  if (!configurations[nom]) {
    // Explicit client_secret_basic: openid-client v6 defaults to client_secret_post.
    configurations[nom] = oidc
      .discovery(
        new URL(settings.issuer),
        settings.clientId,
        undefined,
        oidc.ClientSecretBasic(settings.clientSecret),
      )
      .catch((error: unknown) => {
        delete configurations[nom];
        throw error;
      });
  }
  return configurations[nom]!;
}
