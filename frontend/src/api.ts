import { useSyncExternalStore } from 'react';

import { porteDeLApp } from './outils/table/seance/donnees/choix';

/**
 * In the app the page is served by the app itself: what it reads never depends on the network, and a table without one is the
 * ordinary case. There the state of the network says nothing of this page, so it never declares the connection lost. Read
 * once: the app writes its tag before the page runs.
 */
const dansLApp = porteDeLApp() !== null;
const horsReseau = (): boolean => !dansLApp && typeof navigator !== 'undefined' && navigator.onLine === false;

/** Network state: true once a request failed to reach the server, until one succeeds again. */
let perdue = horsReseau();
const abonnes = new Set<() => void>();

/** Counts the losses declared so far: an answer to a request sent before the last loss proves nothing. */
let pertes = 0;

let sonde: ReturnType<typeof setInterval> | undefined;

/** While the connection is lost, ping the public /healthz: any answer means the server is back. */
async function sonder() {
  const avant = pertes;
  try {
    await fetch('/healthz', { cache: 'no-store' });
    if (pertes === avant) definirPerdue(false);
  } catch {
    /* still unreachable: the next tick tries again */
  }
}

function definirPerdue(valeur: boolean) {
  // An in-flight response can arrive after `offline`; it cannot restore the connection.
  valeur = valeur || horsReseau();
  if (perdue === valeur) return;
  perdue = valeur;
  if (valeur) {
    pertes++;
    sonde = setInterval(() => void sonder(), 3000);
  } else if (sonde !== undefined) {
    clearInterval(sonde);
    sonde = undefined;
  }
  abonnes.forEach((f) => f());
}

if (typeof window !== 'undefined') {
  if (perdue) sonde = setInterval(() => void sonder(), 3000);
  if (!dansLApp) window.addEventListener('offline', () => definirPerdue(true));
  window.addEventListener('online', () => definirPerdue(false));
}

/** True while the connection is lost (banner shown, writing buttons disabled). */
export function useConnexionPerdue(): boolean {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => perdue,
  );
}

export class ErreurApi extends Error {
  constructor(
    public statut: number,
    message: string,
    public code?: string,
    /** Structured refusal fields, when an API provides a cause or a field to explain. */
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** JSON call to the backend. 401 means the session ended: go back through the sign-in. */
export async function appeler<T>(methode: string, chemin: string, corps?: unknown, delaiMs?: number, annuler?: AbortSignal): Promise<T> {
  let reponse: Response;
  const avant = pertes;
  const delai = delaiMs === undefined ? undefined : AbortSignal.timeout(delaiMs);
  const signal = annuler && delai ? AbortSignal.any([annuler, delai]) : (annuler ?? delai);
  try {
    reponse = await fetch(chemin, {
      method: methode,
      headers: corps === undefined ? undefined : { 'content-type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      credentials: 'same-origin',
      signal,
    });
  } catch {
    // A deadline we set ourselves is not a lost connection.
    if (annuler?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (delai?.aborted) throw new ErreurApi(0, 'Délai dépassé.');
    definirPerdue(true);
    throw new ErreurApi(0, 'Connexion perdue.');
  }
  // A reply that left the server before the connection dropped must not clear the loss declared since.
  if (pertes === avant) definirPerdue(false);
  if (reponse.status === 401) {
    window.location.assign('/'); // the server guard sends us to the sign-in
    throw new ErreurApi(401, 'Non authentifié.');
  }
  const texte = await reponse.text();
  let json: Record<string, unknown> = {};
  try {
    json = texte ? (JSON.parse(texte) as Record<string, unknown>) : {};
  } catch (erreur) {
    // Error pages may be HTML: preserve their HTTP status for the caller.
    if (reponse.ok) throw erreur;
  }
  if (!reponse.ok) {
    throw new ErreurApi(
      reponse.status,
      typeof json.message === 'string' ? json.message : 'Erreur.',
      typeof json.code === 'string' ? json.code : undefined,
      json,
    );
  }
  return json as T;
}

export const lire = <T,>(chemin: string, signal?: AbortSignal) => appeler<T>('GET', chemin, undefined, undefined, signal);

/** Closes the session, then goes where the server says (the login page). */
export async function deconnecter(): Promise<void> {
  const r = await appeler<{ loginUrl: string }>('POST', '/api/auth/logout');
  window.location.assign(r.loginUrl);
}

/**
 * Uploads one file (multipart, field « fichier ») with a progress callback — `fetch` cannot report an
 * upload. `annuler()` aborts it. A network failure lands in the shared « connexion perdue » state.
 */
export function envoyerFichier<T>(
  chemin: string,
  fichier: File,
  surProgres: (pourcent: number) => void,
  methode: 'PUT' | 'POST' = 'PUT',
  /** Form fields sent before the file: the server reads them before the stream. */
  champs: Record<string, string> = {},
): { promesse: Promise<T>; annuler: () => void } {
  const xhr = new XMLHttpRequest();
  const avant = pertes;
  const promesse = new Promise<T>((resolve, reject) => {
    xhr.open(methode, chemin);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) surProgres(Math.min(99, Math.floor((e.loaded / e.total) * 100)));
    };
    xhr.onerror = () => {
      definirPerdue(true);
      reject(new ErreurApi(0, 'Connexion perdue.'));
    };
    xhr.onabort = () => reject(new ErreurApi(-1, 'Envoi annulé.'));
    xhr.onload = () => {
      if (pertes === avant) definirPerdue(false);
      if (xhr.status === 401) {
        window.location.assign('/');
        return reject(new ErreurApi(401, 'Non authentifié.'));
      }
      let json: Record<string, unknown> = {};
      try {
        json = xhr.responseText ? (JSON.parse(xhr.responseText) as Record<string, unknown>) : {};
      } catch {
        /* not JSON: the status speaks */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(json as T);
      reject(
        new ErreurApi(
          xhr.status,
          typeof json.message === 'string' ? json.message : 'Erreur.',
          typeof json.code === 'string' ? json.code : undefined,
          json,
        ),
      );
    };
    const corps = new FormData();
    for (const [nom, valeur] of Object.entries(champs)) corps.append(nom, valeur);
    corps.append('fichier', fichier);
    xhr.send(corps);
  });
  return { promesse, annuler: () => xhr.abort() };
}
