import { lookup as dnsLookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';
import { ErreurService } from '../erreurs.js';
import { ErreurFichierTropLourd } from '../reglages.js';

/**
 * The bytes of a file an agent names (AD-sons-mcp-1): either a `base64` string or an `adresse` the server fetches. Nothing but
 * the bytes leaves this module — no header, no status, no body of an error. The one outbound call of the sound tools, so it
 * reaches public addresses only: every address a name resolves to is checked, the connection is made to the address checked
 * (never a second resolution), and each of the 3 redirects at most is checked again.
 */

const REDIRECTIONS_MAX = 3;
const DELAI_MS = 30_000;

const NON_PUBLIQUES = new BlockList();
for (const [reseau, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) NON_PUBLIQUES.addSubnet(reseau, bits, 'ipv4');
for (const [reseau, bits] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['2001:db8::', 32]] as const) {
  NON_PUBLIQUES.addSubnet(reseau, bits, 'ipv6');
}

const refus = (message = 'Cette adresse n’est pas accessible.') => new ErreurService('invalide', message, 'adresse_refusee', 'adresse');

/** Whether an address literal is a public one; the IPv4 inside an IPv6 (mapped, NAT64) is judged as IPv4. */
export function adressePublique(adresse: string): boolean {
  const v = isIP(adresse);
  if (v === 0) return false;
  if (v === 4) return !NON_PUBLIQUES.check(adresse, 'ipv4');
  const bas = adresse.toLowerCase();
  const mappee = /^(?:::ffff:|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/.exec(bas);
  if (mappee) return adressePublique(mappee[1]!);
  const hex = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(bas);
  if (hex) {
    const a = parseInt(hex[1]!, 16);
    const b = parseInt(hex[2]!, 16);
    return adressePublique(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`);
  }
  return !NON_PUBLIQUES.check(adresse, 'ipv6');
}

/** The addresses a host names, every one of them public or the host is refused. */
async function adressesPubliques(hote: string): Promise<{ address: string; family: 4 | 6 }[]> {
  const nu = hote.startsWith('[') && hote.endsWith(']') ? hote.slice(1, -1) : hote;
  const f = isIP(nu);
  if (f !== 0) {
    if (!adressePublique(nu)) throw refus();
    return [{ address: nu, family: f as 4 | 6 }];
  }
  let trouvees: { address: string; family: number }[];
  try {
    trouvees = await dnsLookup(nu, { all: true });
  } catch {
    throw refus('Cette adresse ne répond pas.');
  }
  if (trouvees.length === 0 || !trouvees.every((a) => adressePublique(a.address))) throw refus();
  return trouvees.map((a) => ({ address: a.address, family: a.family as 4 | 6 }));
}

async function recuperer(url: URL, maxOctets: number, restantes: number, signal: AbortSignal): Promise<Buffer> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw refus('Seules les adresses http et https sont acceptées.');
  if (url.username !== '' || url.password !== '') throw refus();
  const cibles = await adressesPubliques(url.hostname);
  const cible = cibles[0]!;
  const module = url.protocol === 'https:' ? https : http;
  return new Promise<Buffer>((resolve, reject) => {
    const requete = module.request(
      url,
      {
        method: 'GET',
        signal,
        headers: { accept: 'audio/*,*/*;q=0.5', 'user-agent': 'kanevas' },
        // The connection goes to the address checked above, never to a second answer of the resolver.
        lookup: (_h, options, rappel) => {
          if ((options as { all?: boolean }).all) (rappel as unknown as (e: null, a: unknown) => void)(null, [cible]);
          else rappel(null, cible.address, cible.family);
        },
      },
      (reponse) => {
        const statut = reponse.statusCode ?? 0;
        if (statut >= 300 && statut < 400 && reponse.headers.location) {
          reponse.resume();
          if (restantes <= 0) return reject(refus('Trop de redirections.'));
          let suite: URL;
          try { suite = new URL(reponse.headers.location, url); } catch { return reject(refus()); }
          recuperer(suite, maxOctets, restantes - 1, signal).then(resolve, reject);
          return;
        }
        if (statut !== 200) {
          reponse.resume();
          return reject(new ErreurService('invalide', 'Le fichier n’a pas pu être récupéré à cette adresse.', 'adresse_injoignable', 'adresse'));
        }
        const declare = Number(reponse.headers['content-length']);
        if (Number.isFinite(declare) && declare > maxOctets) {
          reponse.destroy();
          return reject(new ErreurFichierTropLourd(maxOctets / 1024 / 1024));
        }
        const morceaux: Buffer[] = [];
        let n = 0;
        reponse.on('data', (m: Buffer) => {
          n += m.length;
          if (n > maxOctets) {
            reponse.destroy();
            reject(new ErreurFichierTropLourd(maxOctets / 1024 / 1024));
            return;
          }
          morceaux.push(m);
        });
        reponse.on('end', () => resolve(Buffer.concat(morceaux)));
        reponse.on('error', () => reject(new ErreurService('invalide', 'Le fichier n’a pas pu être récupéré à cette adresse.', 'adresse_injoignable', 'adresse')));
      },
    );
    requete.on('error', () => reject(new ErreurService('invalide', 'Le fichier n’a pas pu être récupéré à cette adresse.', 'adresse_injoignable', 'adresse')));
    requete.end();
  });
}

/** The bytes at an address (http/https, public hosts only, 3 redirects, 30 s, cut at `limiteMo`). */
export async function octetsDeAdresse(adresse: string, limiteMo: number): Promise<Buffer> {
  let url: URL;
  try { url = new URL(adresse); } catch { throw refus('Adresse invalide.'); }
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), DELAI_MS);
  try {
    return await recuperer(url, limiteMo * 1024 * 1024, REDIRECTIONS_MAX, controle.signal);
  } catch (e) {
    if (e instanceof ErreurService) throw e;
    throw new ErreurService('invalide', 'Le fichier n’a pas pu être récupéré à cette adresse.', 'adresse_injoignable', 'adresse');
  } finally {
    clearTimeout(minuteur);
  }
}

/** The bytes of a `base64` string: a string too long for the limit is refused before it is decoded. */
export function octetsDeBase64(base64: string, limiteMo: number): Buffer {
  if (base64.length > Math.ceil((limiteMo * 1024 * 1024 * 4) / 3) + 4) throw new ErreurFichierTropLourd(limiteMo);
  const propre = base64.replace(/^data:[^,]*;base64,/, '').replace(/\s+/g, '');
  if (propre === '' || !/^[A-Za-z0-9+/_-]*={0,2}$/.test(propre)) {
    throw new ErreurService('invalide', 'Le contenu base64 est invalide.', 'base64_invalide', 'base64');
  }
  const octets = Buffer.from(propre, 'base64');
  if (octets.length > limiteMo * 1024 * 1024) throw new ErreurFichierTropLourd(limiteMo);
  return octets;
}

/** One of `adresse` or `base64`, never both, never none. */
export async function octetsDeFichier(source: { adresse?: string; base64?: string }, limiteMo: number): Promise<Buffer> {
  if ((source.adresse === undefined) === (source.base64 === undefined)) {
    throw new ErreurService('invalide', 'Un fichier se donne par « adresse » ou par « base64 », l’un des deux.', undefined, 'fichier');
  }
  return source.adresse !== undefined ? octetsDeAdresse(source.adresse, limiteMo) : octetsDeBase64(source.base64!, limiteMo);
}
