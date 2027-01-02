import { type ChildProcess, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delai } from 'node:timers/promises';

// Starts the real server (`src/server.ts`) for a test. A port chosen then released can be taken by another process of the
// suite before the server listens on it: that exit is retried on another port, any other one fails with what was written.

const ESSAIS = 5;
const DELAI_DEMARRAGE = 90_000;
const FIN_DE_SORTIE = 4000;

/** A port that is free now; nothing reserves it. */
export function portLibre(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
  });
}

export interface ServeurVrai {
  base: string;
  arreter: () => void;
}

/**
 * `envPour` gives the environment for an address (the return URIs depend on the port); `PORT` is added here and its values
 * are never quoted in an error. `choisirPort` is called once per attempt.
 */
export async function lancerServeur(
  envPour: (base: string) => NodeJS.ProcessEnv,
  choisirPort: () => Promise<number> = portLibre,
): Promise<ServeurVrai> {
  for (let essai = 1; ; essai++) {
    const port = await choisirPort();
    const base = `http://127.0.0.1:${port}`;
    const child: ChildProcess = spawn('node', ['--import', 'tsx', 'src/server.ts'], {
      env: { ...envPour(base), PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    // Both pipes are read all along: a full one would block the server.
    let sortie = '';
    let ecoute = false;
    let ferme = false;
    const lire = (morceau: string) => {
      sortie += morceau;
      ecoute ||= sortie.includes('Server listening at');
      sortie = sortie.slice(-FIN_DE_SORTIE);
    };
    child.stdout!.setEncoding('utf8').on('data', lire);
    child.stderr!.setEncoding('utf8').on('data', lire);
    child.on('error', (e) => lire(e.message));
    // `close`, not `exit`: the end of the output is only there once the pipes are drained.
    child.once('close', () => (ferme = true));
    const arreter = () => void child.kill('SIGKILL');

    const fin = Date.now() + DELAI_DEMARRAGE;
    while (!ferme && Date.now() < fin) {
      // Not before our own server says it listens: whoever holds the port could answer in its place.
      if (ecoute) {
        try {
          if ((await fetch(`${base}/healthz`)).ok) return { base, arreter };
        } catch {
          /* not ready yet */
        }
      }
      await delai(250);
    }
    if (!ferme) {
      arreter();
      throw new Error(`le serveur n'a pas démarré en 90 s ; fin de sa sortie :\n${sortie}`);
    }
    if (!sortie.includes('EADDRINUSE') || essai === ESSAIS) {
      throw new Error(`le serveur est sorti avant de répondre (essai ${essai}) ; fin de sa sortie :\n${sortie}`);
    }
  }
}
