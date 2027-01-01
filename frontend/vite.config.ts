import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * Writes in index.html the files E-29's code needs, its hashed names being known by the build alone: E-28 fetches them before it
 * imports the code, since the browser keeps a failed import() for the life of the page (P-46: a new press of « Jouer » tries again).
 */
function codeDuJeu(): Plugin {
  return {
    name: 'kanevas-code-du-jeu',
    transformIndexHtml(_html, { bundle }) {
      if (!bundle) return; // the dev server: nothing is bundled
      const chunks = Object.values(bundle).filter((f) => f.type === 'chunk');
      const jeu = chunks.find((c) => c.moduleIds.some((m) => m.endsWith('/outils/battlemap/table/jeu.tsx')));
      if (!jeu) throw new Error('E-29 : morceau introuvable');
      // A chunk and all it imports statically.
      const avecImports = (depart: typeof chunks) => {
        const vus = new Set(depart);
        for (const c of vus) chunks.filter((d) => c.imports.includes(d.fileName)).forEach((d) => vus.add(d));
        return [...vus];
      };
      // What the page loads at its start is already there.
      const dejaLa = new Set(avecImports(chunks.filter((c) => c.isEntry)));
      const fichiers = avecImports([jeu])
        .filter((c) => !dejaLa.has(c))
        .flatMap((c) => [c.fileName, ...(c.viteMetadata?.importedCss ?? [])]);
      return [{ tag: 'meta', attrs: { name: 'kanevas-code-jeu', content: fichiers.map((f) => `/${f}`).join(' ') }, injectTo: 'head' }];
    },
  };
}

// The build lands in dist/public, next to the compiled server, which serves it (AD-57).
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), codeDuJeu()],
  build: { outDir: '../dist/public', emptyOutDir: true },
  // The core's render worker is a module worker (it imports the core's glue and its .wasm, carte-allure).
  worker: { format: 'es' },
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
