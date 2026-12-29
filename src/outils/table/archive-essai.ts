// An archive as a tool makes one, for the tests of the displays: a small ZIP writer, and the display of the example session with
// its files. Not a test file.
import { crc32, deflateRawSync } from 'node:zlib';

import { FICHIER_MANIFESTE } from './seance/manifeste.js';
import { MANIFESTE_EXEMPLE } from './seance/exemples/seance-exemple.js';

/** One entry of an archive, and what a hostile one would declare of itself. */
export interface EntreeEssai { chemin: string | Buffer; octets?: string | Buffer; range?: boolean; mode?: number; drapeaux?: number; methode?: number; taille?: number; crc?: number }

/** The bytes of a ZIP archive holding these entries. */
export function zipEssai(entrees: readonly EntreeEssai[], note = ''): Buffer {
  const morceaux: Buffer[] = [];
  const table: Buffer[] = [];
  let position = 0;
  for (const e of entrees) {
    const octets = Buffer.from(e.octets ?? '');
    const nom = Buffer.from(e.chemin as string);
    const methode = e.methode ?? (e.range ? 0 : 8);
    const range = methode === 8 ? deflateRawSync(octets) : octets;
    const commun = Buffer.alloc(26);
    commun.writeUInt16LE(20, 0);
    commun.writeUInt16LE(e.drapeaux ?? 0x800, 2);
    commun.writeUInt16LE(methode, 4);
    commun.writeUInt32LE(e.crc ?? crc32(octets), 10);
    commun.writeUInt32LE(range.length, 14);
    commun.writeUInt32LE(e.taille ?? octets.length, 18);
    commun.writeUInt16LE(nom.length, 22);
    const tete = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), commun, nom, range]);
    const fin = Buffer.alloc(14);
    fin.writeUInt32LE(((e.mode ?? 0o100644) << 16) >>> 0, 6);
    fin.writeUInt32LE(position, 10);
    table.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x03', 'latin1'), commun, fin, nom]));
    morceaux.push(tete);
    position += tete.length;
  }
  const directoire = Buffer.concat(table);
  const fin = Buffer.alloc(18);
  fin.writeUInt16LE(entrees.length, 4);
  fin.writeUInt16LE(entrees.length, 6);
  fin.writeUInt32LE(directoire.length, 8);
  fin.writeUInt32LE(position, 12);
  fin.writeUInt16LE(Buffer.byteLength(note), 16);
  return Buffer.concat([...morceaux, directoire, Buffer.from('PK\x05\x06', 'latin1'), fin, Buffer.from(note)]);
}

/** The files of the display of the example session: a page, its script, its style, and a word in two files that says it changed. */
export const FICHIERS_ESSAI: Readonly<Record<string, string>> = {
  'index.html': `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Tableau</title><link rel="stylesheet" href="style/tableau.css"><h1 id="titre">…</h1><ol id="rangs"></ol><p id="tour"></p><p id="note"></p><button id="suite">Tour suivant</button><script type="module" src="tableau.js"></script></html>`,
  'tableau.js': `const dire = (id, t) => { document.getElementById(id).textContent = t; };
let recu = null;
addEventListener('message', (e) => {
  if (e.source !== parent || e.data?.type !== 'kanevas.artefact') return;
  recu = e.data;
  dire('titre', recu.reglages.titre ?? '');
  dire('tour', 'Tour ' + recu.etat.tour);
  dire('note', recu.etat.note_mj ?? '');
  document.getElementById('rangs').replaceChildren(...recu.etat.classement.map(({ nom, points }) => { const li = document.createElement('li'); li.textContent = nom + ' ' + points; return li; }));
});
document.getElementById('suite').onclick = () => parent.postMessage({ type: 'kanevas.artefact.demande', etat: { tour: recu.etat.tour + 1 } }, '*');
`,
  'style/tableau.css': 'body { font: 600 5vh system-ui; } #note:empty { display: none; }\n',
};

/** The archive of a display: its manifest at the root, then its files. */
export const archiveEssai = (manifeste: object = MANIFESTE_EXEMPLE, fichiers: Readonly<Record<string, string | Buffer>> = FICHIERS_ESSAI): Buffer =>
  zipEssai([{ chemin: FICHIER_MANIFESTE, octets: JSON.stringify(manifeste) }, ...Object.entries(fichiers).map(([chemin, octets]) => ({ chemin, octets }))]);
