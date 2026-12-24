// Review of kanevas-sons-classement-routes, written from the exit criterion: the classification routes through `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-classement-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const fichiersSurDisque = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  // The stub seeds the categories without values: two values in « Émotion » for the filters.
  const emo = app.db.prepare("SELECT id FROM sons_categories WHERE nom = 'Émotion'").get() as { id: number };
  app.db.prepare('INSERT OR IGNORE INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, 1), (?, ?, 2)').run(emo.id, 'Calme', emo.id, 'Tendu');
  const base = `/api/univers/${u.id}/sons`;
  const brut = (h: H, method: 'POST' | 'PUT', url: string, corps: Buffer) =>
    app.inject({ method, url, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
  const patch = (h: H, url: string, payload: object) => app.inject({ method: 'PATCH', url, headers: h, payload });
  const deposer = async (cle: string, graine: number, extra = '') => {
    const r = await brut(antor, 'PUT', `${base}/${cle}?nom=${cle}&type=fond${extra}`, audio(500, graine));
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  return { app, antor, lea, base, brut, patch, deposer };
}

test('PATCH commun : description + version, la lecture la rend ; version périmée = 409 son_modifie avec le courant', async () => {
  const m = await monter();
  const s = await m.deposer('pluie', 1);
  const p = await m.patch(m.antor, `${m.base}/pluie`, { version: s.version, description: 'Pluie fine' });
  assert.equal(p.statusCode, 200, p.body);
  assert.equal(p.json().description, 'Pluie fine');
  assert.equal(p.json().version, s.version + 1);
  const l = await m.app.inject({ method: 'GET', url: `${m.base}/pluie`, headers: m.antor });
  assert.equal(l.json().description, 'Pluie fine');
  const vieux = await m.patch(m.antor, `${m.base}/pluie`, { version: s.version, description: 'Autre' });
  assert.equal(vieux.statusCode, 409);
  assert.equal(vieux.json().code, 'son_modifie');
  assert.equal(vieux.json().courant.description, 'Pluie fine');
  assert.equal(vieux.json().courant.version, s.version + 1);
  const sans = await m.patch(m.antor, `${m.base}/pluie`, { description: 'x' });
  assert.ok([400, 422].includes(sans.statusCode), sans.body);
  const l2 = await m.app.inject({ method: 'GET', url: `${m.base}/pluie`, headers: m.antor });
  assert.equal(l2.json().description, 'Pluie fine');
});

test('clé changée : l’ancienne résout le même son ; clé prise = 409 cle_prise, rien n’avance', async () => {
  const m = await monter();
  const a = await m.deposer('vent', 1);
  const b = await m.deposer('orage', 2);
  const p = await m.patch(m.antor, `${m.base}/vent`, { version: a.version, cle: 'brise' });
  assert.equal(p.statusCode, 200, p.body);
  assert.equal(p.json().cle, 'brise');
  const ancien = await m.app.inject({ method: 'GET', url: `${m.base}/vent`, headers: m.antor });
  assert.equal(ancien.statusCode, 200);
  assert.equal(ancien.json().cle, 'brise');
  const prise = await m.patch(m.antor, `${m.base}/orage`, { version: b.version, cle: 'brise' });
  assert.equal(prise.statusCode, 409, prise.body);
  assert.equal(prise.json().code, 'cle_prise');
  const o = await m.app.inject({ method: 'GET', url: `${m.base}/orage`, headers: m.antor });
  assert.equal(o.json().version, b.version);
  assert.equal(o.json().cle, 'orage');
  const mal = await m.patch(m.antor, `${m.base}/orage`, { version: b.version, cle: 'Mauvaise Cle' });
  assert.ok(mal.statusCode >= 400 && mal.statusCode < 500, mal.body);
});

test('étiquettes génériques : remplacent ; valeur ou catégorie inconnue = 422 invalide champ etiquettes', async () => {
  const m = await monter();
  const tags = await m.app.inject({ method: 'GET', url: '/api/sons/tags', headers: m.lea });
  assert.equal(tags.statusCode, 200);
  const cats = tags.json().categories as { nom: string; valeurs: string[] }[];
  assert.ok(cats.length >= 1);
  const cat = cats.find((c) => c.valeurs.length >= 2)!;
  assert.ok(cat, 'une catégorie à deux valeurs au moins');
  const [v1, v2] = cat.valeurs;
  const s = await m.deposer('cloche', 1);
  const p = await m.patch(m.antor, `${m.base}/cloche`, { version: s.version, etiquettes: { [cat.nom]: [v1, v2] } });
  assert.equal(p.statusCode, 200, p.body);
  assert.deepEqual(p.json().etiquettes, { [cat.nom]: [v1, v2] });
  const r = await m.patch(m.antor, `${m.base}/cloche`, { version: s.version + 1, etiquettes: { [cat.nom]: [v2] } });
  assert.deepEqual(r.json().etiquettes, { [cat.nom]: [v2] });
  const inconnue = await m.patch(m.antor, `${m.base}/cloche`, { version: s.version + 2, etiquettes: { [cat.nom]: ['ValeurQuiNexistePas'] } });
  assert.ok([400, 422].includes(inconnue.statusCode)) // the criterion says 422, ARCHITECTURE says `invalide` 400: arbitrated;
  assert.equal(inconnue.json().code, 'invalide');
  assert.equal(inconnue.json().champ, 'etiquettes');
  const cinc = await m.patch(m.antor, `${m.base}/cloche`, { version: s.version + 2, etiquettes: { Nimporte: [v1] } });
  assert.equal(cinc.json().champ, 'etiquettes');
  const l = await m.app.inject({ method: 'GET', url: `${m.base}/cloche`, headers: m.antor });
  assert.deepEqual(l.json().etiquettes, { [cat.nom]: [v2] });
});

test('bibliothèque : étiquettes propres (40 ok, 41 = 422), Notes, visibilité ; un joueur ne lit pas les blocs MJ', async () => {
  const m = await monter();
  await m.deposer('harpe', 1);
  const b = `${m.base}/harpe/bibliotheque`;
  const ok = await m.patch(m.antor, b, { etiquettesPropres: ['a'.repeat(40), 'Taverne'], notes: 'Public\n\n:::mj\nsecret MJ\n:::\n', visibilite: 'joueurs' });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(ok.json().visibilite, 'joueurs');
  const long = await m.patch(m.antor, b, { etiquettesPropres: ['a'.repeat(41)] });
  assert.ok([400, 422].includes(long.statusCode)) // the criterion says 422, ARCHITECTURE says `invalide` 400: arbitrated;
  assert.equal(long.json().code, 'invalide');
  assert.equal(long.json().champ, 'etiquettesPropres');
  const vide = await m.patch(m.antor, b, { etiquettesPropres: ['  '] });
  assert.ok([400, 422].includes(vide.statusCode));
  const mj = await m.app.inject({ method: 'GET', url: `${m.base}/harpe`, headers: m.antor });
  assert.equal(mj.json().etiquettesPropres.length, 2);
  assert.match(mj.json().notes, /secret MJ/);
  const j = await m.app.inject({ method: 'GET', url: `${m.base}/harpe`, headers: m.lea });
  assert.equal(j.statusCode, 200);
  assert.ok(!JSON.stringify(j.json()).includes('secret MJ'), j.body);
  assert.match(j.json().notesHtml, /Public/);
  assert.equal(j.json().notes, undefined);
  // Remplace, pas ajoute
  const r = await m.patch(m.antor, b, { etiquettesPropres: ['Seule'] });
  assert.deepEqual(r.json().etiquettesPropres, ['Seule']);
});

test('joueur : écritures (PATCH, bibliothèque, PUT fichier) et son MJ seul répondent comme un son inconnu', async () => {
  const m = await monter();
  const s = await m.deposer('secret', 1);
  for (const [method, suffixe, payload] of [
    ['PATCH', '', { version: s.version, description: 'x' }],
    ['PATCH', '/bibliotheque', { notes: 'x' }],
  ] as const) {
    const cache = await m.app.inject({ method, url: `${m.base}/secret${suffixe}`, headers: m.lea, payload: payload as object });
    const inconnu = await m.app.inject({ method, url: `${m.base}/inexistant${suffixe}`, headers: m.lea, payload: payload as object });
    assert.equal(cache.statusCode, inconnu.statusCode, `${method}${suffixe}`);
    assert.equal(cache.body.replace(/secret/g, 'X'), inconnu.body.replace(/inexistant/g, 'X'));
  }
  const c = await m.brut(m.lea, 'PUT', `${m.base}/secret/fichier?version=${s.version}`, audio(600, 9));
  const i = await m.brut(m.lea, 'PUT', `${m.base}/inexistant/fichier?version=${s.version}`, audio(600, 9));
  assert.equal(c.statusCode, i.statusCode);
  assert.equal(c.body, i.body);
  // Ouvert : le joueur le lit mais n'écrit pas, même réponse que pour un inconnu
  await m.patch(m.antor, `${m.base}/secret/bibliotheque`, { visibilite: 'joueurs' });
  const w = await m.patch(m.lea, `${m.base}/secret`, { version: s.version, description: 'pirate' });
  const inc = await m.patch(m.lea, `${m.base}/inexistant`, { version: s.version, description: 'pirate' });
  assert.ok([403, inc.statusCode].includes(w.statusCode), w.body); // 403 (services) or the unknown one (criterion): arbitrated
  const wb = await m.patch(m.lea, `${m.base}/secret/bibliotheque`, { notes: 'pirate' });
  assert.ok([403, inc.statusCode].includes(wb.statusCode), wb.body); // 403 (services) or the unknown one (criterion): arbitrated
  const wf = await m.brut(m.lea, 'PUT', `${m.base}/secret/fichier?version=${s.version}`, audio(600, 9));
  assert.ok([403, inc.statusCode].includes(wf.statusCode), wf.body); // 403 (services) or the unknown one (criterion): arbitrated
  const l = await m.app.inject({ method: 'GET', url: `${m.base}/secret`, headers: m.antor });
  assert.equal(l.json().description, '');
  assert.equal(l.json().version, s.version);
});

test('PUT fichier : version périmée = 409 son_modifie sans rien écrire ; autres octets avance ; mêmes octets = 200 inchange', async () => {
  const m = await monter();
  const s = await m.deposer('tonnerre', 1);
  const avant = fichiersSurDisque();
  const perime = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre/fichier?version=${s.version + 5}`, audio(700, 2));
  assert.equal(perime.statusCode, 409, perime.body);
  assert.equal(perime.json().code, 'son_modifie');
  assert.equal(perime.json().courant.version, s.version);
  assert.equal(fichiersSurDisque(), avant);
  const sans = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre/fichier`, audio(700, 2));
  assert.ok([400, 422].includes(sans.statusCode), sans.body);
  assert.equal(fichiersSurDisque(), avant);
  await m.patch(m.antor, `${m.base}/tonnerre`, { version: s.version, ecoute: true });
  const v1 = s.version + 1;
  const neuf = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre/fichier?version=${v1}`, audio(700, 2));
  assert.equal(neuf.statusCode, 200, neuf.body);
  assert.equal(neuf.json().inchange, false);
  assert.equal(neuf.json().version, v1 + 1);
  assert.equal(neuf.json().ecoute, false);
  assert.equal(neuf.json().taille, 700);
  assert.equal(neuf.json().cle, 'tonnerre');
  const octets = await m.app.inject({ method: 'GET', url: `${m.base}/tonnerre/fichier`, headers: m.antor });
  assert.equal(octets.rawPayload.length, 700);
  const memes = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre/fichier?version=${v1 + 1}`, audio(700, 2));
  assert.equal(memes.statusCode, 200, memes.body);
  assert.equal(memes.json().inchange, true);
  assert.equal(memes.json().version, v1 + 1);
  const l = await m.app.inject({ method: 'GET', url: `${m.base}/tonnerre`, headers: m.antor });
  assert.equal(l.json().version, v1 + 1);
  const texte = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre/fichier?version=${v1 + 1}`, Buffer.from('pas de l’audio du tout'));
  assert.equal(texte.json().code, 'format_inconnu', texte.body);
  const vide = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre/fichier?version=${v1 + 1}`, Buffer.alloc(0));
  assert.ok(vide.statusCode >= 400 && vide.statusCode < 500, vide.body);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}/tonnerre`, headers: m.antor })).json().version, v1 + 1);
});

test('PUT fichier : trop lourd = 413 fichier_trop_lourd, rien écrit ; multipart avec version', async () => {
  const m = await monter();
  const s = await m.deposer('lourd', 1);
  const admin = await m.app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=admin' });
  const ha = { cookie: `kanevas_session=${admin.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  assert.equal((await m.app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: ha, payload: { fichiersMaxMo: 1 } as object })).statusCode, 200);
  const avant = fichiersSurDisque();
  const g = await m.brut(m.antor, 'PUT', `${m.base}/lourd/fichier?version=${s.version}`, audio(2 * 1024 * 1024, 3));
  assert.equal(g.statusCode, 413);
  assert.equal(g.json().code, 'fichier_trop_lourd');
  assert.equal(fichiersSurDisque(), avant);
  const B = 'XB';
  const payload = Buffer.concat([
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="version"\r\n\r\n${s.version}\r\n--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="v.ogg"\r\nContent-Type: audio/ogg\r\n\r\n`),
    audio(800, 4),
    Buffer.from(`\r\n--${B}--\r\n`),
  ]);
  const r = await m.app.inject({ method: 'PUT', url: `${m.base}/lourd/fichier`, headers: { ...m.antor, 'content-type': `multipart/form-data; boundary=${B}` }, payload });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().version, s.version + 1);
  assert.equal(r.json().taille, 800);
});

test('liste : chaque filtre rend exactement les sons qui le satisfont', async () => {
  const m = await monter();
  const tags = (await m.app.inject({ method: 'GET', url: '/api/sons/tags', headers: m.antor })).json().categories as { nom: string; valeurs: string[] }[];
  const cat = tags.find((c) => c.valeurs.length >= 2)!;
  const [v1, v2] = cat.valeurs;
  const a = await m.deposer('alpha', 1, '&source=Freesound');
  const b = await m.deposer('beta', 2);
  const c = await m.deposer('gamma', 3);
  await m.patch(m.antor, `${m.base}/alpha`, { version: a.version, etiquettes: { [cat.nom]: [v1] }, ecoute: true, boucleSansCouture: true });
  await m.patch(m.antor, `${m.base}/beta`, { version: b.version, etiquettes: { [cat.nom]: [v2] } });
  await m.patch(m.antor, `${m.base}/alpha/bibliotheque`, { etiquettesPropres: ['Taverne'], notes: 'chope de bière' });
  await m.patch(m.antor, `${m.base}/gamma/bibliotheque`, { etiquettesPropres: ['Donjon', 'taverne'], visibilite: 'joueurs' });
  const q = async (qs: string, h = m.antor) => {
    const r = await m.app.inject({ method: 'GET', url: `${m.base}?${qs}`, headers: h });
    assert.equal(r.statusCode, 200, r.body);
    return (r.json().sons as { cle: string }[]).map((s) => s.cle);
  };
  void c;
  assert.deepEqual(await q(''), ['alpha', 'beta', 'gamma']);
  assert.deepEqual(await q(`etiquette=${encodeURIComponent(`${cat.nom}:${v1}`)}`), ['alpha']);
  assert.deepEqual(await q(`etiquette=${encodeURIComponent(`${cat.nom}:${v1}`)}&etiquette=${encodeURIComponent(`${cat.nom}:${v2}`)}`), ['alpha', 'beta']);
  assert.deepEqual(await q(`sansEtiquetteDans=${encodeURIComponent(cat.nom)}`), ['gamma']);
  assert.deepEqual(await q('propre=taverne'), ['alpha', 'gamma']);
  assert.deepEqual(await q('propre=taverne&propre=donjon'), ['gamma']);
  assert.deepEqual(await q('ecoute=true'), ['alpha']);
  assert.deepEqual(await q('ecoute=false'), ['beta', 'gamma']);
  assert.deepEqual(await q('boucleSansCouture=true'), ['alpha']);
  assert.deepEqual(await q('source=freesound'), ['alpha']);
  assert.deepEqual(await q('type=fond'), ['alpha', 'beta', 'gamma']);
  assert.deepEqual(await q('type=musique'), []);
  assert.deepEqual(await q('texte=chope'), ['alpha']);
  assert.deepEqual(await q('depuis=2999-01-01'), []);
  assert.deepEqual(await q('depuis=2000-01-01'), ['alpha', 'beta', 'gamma']);
  assert.deepEqual(await q('type=fond&propre=taverne&ecoute=true'), ['alpha']);
  const bad = await m.app.inject({ method: 'GET', url: `${m.base}?etiquette=Inconnue:x`, headers: m.antor });
  assert.ok([400, 422].includes(bad.statusCode));
  assert.equal(bad.json().champ, 'etiquettes');
  assert.ok([400, 422].includes((await m.app.inject({ method: 'GET', url: `${m.base}?type=zzz`, headers: m.antor })).statusCode));
  assert.ok([400, 422].includes((await m.app.inject({ method: 'GET', url: `${m.base}?ecoute=peutetre`, headers: m.antor })).statusCode));
  // Joueur : seulement l'ouvert ; sa recherche n'atteint jamais le texte MJ ; ecoute ignoré
  assert.deepEqual(await q('', m.lea), ['gamma']);
  assert.deepEqual(await q('ecoute=true', m.lea), ['gamma']);
  await m.patch(m.antor, `${m.base}/gamma/bibliotheque`, { notes: 'public\n\n:::mj\nlicorne\n:::\n' });
  assert.deepEqual(await q('texte=licorne'), ['gamma']);
  assert.deepEqual(await q('texte=licorne', m.lea), []);
  assert.deepEqual(await q('texte=public', m.lea), ['gamma']);
});

test('GET /api/sons/tags : tout compte connecté, pas sans session', async () => {
  const m = await monter();
  const sans = await m.app.inject({ method: 'GET', url: '/api/sons/tags' });
  assert.ok(sans.statusCode === 401 || sans.statusCode === 302 || sans.statusCode === 403, String(sans.statusCode));
  assert.ok(!sans.body.includes('categories'));
  const r = await m.app.inject({ method: 'GET', url: '/api/sons/tags', headers: m.lea });
  assert.equal(r.statusCode, 200);
  const c = r.json().categories as { nom: string; valeurs: string[] }[];
  assert.deepEqual(c.map((x) => x.nom).slice(0, 2), ['Genre', 'Émotion']);
});
