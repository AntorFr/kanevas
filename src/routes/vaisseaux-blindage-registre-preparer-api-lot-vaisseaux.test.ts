// Review tests of the optional `preparer` hook (blindage_renforce row may omit puissance / masse, AD-blindage-1).
// Panne named: the hook must apply to this effect only, and an omitted cost must replay as « inchangé » (stored 0 = read 0).
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { startServer, type Any, type Server } from './serveur-lot-vaisseaux.ts';
import { PARTIES_CARTE_SPATIALE } from '../outils/swn/monde-carte-spatiale.ts';

const servers: Server[] = [];
after(() => servers.forEach((s) => s.stop()));

const el = { cout: 0, puissance: 0, masse: 0, x_cout: false, x_puissance: false, x_masse: false, pv: 0, ca: 0, limite: 1 };
const coque = { cout: 300000, pv: 20, ca: 12, puissance: 20, masse: 20, emports: 3, facteur_cout: 1, facteur_puissance: 1, facteur_masse: 1, vitesse: 3, armure: 5 };
const sans = (o: Any): Any => { const c = { ...o }; delete c.puissance; delete c.masse; return c; };
const cat = (version: string, modifications: Any[]): Any => ({
  catalogue: 'swn/vaisseaux', version,
  coques: [{ cle: 'fregate-r', nom: 'Frégate R', classe: 2, ...coque }], amenagements: [], armes: [], modifications,
});

async function monde() {
  const srv = await startServer(undefined, PARTIES_CARTE_SPATIALE);
  servers.push(srv);
  const r = await fetch(`${srv.base}/connexion-bouchon`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'compte=antor' });
  const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  const get = async (chemin: string, corps?: unknown) => {
    const rep = await fetch(srv.base + chemin, { method: corps === undefined ? 'GET' : 'POST', headers: { cookie, ...(corps === undefined ? {} : { 'content-type': 'application/json' }) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const texte = await rep.text();
    return { status: rep.status, json: JSON.parse(texte) as Any, texte };
  };
  const E = ((await get('/api/univers')).json as Any[]).find((u) => u.nom === "Éneria d'essai").id as number;
  return { post: (c: unknown) => get(`/api/univers/${E}/outils/swn/vaisseaux/catalogue/application`, c) };
}

describe('blindage renforcé : la ligne sans coût (crochet preparer)', () => {
  it('rejouée à l’identique : « inchangé », pas « modifié » ; avec 0 et 0 explicites : aussi inchangé', async () => {
    const m = await monde();
    const ligne = { cle: 'b', nom: 'B', ...el, effet: 'blindage_renforce', valeur: 0 };
    const a = await m.post(cat('p-1', [sans(ligne)]));
    assert.equal(a.json.natures.modifications.ajoutes, 1, a.texte);
    const b = await m.post(cat('p-2', [sans(ligne)]));
    assert.equal(b.json.natures.modifications.inchanges, 1, b.texte);
    const c = await m.post(cat('p-3', [ligne]));
    assert.equal(c.json.natures.modifications.inchanges, 1, c.texte);
  });

  it('autre effet sans puissance ni masse : toujours refusé (champ puissance) ; effet absent aussi ; blindage avec puissance nulle (null) refusé', async () => {
    const m = await monde();
    const base = { nom: 'X', ...el };
    const r = await m.post(cat('p-4', [
      sans({ cle: 'o', ...base, effet: 'soutes_optimisees_livre' }),
      sans({ cle: 's', ...base }),
      { cle: 'bn', ...base, effet: 'blindage_renforce', valeur: 0, puissance: null },
      sans({ cle: 'ok', ...base, effet: 'blindage_renforce', valeur: 0 }),
    ]));
    const par = Object.fromEntries((r.json.refus as Any[]).map((x) => [x.cle, x.champ]));
    assert.deepEqual(par, { o: 'puissance', s: 'puissance', bn: 'puissance' }, r.texte);
    assert.equal(r.json.natures.modifications.ajoutes, 1);
  });
});
