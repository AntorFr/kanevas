// A page of a `frontend/src` test, assembled once by Vite's `build`, in memory, and served by a local HTTP server. A Vite dev
// server sends hundreds of modules for each new page, too slow under the load of the suite, and may reload the page by itself.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname } from 'node:path';
import react from '@vitejs/plugin-react';
import { build, type Rollup } from 'vite';

const ENTREE = '\0page-assemblee-entree';
const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export interface PageAssemblee {
  /** `http://127.0.0.1:<port>`, without a trailing slash. */
  adresse: string;
  fermer(): Promise<void>;
}

/** The style sheets of the entry and of its static imports only: those of the screens loaded on demand would cover the page. */
function feuilles(entree: Rollup.OutputChunk, morceaux: Map<string, Rollup.OutputChunk>): string[] {
  const vus = new Set<string>();
  const css = new Set<string>();
  const suivre = (m: Rollup.OutputChunk): void => {
    if (vus.has(m.fileName)) return;
    vus.add(m.fileName);
    for (const nom of m.imports) {
      const importe = morceaux.get(nom);
      if (importe) suivre(importe);
    }
    for (const f of m.viteMetadata?.importedCss ?? []) css.add(f);
  };
  suivre(entree);
  return [...css];
}

/**
 * Builds `entree` (the source text of the page's entry, which may import `/src/…` of `racine`) and serves it: the built files by
 * their name, `/vide.html` as an empty page, the assembled page at any other address.
 */
export async function servirPageAssemblee(racine: string, entree: string): Promise<PageAssemblee> {
  const rendu = (await build({
    configFile: false,
    root: racine,
    logLevel: 'silent',
    worker: { format: 'es' },
    plugins: [
      react(),
      {
        name: 'page-assemblee',
        resolveId: (id) => (id === ENTREE ? ENTREE : null),
        load: (id) => (id === ENTREE ? entree : null),
      },
    ],
    build: { write: false, minify: false, rollupOptions: { input: ENTREE } },
  })) as Rollup.RollupOutput | Rollup.RollupOutput[];

  const produits = (Array.isArray(rendu) ? rendu : [rendu]).flatMap((r) => r.output);
  const fichiers = new Map(produits.map((p) => [`/${p.fileName}`, p.type === 'chunk' ? p.code : p.source]));
  const morceaux = new Map(produits.flatMap((p) => (p.type === 'chunk' ? [[p.fileName, p] as const] : [])));
  const depart = [...morceaux.values()].find((m) => m.isEntry && m.facadeModuleId === ENTREE);
  if (!depart) throw new Error('the assembled page has no entry chunk');
  const liens = feuilles(depart, morceaux).map((f) => `<link rel="stylesheet" href="/${f}">`).join('');
  const html = `<!doctype html><html lang="fr"><head>${liens}</head><body><div id="racine"></div><script type="module" src="/${depart.fileName}"></script></body></html>`;

  const serveur = createServer((req, res) => {
    const url = (req.url ?? '').split('?')[0]!;
    const fichier = fichiers.get(url);
    if (fichier !== undefined) {
      res.setHeader('content-type', TYPES[extname(url)] ?? 'application/octet-stream');
      return void res.end(fichier);
    }
    if (url.startsWith('/assets/')) return void res.writeHead(404).end();
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(url === '/vide.html' ? '<!doctype html><title>vide</title>' : html);
  });
  await new Promise<void>((ok, non) => {
    serveur.once('error', non);
    serveur.listen(0, '127.0.0.1', ok);
  });

  return {
    adresse: `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`,
    fermer: () =>
      new Promise<void>((ok, non) => {
        serveur.close((erreur) => (erreur ? non(erreur) : ok()));
        // Without it, `close` waits for the browser to let its connections go.
        serveur.closeAllConnections();
      }),
  };
}
