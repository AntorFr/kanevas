import { Dices, Undo2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { CLASSES_VAISSEAU } from '../../../../../../src/outils/swn/seance/types-combat';
import type { AmorceVaisseau, EtatVaisseau, Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { POSTES, armesEnJeu, chiffres, vaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import type { DepartEnReserve } from '../../../table/seance/donnees/port';
import { ActionPoste, BlocTable, CaseTable, ChampTable, ChoixCible, ChoixVisibilite, ClavierNombre, Coche, PanneauTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { Cases, ClasseCible, PortraitDe, Reglee } from '../entites/commun';
import { NOMS_ATTRIBUTS, NOMS_CLASSES, NOMS_POSTES, VAISSEAU, des, portraitDe, signe } from '../entites/lecture';
import { useMedia, useMonde } from '../entites/monde';
import { DEGATS, ListeArmes, PanneauArme, PanneauChiffres, type AReglerVaisseau } from '../entites/regler-vaisseau';
import type { Scene } from './combat';
import { ligneImprovisee, nommer, surCombat, surNavire, type Improvise } from './gestes';
import {
  CRISES, EFFETS_CRISES, FUITE_MAX, NOMS_ACTIONS, chiffresCombat, ciblesDe, ditHors, estInstallation, formuleDegats, formuleJet, fuite, meneParJoueurs, naviresDe, nomDe, nomSysteme, opposables, ordre, prendraitAvec, reparables, visables,
  type Action, type NumeroCrise,
} from './lecture';

/** What is open over the fight. One at a time. */
export type Panneau =
  | { genre: 'ajout' }
  | { genre: 'coque' | 'reglages' | 'chiffres'; v: string }
  | { genre: 'arme'; v: string; arme: string | null }
  | { genre: 'cible'; tir: string; remplace?: string }
  | { genre: 'adversaire'; v: string; action: Action; membre: string | null; arme?: string }
  | { genre: 'poste'; v: string; membre: string | null }
  | { genre: 'crise'; tir?: string; sur: string; systeme: string | null; remplace?: string; tenezBon?: true; echange?: true }
  | { genre: 'jet'; jet: string }
  | { genre: 'systeme'; jet: string; remplace?: string };

const fermable = (s: Scene) => ({ onFermer: () => s.ouvrir(null) });

function Cibles({ s, l, onChoisir, onRate, choisies, nom }: { s: Scene; l: ReturnType<typeof ciblesDe>; onChoisir: (cle: string) => void; onRate?: () => void; choisies?: string[]; nom?: string }) {
  const monde = useMonde();
  const media = useMedia();
  const precision = (x: (typeof l)[number]): ReactNode => (x.classe === null ? x.precision : <><ClasseCible classe={x.classe} traits={x.traits} />{x.precision}</>);
  return <ChoixCible nom={nom} colonnes={6} cibles={l.map((x) => ({ cle: x.cle, nom: x.nom, camp: x.camp, precision: precision(x), eteint: x.hors, src: media(portraitDe(monde, x.cle)), impossible: !s.gestes.ouvert }))} onChoisir={onChoisir} onRate={onRate} choisies={choisies} />;
}

/** Whom a shot hits, and for how much. In any order: it is applied as soon as both are said, and the system too when it was aimed. */
function PanneauCible({ s, tir: nom, remplace }: { s: Scene; tir: string; remplace?: string }) {
  const { c, episode, gestes, ouvrir } = s;
  const t = c.e.tirs[nom];
  const [sur, setSur] = useState<string | null>(remplace === undefined ? t?.cible ?? null : null);
  const [brut, setBrut] = useState<number | null>(t?.degats ?? null);
  const [flak, setFlak] = useState<number | null>(t?.flak?.degats ?? null);
  const [systeme, setSysteme] = useState<string | null>(t?.systeme ?? null);
  if (!t) return null;
  const lu = { ...t, degats: brut, flak: t.flak && { ...t.flak, degats: flak } };
  const appliquer = (k: string | null, n: number | null, f: number | null, sys: string | null): void => {
    setSur(k); setBrut(n); setFlak(f); setSysteme(sys);
    if (k === null || n === null) return;
    const fixe = estInstallation(c, k);
    const pris = prendraitAvec(c, t, k, n, f);
    if (t.vise && pris > 0 && visables(c, k).length > 0 && (sys === null || !visables(c, k).includes(sys))) return;
    ouvrir(null);
    const dit = t.degats !== n || (t.flak !== null && t.flak.degats !== f);
    void gestes.jouer(
      ...(dit && remplace === undefined ? [surCombat(episode, 'tir_degats', { tir: nom, total: n, ...(f === null ? {} : { flak: f }) })] : []),
      surCombat(episode, 'regler', { tir: nom, ...(fixe ? { installation: k } : { sur: k }), ...(sys !== null && t.vise && pris > 0 && visables(c, k).length > 0 ? { systeme: sys } : {}) }, remplace === undefined ? {} : { remplace }),
    );
  };
  const rater = (): void => { ouvrir(null); void gestes.jouer(surCombat(episode, 'regler', { tir: nom, rate: true }, remplace === undefined ? {} : { remplace })); };
  const cibles = ciblesDe(c, lu, t.v).filter((x) => t.cible === null || x.cle === t.cible)
    .map((x) => ({ ...x, precision: brut === null || estInstallation(c, x.cle) ? x.precision : `${x.precision} · −${prendraitAvec(c, t, x.cle, brut, flak)} PV` }));
  const n = sur === null ? null : c.navire(sur);
  return (
    <PanneauTable titre={`${t.arme.nom} : sur qui, combien ?`} sousTitre={`${nomDe(c, t.par ?? t.v)}${t.vise ? ', tir visé : la moitié des dégâts, et un système' : ''}`} largeur={900} {...fermable(s)}>
      <div className="ts-esp-panneau">
        <Cibles s={s} l={cibles} choisies={sur === null ? [] : [sur]} onChoisir={(k) => appliquer(k, brut, flak, systeme)} onRate={rater} />
        {t.vise && n && (
          <section><h3>Système visé</h3>
            <div className="ts-esp-touches">{visables(c, sur!).map((id) => <ToucheTable key={id} choisie={systeme === id} onClick={() => appliquer(sur, brut, flak, id)}>{nomSysteme(n, id)}</ToucheTable>)}</div>
          </section>
        )}
        {remplace === undefined ? (
          <section><h3>{['Dégâts', formuleDegats(t)].filter(Boolean).join(' ')}, avant armure</h3>
            <div className="ts-esp-touches">{formuleDegats(t) !== null && <ToucheTable jet="combat" icone={Dices} disabled={!gestes.ouvert} onClick={() => { ouvrir(null); void gestes.jouer(surCombat(episode, 'tir_degats_lancer', { tir: nom })); }}>Lancer {des(t.arme.degats)}</ToucheTable>}
              {t.toucher === null && t.jet === null && <ToucheTable jet="combat" icone={Dices} disabled={!gestes.ouvert} onClick={() => { ouvrir(null); void gestes.jouer(surCombat(episode, 'tir_lancer', { tir: nom })); }}>Lancer pour toucher</ToucheTable>}</div>
            <ClavierNombre nom="Dégâts" de={0} a={19} colonnes={10} hauteur={48} choisi={brut} dit={(x) => `${x} dégâts`} autre={999} disabled={!gestes.ouvert} onChoisir={(x) => appliquer(sur, x, flak, systeme)} />
            {t.flak && <Reglee nom="Second jet de dégâts" sur="le meilleur des deux compte contre un chasseur"><Reglage famille="combat" saisie nom="Second jet de dégâts" valeur={flak ?? 0} maximum={999} onChange={setFlak} /></Reglee>}
          </section>
        ) : <ToucheTable icone={Undo2} disabled={!gestes.ouvert} onClick={() => { ouvrir(null); void gestes.annuler(remplace); }}>Reprendre aussi les dégâts</ToucheTable>}
      </div>
    </PanneauTable>
  );
}

function PanneauAdversaire({ s, p }: { s: Scene; p: Extract<Panneau, { genre: 'adversaire' }> }) {
  const { c, episode, gestes, ouvrir } = s;
  const fixe = estInstallation(c, p.v);
  const plus = p.membre === null ? {} : { pour: p.membre };
  const choisir = (k: string): void => {
    ouvrir(null);
    void gestes.jouer(p.arme === undefined ? surCombat(episode, 'agir', { vaisseau: p.v, action: p.action, contre: k }, plus) : surCombat(episode, 'esquive', { ...nommer(p.v, fixe), arme: p.arme, cible: k }, plus));
  };
  return (
    <PanneauTable titre={`${p.arme === undefined ? NOMS_ACTIONS[p.action] : 'Tirer, à esquiver'} : contre qui ?`} sousTitre={nomDe(c, p.v)} largeur={760} {...fermable(s)}>
      <Cibles s={s} l={opposables(c, p.v)} onChoisir={choisir} nom="Contre qui" />
    </PanneauTable>
  );
}

/** The ten crises, one key each, and the die that picks one. */
function PanneauCrise({ s, p }: { s: Scene; p: Extract<Panneau, { genre: 'crise' }> }) {
  const { c, episode, gestes, ouvrir } = s;
  const poser = (crise?: number): void => {
    const k = crise === undefined ? {} : { crise };
    ouvrir(null);
    void gestes.jouer(
      p.tir === undefined ? surCombat(episode, 'crise', { vaisseau: p.sur, ...k })
        : p.echange ? surCombat(episode, 'echanger', { tir: p.tir, ...k })
        : surCombat(episode, 'crise_a_la_place', { tir: p.tir, sur: p.sur, ...(p.systeme === null ? {} : { systeme: p.systeme }), ...k, ...(p.tenezBon ? { tenez_bon: true } : {}) }, p.remplace === undefined ? {} : { remplace: p.remplace }),
    );
  };
  return (
    <PanneauTable titre={p.tenezBon ? '« Tenez bon ! » : quelle crise ?' : 'Quelle crise ?'} sousTitre={nomDe(c, p.sur)} largeur={760} {...fermable(s)}
      outils={<ToucheTable jet="combat" icone={Dices} disabled={!gestes.ouvert} onClick={() => poser()}>Lancer 1d10</ToucheTable>}>
      <div className="ts-esp-panneau">
        <div className="ts-esp-crises">
          {(Object.keys(CRISES).map(Number) as NumeroCrise[]).map((k) => <ActionPoste key={k} nom={`${k}. ${CRISES[k].nom}`} prix={CRISES[k].aigue ? 'aiguë' : undefined} jet={EFFETS_CRISES[k]} onToucher={() => poser(k)} />)}
        </div>
        {p.tir !== undefined && !p.echange && <ToucheTable onClick={() => ouvrir(null)}>Pas de crise, garder les dégâts</ToucheTable>}
      </div>
    </PanneauTable>
  );
}

/** A roll set by hand: what it adds, what it must reach, and its outcome when the GM says so. */
function PanneauJet({ s, jet }: { s: Scene; jet: string }) {
  const { c, episode, gestes, ouvrir } = s;
  const j = c.e.jets[jet];
  if (!j) return null;
  const regler = (donnees: Record<string, unknown>): void => void gestes.jouer(surCombat(episode, 'jet_regler', { jet, ...donnees }));
  const fiche = j.action === 'depasser' || j.action === 'crise' ? c.fiche(j.par) : null;
  const mods = (fiche?.mods ?? {}) as Record<string, number>;
  const competences = ((Array.isArray(fiche?.competences) ? fiche.competences : []) as { cle: string; nom?: string; niveau?: number | null; psychique?: boolean }[]).filter((x) => !x.psychique && typeof x.niveau === 'number');
  return (
    <PanneauTable titre={NOMS_ACTIONS[j.action]} sousTitre={`${nomDe(c, j.par ?? j.v)}, ${formuleJet(j)}`} largeur={620} {...fermable(s)}>
      <div className="ts-esp-panneau">
        {Object.keys(mods).length > 0 && (
          <section><h3>Attribut</h3><div className="ts-esp-touches">{Object.keys(mods).map((a) => <ToucheTable key={a} choisie={j.attribut === a} disabled={!gestes.ouvert} onClick={() => regler({ attribut: a })}>{NOMS_ATTRIBUTS[a] ?? a}</ToucheTable>)}</div></section>
        )}
        {competences.length > 0 && (
          <section><h3>Compétence</h3><div className="ts-esp-touches">{competences.map((x) => <ToucheTable key={x.cle} choisie={j.competence === x.cle} disabled={!gestes.ouvert} precision={`niveau ${x.niveau}`} onClick={() => regler({ competence: x.cle })}>{x.nom ?? x.cle}</ToucheTable>)}</div></section>
        )}
        <div className="ts-esp-reglages">
          {j.difficulte !== null && <Reglee nom="Difficulté"><Reglage nom="Difficulté" valeur={j.difficulte} minimum={2} maximum={30} desactive={!gestes.ouvert} onChange={(difficulte) => regler({ difficulte })} /></Reglee>}
          <Reglee nom="Bonus au jet"><Reglage nom="Bonus au jet" valeur={j.bonus} minimum={-20} maximum={30} desactive={!gestes.ouvert} onChange={(bonus) => regler({ bonus })} /></Reglee>
          <Reglee nom="Niveau" sur="ce que compte l’effet"><Reglage nom="Niveau" valeur={j.niveau} maximum={5} desactive={!gestes.ouvert} onChange={(niveau) => regler({ niveau })} /></Reglee>
        </div>
        {j.vs === null && (
          <section><h3>Dire l’issue sans les dés</h3>
            <div className="ts-esp-touches">
              {(['fait', 'rate'] as const).map((res) => {
                const n = c.navire(j.v);
                const l = res === 'fait' && j.action === 'reparations' && n ? reparables(n) : [];
                return <ToucheTable key={res} disabled={!gestes.ouvert || (j.action === 'esquive' && res === 'rate' && c.e.tirs[j.tir ?? '']?.degats == null)} onClick={() => { if (l.length > 1) return ouvrir({ genre: 'systeme', jet }); ouvrir(null); void gestes.jouer(surCombat(episode, 'trancher', { jet, res, ...(l[0] === undefined ? {} : { systeme: l[0] }) })); }}>{res === 'fait' ? 'Réussi' : 'Raté'}</ToucheTable>;
              })}
              {(j.dit !== null || j.de !== null) && <ToucheTable disabled={!gestes.ouvert} onClick={() => void gestes.jouer(surCombat(episode, 'effacer_total', { jet }))}>Effacer le total</ToucheTable>}
            </div>
          </section>
        )}
      </div>
    </PanneauTable>
  );
}

/** What the panels of the figures and of the weapons need, on a ship of this fight. */
const aRegler = (s: Scene, v: string, e: EtatVaisseau): AReglerVaisseau =>
  ({ e, nom: nomDe(s.c, v), ouvert: s.gestes.ouvert, envoyer: (commande, donnees) => void s.gestes.jouer(surNavire(v, commande, donnees)) });

/** What this fight holds of a ship, set by hand: its turn, its lead, whether it is here. Its figures and its weapons are the ship's. */
function PanneauReglages({ s, v }: { s: Scene; v: string }) {
  const { c, episode, gestes, ouvrir } = s;
  const x = c.e.vx[v]!;
  const f = chiffresCombat(c, v);
  const fixe = estInstallation(c, v);
  const n = c.navire(v);
  const nom = nomDe(c, v);
  const e = n && chiffres(n);
  const equipage = n !== null && !meneParJoueurs(c, v);
  const tour = (champ: 'duree' | 'pc' | 'initiative', valeur: number): void => void gestes.jouer(surCombat(episode, 'regler_tour', { ...nommer(v, fixe), champ, valeur }));
  const reglage = (dit: string, valeur: number, onChange: (n: number) => void, plus: { maximum?: number; minimum?: number; sur?: string } = {}): ReactNode =>
    <Reglee nom={dit} sur={plus.sur}><Reglage saisie nom={`${dit} ${deNom(nom)}`} valeur={valeur} minimum={plus.minimum ?? 0} maximum={plus.maximum ?? 99} desactive={!gestes.ouvert} onChange={onChange} /></Reglee>;
  const autres = fixe ? [] : ordre(c).filter((k) => k !== v && !estInstallation(c, k));
  return (
    <PanneauTable titre={nom} sousTitre="Réglages dans ce combat" largeur={820} {...fermable(s)}>
      <div className="ts-esp-panneau">
        <BlocTable famille="combat" titre="Son tour">
          <div className="ts-esp-reglages">
            {f.pc !== null && reglage('PC restants', f.pc, (y) => tour('pc', y), { sur: `sur ${f.pc_base}` })}
            {reglage('Initiative', x.init ?? 0, (y) => tour('initiative', y))}
            {reglage('Tours restants', x.duree, (y) => tour('duree', y), { sur: x.duree === 0 ? 'sans limite' : undefined })}
          </div>
        </BlocTable>
        {n && e && (
          <BlocTable famille="combat" titre="Ses chiffres" aide="sans ce qui pèse sur lui ce tour-ci" outils={<ToucheTable marge="serree" nom={`Changer les chiffres ${deNom(nom)}`} onClick={() => ouvrir({ genre: 'chiffres', v })}>Changer</ToucheTable>}>
            <Cases>
              <CaseTable famille="combat" nom="CA" valeur={e.ca} /><CaseTable famille="combat" nom="Armure" valeur={e.armure} />{e.vitesse !== null && <CaseTable famille="combat" nom="Vitesse" valeur={e.vitesse} />}
              <CaseTable famille="sante" nom="Coque" valeur={e.pv_max} secondaire="au plus" />
              {equipage && <><CaseTable famille="ident" nom="PC" valeur={e.pc ?? f.pc_base} secondaire="par tour" /><CaseTable famille="comp" nom="Compétence" valeur={signe(e.competence ?? 1)} /><CaseTable famille="combat" nom="Initiative" valeur={signe(e.initiative ?? 0)} secondaire="1d8" /></>}
            </Cases>
          </BlocTable>
        )}
        {n && <BlocTable famille="combat" titre="Ses armes"><ListeArmes {...aRegler(s, v, n)} onArme={(arme) => ouvrir({ genre: 'arme', v, arme })} /></BlocTable>}
        {autres.length > 0 && (
          <BlocTable famille="objet" titre="Avance prise" aide={`à ${FUITE_MAX} sur chaque adversaire, il s’en va`}>
            <div className="ts-esp-reglages">{autres.map((k) => <Reglee key={k} nom={`Sur ${nomDe(c, k)}`}><Reglage nom={`Avance ${deNom(nom)} sur ${nomDe(c, k)}`} valeur={fuite(c, v, k)} maximum={FUITE_MAX} desactive={!gestes.ouvert} onChange={(y) => void gestes.jouer(surCombat(episode, 'fuite_regler', { a: v, b: k, n: y }))} /></Reglee>)}</div>
          </BlocTable>
        )}
        <div className="ts-esp-touches">
          {!fixe && <ChoixVisibilite de={nom} vue={x.vue} disabled={!gestes.ouvert} onChange={(vue) => void gestes.jouer(surCombat(episode, 'vue', { vaisseau: v, vue }))} />}
          {!fixe && <ToucheTable onClick={() => ouvrir({ genre: 'crise', sur: v, systeme: null })}>Lui donner une crise</ToucheTable>}
          <ToucheTable disabled={!gestes.ouvert} onClick={() => void gestes.jouer(surCombat(episode, 'sortir', { ...nommer(v, fixe), ...(x.sorti === null ? {} : { revient: true }) }))}>{x.sorti === null ? 'Il sort du combat' : 'Il revient dans le combat'}</ToucheTable>
          <ToucheTable disabled={!gestes.ouvert || c.e.courant === v} precision={c.e.courant === v ? 'c’est son tour' : undefined} onClick={() => { ouvrir(null); void gestes.jouer(surCombat(episode, 'composer', fixe ? { retirer_installation: v } : { retirer: v })); }}>L’ôter de ce combat</ToucheTable>
        </div>
      </div>
    </PanneauTable>
  );
}

function PanneauCoque({ s, v }: { s: Scene; v: string }) {
  const f = chiffresCombat(s.c, v);
  const nom = nomDe(s.c, v);
  if (f.pv === null) return null;
  const poser = (n: number): void => { if (n !== f.pv) void s.gestes.jouer(surNavire(v, 'pv', { delta: n - f.pv! })); };
  return (
    <PanneauTable titre={`Coque ${deNom(nom)}`} sousTitre={ditHors(s.c, v) ?? `sur ${f.pv_max}`} largeur={520} {...fermable(s)}>
      <div className="ts-esp-panneau">
        <Reglee nom="Points de coque" sur={`sur ${f.pv_max}`}><Reglage famille="sante" saisie gris nom={`Points de coque ${deNom(nom)}`} valeur={f.pv} maximum={f.pv_max} desactive={!s.gestes.ouvert} onChange={poser} /></Reglee>
        <div className="ts-esp-touches">{[-10, -5, -2, 2, 5].map((d) => <ToucheTable key={d} disabled={!s.gestes.ouvert} onClick={() => poser(Math.min(f.pv_max, Math.max(0, f.pv! + d)))}>{d > 0 ? `+${d}` : `−${-d}`}</ToucheTable>)}</div>
      </div>
    </PanneauTable>
  );
}

// ───────────────────────────────────────────────────────────── a ship arrives

/** The figures of a combat sheet that is not in the session, as the session would start it. */
export const departLu = (r: DepartEnReserve): EtatVaisseau | null => { try { return vaisseau.vide(r.amorce as AmorceVaisseau, undefined); } catch { return null; } };
/** « Chasseur · CA 16 · 12 PV · 3 PC · Canon léger 1d8 ». */
export function ditNavire(e: EtatVaisseau): string {
  const f = chiffres(e);
  return [NOMS_CLASSES[e.combat.classe], `CA ${f.ca}`, `${f.pv} PV`, f.pc === null ? null : `${f.pc} PC`, ...armesEnJeu(e).filter((a) => a.gardee).map((a) => `${a.nom} ${des(a.degats)}`.trim())].filter(Boolean).join(' · ');
}
const NEUF: Improvise = { nom: '', classe: 'chasseur', pv: 8, ca: 14, armure: 2, vitesse: 4, pc: 4, competence: 1, arme: 'Canon', degats: '1d8', camp: 'ennemi' };
const CLASSES = CLASSES_VAISSEAU.map((valeur) => ({ valeur, libelle: NOMS_CLASSES[valeur] }));
const CAMPS = [{ valeur: 'ennemi', libelle: 'Ennemi' }, { valeur: 'allie', libelle: 'Allié' }, { valeur: 'neutre', libelle: 'Neutre' }, { valeur: 'joueurs', libelle: 'Aux joueurs' }] as const;

function Ligne({ nom, portrait, dit, combien, onCombien, onAjouter, ouvert }: { nom: string; portrait: string | null; dit: string; combien?: number; onCombien?: (n: number) => void; onAjouter: () => void; ouvert: boolean }) {
  return (
    <li>
      <span className="ts-esp-vignette"><PortraitDe personne={{ nom, portrait }} taille="plein" /></span>
      <span className="ts-esp-mots"><b>{nom}</b><small>{dit}</small></span>
      {combien !== undefined && <Reglage nom={`Combien ${deNom(nom)}`} valeur={combien} minimum={1} maximum={6} onChange={onCombien!} />}
      <ToucheTable marge="serree" disabled={!ouvert} nom={`Ajouter ${combien !== undefined && combien > 1 ? `${combien} fois ` : ''}${nom}`} onClick={onAjouter}>Ajouter</ToucheTable>
    </li>
  );
}

/** A ship comes in: one of the session, a combat sheet of the catalogue (as many as one wants), or one made up on the spot. */
export function PanneauAjout({ c, episode, gestes, ouvrir }: Scene) {
  const monde = useMonde();
  const [combien, setCombien] = useState<Record<string, number>>({});
  const [neuf, setNeuf] = useState<Improvise | null>(null);
  const { nous, autres } = naviresDe(monde);
  const libres = [...nous, ...autres].filter((n) => !Object.hasOwn(c.e.vx, n.cle));
  const catalogue = monde.preparation.reserve.filter((r) => r.genre === VAISSEAU).flatMap((r) => { const e = departLu(r); return e ? [{ r, e }] : []; });
  const entrer = (ligne: Record<string, unknown>, n = 1): void => { ouvrir(null); void gestes.jouer(...Array.from({ length: n }, () => surCombat(episode, 'composer', { ajouter: ligne }))); };
  const poser = (plus: Partial<Improvise>): void => setNeuf({ ...neuf!, ...plus });
  const chiffre = (nom: string, champ: 'pv' | 'ca' | 'armure' | 'vitesse' | 'pc' | 'competence', minimum = 0) => <Reglee nom={nom}><Reglage saisie nom={nom} valeur={neuf![champ]} minimum={minimum} maximum={999} onChange={(n) => poser({ [champ]: n })} /></Reglee>;
  return (
    <PanneauTable titre="Un vaisseau arrive" sousTitre={c.e.phase === 'cours' ? 'il lance son initiative en entrant' : 'il entre dans le combat'} largeur={820} onFermer={() => ouvrir(null)}>
      <div className="ts-esp-panneau">
        {neuf === null ? (
          <>
            {libres.length > 0 && <section><h3>Dans la séance</h3><ul className="ts-esp-lignes">{libres.map((n) => <Ligne key={n.cle} nom={n.nom} portrait={n.portrait} dit={ditNavire(n.etat)} ouvert={gestes.ouvert} onAjouter={() => entrer({ source: { participant: n.cle }, camp: n.etat.camp })} />)}</ul></section>}
            <section><h3>Au catalogue</h3>
              {catalogue.length === 0 ? <p className="ts-petit">Aucune fiche de combat au catalogue.</p> : (
                <ul className="ts-esp-lignes">{catalogue.map(({ r, e }) => (
                  <Ligne key={r.source} nom={r.nom} portrait={monde.preparation.fichiers?.find((f) => f.cle === e.combat.portrait)?.media ?? null} dit={ditNavire(e)} combien={combien[r.source] ?? 1} onCombien={(n) => setCombien({ ...combien, [r.source]: n })} ouvert={gestes.ouvert}
                    onAjouter={() => entrer({ source: { combat: r.source }, camp: 'ennemi' }, combien[r.source] ?? 1)} />
                ))}</ul>
              )}
            </section>
            <ToucheTable onClick={() => setNeuf(NEUF)}>Improviser un vaisseau</ToucheTable>
          </>
        ) : (
          <section aria-label="Vaisseau improvisé">
            <ChampTable nom="Nom du vaisseau" exemple="Nom du vaisseau" valeur={neuf.nom} onChange={(nom) => poser({ nom })} />
            <SegmentsTable large nom="Classe" options={CLASSES} valeur={neuf.classe} onChange={(classe) => poser({ classe })} />
            <SegmentsTable large nom="Camp" options={CAMPS} valeur={neuf.camp} onChange={(camp) => poser({ camp })} />
            <div className="ts-esp-reglages">{chiffre('Coque', 'pv', 1)}{chiffre('CA', 'ca')}{chiffre('Armure', 'armure')}{chiffre('Vitesse', 'vitesse')}{chiffre('PC par tour', 'pc')}{chiffre('Compétence', 'competence')}</div>
            <div className="ts-esp-champs"><ChampTable nom="Arme" exemple="Arme" valeur={neuf.arme} onChange={(arme) => poser({ arme })} /><ChampTable nom="Dégâts de l’arme" exemple="1d8" valeur={neuf.degats} onChange={(degats) => poser({ degats })} /></div>
            <div className="ts-esp-touches"><ToucheTable onClick={() => setNeuf(null)}>Revenir à la liste</ToucheTable><ToucheTable disabled={!gestes.ouvert || neuf.nom.trim() === '' || (neuf.arme.trim() !== '' && !DEGATS.test(neuf.degats.trim()))} precision={neuf.nom.trim() === '' ? 'il lui faut un nom' : undefined} onClick={() => entrer(ligneImprovisee(neuf))}>Le faire entrer</ToucheTable></div>
          </section>
        )}
      </div>
    </PanneauTable>
  );
}

export function PanneauxCombat({ s, panneau: p }: { s: Scene; panneau: Panneau }) {
  const { c, episode, gestes, ouvrir } = s;
  switch (p.genre) {
    case 'ajout': return <PanneauAjout {...s} />;
    case 'coque': return <PanneauCoque s={s} v={p.v} />;
    case 'reglages': return Object.hasOwn(c.e.vx, p.v) ? <PanneauReglages s={s} v={p.v} /> : null;
    case 'arme': case 'chiffres': {
      const n = c.navire(p.v);
      if (n === null) return null;
      const retour = (): void => s.ouvrir({ genre: 'reglages', v: p.v });
      return p.genre === 'arme' ? <PanneauArme key={p.arme ?? 'neuve'} {...aRegler(s, p.v, n)} arme={p.arme} onFermer={retour} />
        : <PanneauChiffres {...aRegler(s, p.v, n)} equipage={!meneParJoueurs(c, p.v)} pc={chiffresCombat(c, p.v).pc_base} onFermer={retour} />;
    }
    case 'cible': return <PanneauCible key={p.tir} s={s} tir={p.tir} remplace={p.remplace} />;
    case 'adversaire': return <PanneauAdversaire s={s} p={p} />;
    case 'crise': return <PanneauCrise s={s} p={p} />;
    case 'jet': return <PanneauJet s={s} jet={p.jet} />;
    case 'poste': return (
      <PanneauTable titre="Soutenir quel poste ?" sousTitre="sa prochaine action coûte 2 PC de moins" largeur={520} {...fermable(s)}>
        <div className="ts-esp-panneau">{POSTES.filter((x): x is Exclude<Poste, 'capitaine'> => x !== 'capitaine').map((x) => <ToucheTable key={x} large taille="grande" disabled={!gestes.ouvert} onClick={() => { ouvrir(null); void gestes.jouer(surCombat(episode, 'soutenir', { vaisseau: p.v, poste: x }, p.membre === null ? {} : { pour: p.membre })); }}>{NOMS_POSTES[x]}</ToucheTable>)}</div>
      </PanneauTable>
    );
    case 'systeme': {
      const n = c.navire(c.e.jets[p.jet]?.v ?? '');
      return n && (
        <PanneauTable titre="Quel système est réparé ?" largeur={520} {...fermable(s)}>
          <div className="ts-esp-panneau">{reparables(n).map((id) => <ToucheTable key={id} large taille="grande" disabled={!gestes.ouvert} onClick={() => { ouvrir(null); void gestes.jouer(surCombat(episode, 'trancher', { jet: p.jet, res: 'fait', systeme: id }, p.remplace === undefined ? {} : { remplace: p.remplace })); }}>{nomSysteme(n, id)}</ToucheTable>)}</div>
        </PanneauTable>
      );
    }
  }
}
