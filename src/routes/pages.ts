import { env } from '../config/env.js';
import { getOidcSettings, type Fournisseur } from '../services/oidc.js';

export function echapper(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const BANDEAU = 'Mode bouchon — les comptes sont fictifs. Ne jamais l’ouvrir en production.';

/** Minimal server-rendered page; carries the stub banner on every page when in stub mode (AD-55). */
export function page(titre: string, corps: string): string {
  const bandeau = env.KANEVAS_STUB
    ? `<div role="status" class="bandeau-bouchon" style="background:#fde68a;color:#451a03;padding:8px 16px;font-weight:600">${BANDEAU}</div>`
    : '';
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(titre)} — Kanevas</title></head>
<body style="font-family:system-ui,sans-serif;margin:0">${bandeau}
<main style="max-width:32rem;margin:2rem auto;padding:0 1rem">${corps}</main></body></html>`;
}

/** Where a person without a session is sent: the test-account choice in stub mode, else Authelia. */
export function urlConnexion(): string {
  if (env.KANEVAS_STUB) return '/connexion-bouchon';
  // With both providers the sign-in is the page that offers one button each (E-connexion-1).
  return getOidcSettings('second') ? '/connexion' : '/api/auth/oidc/login';
}

/** E-connexion-1: one link per configured provider, the main one first; labels are escaped. */
export function pageConnexion(): string {
  const lien = (href: string, f: Fournisseur) =>
    `<a href="${href}" style="display:flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border:1px solid #767680;border-radius:8px;color:#14141a;text-decoration:none;text-align:center;background:#f6f6f8">${echapper(getOidcSettings(f)!.libelle)}</a>`;
  return page(
    'Connexion',
    `<h1>Connexion à Kanevas</h1><p>Choisissez comment vous connecter.</p><div style="display:flex;flex-direction:column;gap:12px;margin-top:1.5rem">${lien('/api/auth/oidc/login', 'principal')}${lien('/api/auth/oidc/second/login', 'second')}</div>`,
  );
}

export const pageRefusee = () =>
  page(
    'Connexion refusée',
    `<h1>Connexion refusée</h1><p>La connexion a été refusée.</p><p><a href="${urlConnexion()}">Réessayer</a></p>`,
  );

export const pageIndisponible = (fournisseur: Fournisseur = 'principal') =>
  page(
    'Connexion indisponible',
    `<h1>Connexion indisponible</h1><p>${fournisseur === 'second' ? 'Le service de connexion' : 'Authelia'} ne répond pas pour l’instant. Réessayez dans un moment.</p><p><a href="${urlConnexion()}">Réessayer</a></p>`,
  );

export const pageIntrouvable = () =>
  page('Page introuvable', '<h1>Page introuvable.</h1>');
