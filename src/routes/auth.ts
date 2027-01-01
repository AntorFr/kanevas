import * as oidcClient from 'openid-client';
import { z } from 'zod';
import type { FastifyInstance } from 'fastify';

import { env } from '../config/env.js';
import { pageConnexion, pageIndisponible, pageRefusee } from './pages.js';
import { ouvrirSession } from './session.js';
import { assurerCompteOidc } from '../services/comptes.js';
import {
  type Fournisseur,
  getOidcConfiguration,
  getOidcSettings,
  isOidcEnabled,
} from '../services/oidc.js';

// Signed cookie carrying state + PKCE between the Authelia redirect and the
// callback. Signed with the cookie secret (app.ts): SESSION_SECRET, otherwise
// the key persisted in <data>/session.key (only an in-memory database gets a
// throwaway one at each start).
const OIDC_TX_COOKIE = 'kanevas_oidc_tx';

const oidcTxSchema = z.object({
  // Absent in a transaction opened before the second provider existed = the main one.
  fournisseur: z.enum(['principal', 'second']).default('principal'),
  state: z.string().min(1),
  codeVerifier: z.string().min(1),
});

/**
 * OIDC mechanics taken over from Antre-du-maitre (AD-10). The callback opens the
 * session (signed cookie, AD-56) and creates the account on first sign-in
 * (AD-13); no universe role comes from the provider (AD-9). Two providers
 * (AD-connexion-1): the main one keeps `/api/auth/oidc/{login,callback}`, the
 * second, only if configured, has `/api/auth/oidc/second/{login,callback}`.
 */
export async function registerAuthRoutes(app: FastifyInstance) {
  app.get('/api/auth/config', async () => ({
    oidcEnabled: isOidcEnabled(),
  }));

  const paires: Array<[Fournisseur, string]> = [['principal', '/api/auth/oidc']];
  if (getOidcSettings('second')) {
    paires.push(['second', '/api/auth/oidc/second']);
    // E-connexion-1: only when both providers are configured.
    app.get('/connexion', async (_request, reply) =>
      reply.type('text/html; charset=utf-8').send(pageConnexion()),
    );
  }
  for (const [fournisseur, base] of paires) enregistrerFournisseur(app, fournisseur, base);
}

function enregistrerFournisseur(app: FastifyInstance, fournisseur: Fournisseur, base: string) {
  app.get(`${base}/login`, async (request, reply) => {
    const settings = getOidcSettings(fournisseur);

    if (!settings) {
      return reply.code(404).send({
        message: 'OIDC login is not configured.',
      });
    }

    let configuration;
    try {
      configuration = await getOidcConfiguration(settings);
    } catch (error) {
      request.log.error({ err: error }, 'OIDC discovery failed.');
      return reply.code(503).type('text/html; charset=utf-8').send(pageIndisponible(fournisseur));
    }

    const codeVerifier = oidcClient.randomPKCECodeVerifier();
    const codeChallenge =
      await oidcClient.calculatePKCECodeChallenge(codeVerifier);
    const state = oidcClient.randomState();

    const authorizationUrl = oidcClient.buildAuthorizationUrl(configuration, {
      redirect_uri: settings.redirectUri,
      scope: settings.scopes,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
    });

    const transaction = Buffer.from(
      JSON.stringify({
        fournisseur,
        state,
        codeVerifier,
      }),
    ).toString('base64url');

    reply.setCookie(OIDC_TX_COOKIE, transaction, {
      path: '/api/auth/oidc',
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      signed: true,
      maxAge: 600,
    });

    return reply.redirect(authorizationUrl.href);
  });

  app.get(`${base}/callback`, async (request, reply) => {
    const settings = getOidcSettings(fournisseur);

    if (!settings) {
      return reply.code(404).send({
        message: 'OIDC login is not configured.',
      });
    }

    reply.clearCookie(OIDC_TX_COOKIE, {
      path: '/api/auth/oidc',
    });

    try {
      const rawTransaction = request.cookies[OIDC_TX_COOKIE];

      if (!rawTransaction) {
        throw new Error('Missing OIDC transaction cookie.');
      }

      const unsigned = request.unsignCookie(rawTransaction);

      if (!unsigned.valid || !unsigned.value) {
        throw new Error('Invalid OIDC transaction cookie signature.');
      }

      const transaction = oidcTxSchema.parse(
        JSON.parse(Buffer.from(unsigned.value, 'base64url').toString('utf8')),
      );

      // A transaction opened for the other provider is refused before any call to a provider.
      if (transaction.fournisseur !== fournisseur) {
        request.log.error('OIDC transaction opened for another provider.');
        throw new Error('OIDC transaction opened for another provider.');
      }

      let configuration;
      try {
        configuration = await getOidcConfiguration(settings);
      } catch (error) {
        request.log.error({ err: error }, 'OIDC discovery failed.');
        return reply.code(503).type('text/html; charset=utf-8').send(pageIndisponible(fournisseur));
      }

      // request.url = path + query string; the origin comes from the redirect URI.
      const currentUrl = new URL(request.url, settings.redirectUri);

      const tokens = await oidcClient.authorizationCodeGrant(
        configuration,
        currentUrl,
        {
          pkceCodeVerifier: transaction.codeVerifier,
          expectedState: transaction.state,
        },
      );

      const claims = tokens.claims();

      if (!claims) {
        throw new Error('Missing ID token claims.');
      }

      const userInfo = await oidcClient.fetchUserInfo(
        configuration,
        tokens.access_token,
        claims.sub,
      );

      // The provider's key (AD-connexion-2): the claim is read in userinfo, else in the ID token; for a mail,
      // an address the provider says is not verified is ignored. Only the claim's name is ever logged.
      const lire = (source: Record<string, unknown>) => {
        const v = source[settings.cle.claim];
        return typeof v === 'string' ? v.trim() : '';
      };
      const sources: Record<string, unknown>[] = [userInfo, claims as Record<string, unknown>];
      let valeur = lire(userInfo) || lire(claims as Record<string, unknown>);
      // AD-connexion-3: either source saying "not verified" refuses the address, wherever it was read, unless that
      // source names another address. Some providers send the flag as text: "false" refuses like false.
      const nonVerifie = sources.some((source) => {
        const nommee = lire(source).toLowerCase();
        if (nommee && nommee !== valeur.toLowerCase()) return false;
        return String(source.email_verified).trim().toLowerCase() === 'false';
      });
      if (valeur && settings.cle.champ === 'mail' && nonVerifie) valeur = '';
      if (!valeur) {
        request.log.error({ claim: settings.cle.claim }, 'Missing identity claim.');
        throw new Error('Missing identity claim.');
      }

      // The groups only count for the main provider (AD-9, AD-connexion-5); the universe roles never come from it.
      const groups = Array.isArray(userInfo.groups)
        ? userInfo.groups.filter((g): g is string => typeof g === 'string')
        : [];
      const compte = assurerCompteOidc(app.db, { champ: settings.cle.champ, valeur }, app.horloge());
      ouvrirSession(app, reply, compte, groups, fournisseur);
      return reply.redirect('/');
    } catch (error) {
      request.log.error({ err: error }, 'OIDC login failed.');
      // Browsers navigating here get the "Connexion refusée" page; API clients the JSON.
      if (String(request.headers.accept ?? '').includes('text/html')) {
        return reply.code(401).type('text/html; charset=utf-8').send(pageRefusee());
      }
      return reply.code(401).send({
        authenticated: false,
      });
    }
  });
}
