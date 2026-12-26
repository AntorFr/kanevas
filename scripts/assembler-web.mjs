// Assembles the web archive of a version (AD-web-publie-2, 4): the one place that lists its pieces.
// Usage: node scripts/assembler-web.mjs <dest> <version>   (from a repository whose `npm run build` has run)
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const [dest, version] = process.argv.slice(2);
if (!dest || !version || process.argv.length > 4) {
  console.error('usage: node scripts/assembler-web.mjs <dest> <version>');
  process.exit(2);
}
if (!existsSync(join(racine, 'dist/server.js')) || !existsSync(join(racine, 'dist/public/index.html'))) {
  console.error('assembler-web: dist/ is not built (run `npm run build` first).');
  process.exit(1);
}

const cible = resolve(dest);
mkdirSync(cible, { recursive: true });
// The pieces, each named by a literal (AD-sous-systeme-5): the source in the repository, then its place in the archive.
mkdirSync(join(cible, 'scripts'), { recursive: true });
cpSync(join(racine, 'dist'), join(cible, 'dist'), { recursive: true });
cpSync(join(racine, 'package.json'), join(cible, 'package.json'));
cpSync(join(racine, 'package-lock.json'), join(cible, 'package-lock.json'));
cpSync(join(racine, 'scripts/faux-setup-token.mjs'), join(cible, 'scripts/faux-setup-token.mjs'));
cpSync(join(racine, 'scripts/lancer-bouchon.mjs'), join(cible, 'lancer-bouchon.mjs'));
writeFileSync(join(cible, 'VERSION'), `${version}\n`);
