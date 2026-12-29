// The editor of the combat profile of an NPC: its figures, its four lists that merge with those of its base, its links to the
// lore, and beside them the profile as a session would take it today.
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Bouton, Champ, Pastille, type EntreeMenu } from '../../../../ui';
import { schemaProfil, type Profil } from '../../../../../../src/outils/swn/seance/types-profil';
import { pvParDV, type LectureResolution } from '../../../../../../src/outils/swn/seance/profil';
import type { AccesCatalogues } from './acces';
import { Identite, PageAtelier, Section, useAtelier } from './atelier';
import {
  LISTES_PROFIL, NOEUD_PROFIL, avecChamp, libelleAjout, libelleDe, libelleValeur, natureDe, noeudDeLigne, valeurInitiale,
  type ChampDe, type Donnees, type ListeProfil,
} from './champs';
import { ChampChoix, ChampMoral, ChampNombre, Faute, FournisseurFormulaire, GestesLigne, Groupe, Variantes, deplacer } from './formulaire';
import { ChampFiches, useFiches } from './liens';
import {
  changerBase, cleSuivie, direLigne, direManqueProfil, direProfil, estCitee, fautesProfil, garder, heritage, lectureDe, lignesHeritees, poserListe, resolu, signe,
  type Brouillon, type ElementProfil, type Equipement, type LigneHeritee,
} from './modele';

const AIDES: Readonly<Record<ListeProfil, string>> = {
  ressources: 'Ce qu’il dépense : Effort, charges, bouclier.',
  actions: 'Ses attaques et ses pouvoirs, dans l’ordre où la table les montre.',
  declencheurs: 'Ce que la table propose quand un moment arrive. Rien ne s’applique seul.',
  traits: 'Ce qui est vrai de lui en permanence.',
};
const TITRES: Readonly<Record<ListeProfil, string>> = { ressources: 'Ressources', actions: 'Actions', declencheurs: 'Déclencheurs', traits: 'Traits' };
const champ = (nom: string): ChampDe => ({ nom, noeud: NOEUD_PROFIL.properties![nom]!, requis: false });

export function EditeurProfil({ univers, acces, element, depart, tous, equipement, avis, entrees, onEcrit, onRetour }: {
  univers: number; acces: AccesCatalogues; element: ElementProfil | null; depart: Brouillon<Profil>; tous: readonly ElementProfil[]; equipement: readonly Equipement[];
  avis: readonly string[]; entrees: EntreeMenu[]; onEcrit: (cle: string, signalements: string[]) => Promise<void>; onRetour: () => void;
}) {
  const lecture = useMemo(() => lectureDe(tous, equipement), [tous, equipement]);
  const prises = useMemo(() => new Set(tous.map((e) => e.cle)), [tous]);
  const a = useAtelier<'profils'>({ nature: 'profils', acces, element, depart, prises, juger: (b) => fautesProfil(b.cle, b.donnees, lecture), onEcrit });
  const { b, donnees, fautes } = a;
  const p = b.donnees;
  const base = heritage(b.cle, p, lecture);
  const [fiches, retenir] = useFiches(acces, [...(p.fiche === undefined ? [] : [p.fiche]), ...(p.appartient ?? [])]);
  const [ouvertes, setOuvertes] = useState<ReadonlySet<string>>(new Set());
  const poser = (nom: string) => (v: unknown) => donnees((d) => avecChamp(d, nom, v));

  const lignes = Object.fromEntries(LISTES_PROFIL.map((l) => [l, lignesHeritees<{ cle: string; nom: string }>(p[l], base?.[l], p.sans)])) as Record<ListeProfil, LigneHeritee<{ cle: string; nom: string }>[]>;
  const tenues = (l: ListeProfil) => lignes[l].filter((x) => x.etat !== 'retire' && x.cle !== '').map((x) => ({ cle: x.cle, nom: x.valeur.nom || x.cle }));
  // A key the catalogue holds already, or one of the base, never moves with its name.
  const connues = new Set([...LISTES_PROFIL.flatMap((l) => [...(element?.donnees?.[l] ?? []), ...(base?.[l] ?? [])].map((x) => x.cle))]);
  const enListe = (c: string) => /^(actions|ressources|declencheurs|traits)\.\d+$/.test(c);
  const autour = {
    fautes,
    citables: (n: 'profil' | 'arme' | 'objet' | 'ressource' | 'action') => {
      if (n === 'profil') return tous.filter((e) => e.origine !== 'retire').map(({ cle, nom }) => ({ cle, nom }));
      if (n === 'arme') return equipement.filter((e) => e.estArme).map((e) => ({ cle: e.cle, nom: e.degats ? `${e.nom} (${e.degats})` : e.nom }));
      return n === 'objet' ? equipement.map(({ cle, nom }) => ({ cle, nom })) : tenues(n === 'action' ? 'actions' : 'ressources');
    },
    cleDe: (chemin: string, avant: Donnees, nom: string) => {
      const cle = String(avant.cle ?? '');
      const prisesIci = new Set(LISTES_PROFIL.flatMap((l) => lignes[l].map((x) => x.cle)));
      return enListe(chemin) ? cleSuivie(avant, nom, connues.has(cle), estCitee(p, cle), prisesIci) : cleSuivie(avant, nom, false, false, new Set());
    },
  };
  const autres = tous.filter((e) => e.origine !== 'retire' && e.cle !== b.cle).map(({ cle, nom }) => ({ cle, nom }));
  const vu = schemaProfil.safeParse(p).success ? resolu(b.cle, p, lecture) : null;
  const pv = (p.dv ?? base?.dv) === undefined ? undefined : String(base?.pv_fixe ?? pvParDV((p.dv ?? base?.dv)!));
  const nombre = (nom: 'dv' | 'ca' | 'attaque' | 'bonus_degats' | 'deplacement_m' | 'competence' | 'sauvegarde' | 'pv_fixe', sinon?: string) => {
    const n = natureDe(NOEUD_PROFIL.properties![nom]!) as { min?: number; max?: number };
    return <ChampNombre etiquette={libelleDe(nom)} valeur={p[nom]} onChange={poser(nom)} min={n.min} max={n.max} erreur={fautes.get(nom)} indice={base?.[nom] === undefined ? sinon : `${base[nom]} (hérité)`} />;
  };

  return (
    <FournisseurFormulaire value={autour}>
      <PageAtelier a={a} element={element} titreNeuf="Nouveau profil de PNJ" retour="Profils de PNJ" onRetour={onRetour} entrees={entrees} avis={avis} cote={<Joue vu={vu} lecture={lecture} />}>
        <Section titre="Identité">
          <Identite a={a} prises={prises} />
          <div className="cat-grille">
            <ChampChoix etiquette="Espèce" valeur={p.espece} options={['humain', 'creature', 'robot', 'autre'].map((v) => ({ cle: v, nom: libelleValeur('espece', v) }))} onChange={poser('espece')} />
            <ChampChoix etiquette="Hérite de" valeur={p.base} aucun="Aucun profil" options={autres} erreur={fautes.get('base')} onChange={(v) => donnees((d) => changerBase(d, v))} />
            <Champ etiquette="Portrait (clé du fichier)" value={p.portrait ?? ''} erreur={fautes.get('portrait')} onChange={(e: React.ChangeEvent<HTMLInputElement>) => poser('portrait')(e.target.value === '' ? undefined : e.target.value)} />
          </div>
          {p.base !== undefined && <p className="cat-aide">Ce qui reste vide ici vient de sa base, et suit ses changements.</p>}
        </Section>
        <Section titre="Dans l’univers">
          <ChampFiches univers={univers} acces={acces} titre="Ce profil est" aide="La fiche du personnage que ce profil joue, s’il en a une. Un seul profil par fiche." unique cles={p.fiche === undefined ? [] : [p.fiche]} fiches={fiches} retenir={retenir} erreur={fautes.get('fiche')} onChange={([f]) => poser('fiche')(f)} />
          <ChampFiches univers={univers} acces={acces} titre="Se rattache à" aide="Une faction, un peuple, un lieu : leurs fiches montrent ce profil parmi les leurs." cles={p.appartient ?? []} fiches={fiches} retenir={retenir} erreur={fautes.get('appartient')} onChange={(c) => poser('appartient')(c.length === 0 ? undefined : c)} />
        </Section>
        <Section titre="Chiffres">
          <div className="cat-grille serree">
            {nombre('dv')}{nombre('pv_fixe', pv === undefined ? undefined : `${pv} (selon les DV)`)}{nombre('ca')}{nombre('attaque')}{nombre('bonus_degats', '0')}{nombre('sauvegarde')}{nombre('deplacement_m')}{nombre('competence')}
          </div>
          <ChampMoral etiquette="Moral" valeur={p.moral} onChange={poser('moral')} min={2} max={12} erreur={fautes.get('moral')} indice={base?.moral === undefined ? undefined : `${base.moral ?? 'jamais'} (hérité)`} />
          <Groupe champs={[champ('sauvegardes'), champ('escouade')]} chemin="" valeur={p as unknown as Donnees} onChange={(v) => donnees(() => v as unknown as Profil)} />
          {base?.escouade && !p.escouade && <p className="cat-aide">Escouade héritée de sa base : {base.escouade.defaut} d’habitude{base.escouade.max === undefined ? '' : `, ${base.escouade.max} au plus`}.</p>}
        </Section>
        {LISTES_PROFIL.map((l) => (
          <Section key={l} titre={TITRES[l]} aide={AIDES[l]}>
            <Lignes
              liste={l} lignes={lignes[l]} lecture={lecture} ouvertes={ouvertes} fautes={fautes}
              basculer={(c) => setOuvertes((o) => { const s = new Set(o); if (!s.delete(c)) s.add(c); return s; })}
              poser={(v, ouvre) => { donnees((d) => poserListe(d, l, v)); setOuvertes((o) => new Set([...[...o].filter((x) => !x.startsWith(`${l}.`)), ...(ouvre === undefined ? [] : [`${l}.${ouvre}`])])); }}
              changer={(i, v) => donnees((d) => poserListe(d, l, (d[l] ?? []).map((x, j) => (j === i ? v : x)) as { cle: string }[]))}
              garder={(cle, garde) => donnees((d) => garder(d, cle, garde))}
              propres={(p[l] ?? []) as { cle: string; nom: string }[]}
            />
          </Section>
        ))}
        <Section titre="À la table">
          <Champ etiquette="Tactique" zone rows={3} maxLength={1000} value={p.tactique ?? ''} placeholder={base?.tactique} erreur={fautes.get('tactique')} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => poser('tactique')(e.target.value === '' ? undefined : e.target.value)} />
          <Champ etiquette="Note" zone rows={2} maxLength={1000} value={p.note ?? ''} placeholder={base?.note} erreur={fautes.get('note')} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => poser('note')(e.target.value === '' ? undefined : e.target.value)} />
          <Groupe champs={[champ('butin')]} chemin="" valeur={p as unknown as Donnees} onChange={(v) => donnees(() => v as unknown as Profil)} />
          <Faute chemin="sans" />
        </Section>
      </PageAtelier>
    </FournisseurFormulaire>
  );
}

const ETATS: Readonly<Record<LigneHeritee<unknown>['etat'], string | null>> = { propre: null, change: 'Modifié ici', herite: 'Hérité', retire: 'Retiré ici' };

/** One of the four lists: what the base gives and what is written here, one line each; the form of a line opens under it. */
function Lignes({ liste, lignes, propres, lecture, ouvertes, fautes, basculer, poser, changer, garder: tenir }: {
  liste: ListeProfil; lignes: readonly LigneHeritee<{ cle: string; nom: string }>[]; propres: readonly { cle: string; nom: string }[]; lecture: LectureResolution;
  ouvertes: ReadonlySet<string>; fautes: ReadonlyMap<string, string>; basculer: (chemin: string) => void;
  /** Writes the whole list; `ouvre`: the rank whose form opens. */
  poser: (l: readonly { cle: string }[], ouvre?: number) => void;
  changer: (rang: number, v: { cle: string }) => void; garder: (cle: string, garde: boolean) => void;
}) {
  const n = natureDe(noeudDeLigne(liste));
  const seules = lignes.filter((x) => x.etat === 'propre');
  return (
    <>
      {lignes.length > 0 && (
        <ul className="cat-lignes">
          {lignes.map((x) => {
            const chemin = `${liste}.${x.rang}`;
            const fautive = x.rang !== null && [...fautes.keys()].some((c) => c === chemin || c.startsWith(`${chemin}.`));
            const ouverte = x.rang !== null && (ouvertes.has(chemin) || fautive);
            const nom = x.valeur.nom || 'Sans nom';
            const quoi = `« ${nom} »`;
            const rang = seules.indexOf(x);
            return (
              <li key={x.rang === null ? `h-${x.cle}` : `p-${x.rang}`} className={x.etat}>
                <div className="cat-ligne-tete">
                  <span className="cat-ligne-texte"><strong>{nom}</strong><small>{direLigne(liste, x.valeur, lecture.arme)}</small></span>
                  {ETATS[x.etat] && <Pastille sens="neutre">{ETATS[x.etat]}</Pastille>}
                  {x.rang !== null && <Bouton petit variante="fantome" aria-expanded={ouverte} aria-label={`${ouverte ? 'Replier' : 'Modifier'} ${quoi}`} onClick={() => basculer(chemin)} disabled={fautive}>{ouverte ? 'Replier' : 'Modifier'}</Bouton>}
                  {x.etat === 'herite' && <Bouton petit variante="fantome" aria-label={`Modifier ${quoi}`} onClick={() => poser([...propres, x.valeur], propres.length)}>Modifier</Bouton>}
                  {x.etat === 'herite' && <Bouton petit variante="fantome" aria-label={`Ne pas garder ${quoi}`} onClick={() => tenir(x.cle, false)}>Ne pas garder</Bouton>}
                  {x.etat === 'retire' && <Bouton petit variante="fantome" aria-label={`Reprendre ${quoi}`} onClick={() => tenir(x.cle, true)}>Reprendre</Bouton>}
                  {x.etat === 'change' && <Bouton petit variante="fantome" aria-label={`Rendre ${quoi} à la base`} onClick={() => poser(propres.filter((_, i) => i !== x.rang))}>Rendre à la base</Bouton>}
                  {x.etat === 'propre' && (
                    <GestesLigne rang={rang} sur={seules.length} quoi={quoi} onDeplacer={(vers) => poser(deplacer(propres, x.rang!, seules[vers]!.rang!))} onOter={() => poser(propres.filter((_, i) => i !== x.rang))} />
                  )}
                </div>
                {ouverte && (
                  <div className="cat-ligne-form">
                    {n.sorte === 'variantes' ? <Variantes nature={n} nom={liste} chemin={chemin} valeur={x.valeur as unknown as Donnees} onChange={(v) => changer(x.rang!, v as { cle: string })} />
                      : n.sorte === 'objet' && <Groupe champs={n.champs} chemin={chemin} valeur={x.valeur as unknown as Donnees} onChange={(v) => changer(x.rang!, v as { cle: string })} />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Faute chemin={liste} />
      <Bouton petit icone={Plus} onClick={() => poser([...propres, { cle: '', ...(valeurInitiale(noeudDeLigne(liste)) as object) }], propres.length)}>Ajouter {libelleAjout(liste)}</Bouton>
    </>
  );
}

/** The profile as a session would freeze it: its base unfolded, the dice of its weapons read, what the catalogues lack. */
function Joue({ vu, lecture }: { vu: ReturnType<typeof resolu> | null; lecture: LectureResolution }) {
  return (
    <section className="cat-joue" aria-label="Tel qu’il se joue">
      <h2>Tel qu’il se joue</h2>
      {vu === null || 'faute' in vu ? <p className="cat-aide">Les chiffres apparaissent dès que le profil est complet.</p> : <Chiffres r={vu.resolu} lecture={lecture} />}
    </section>
  );
}
function Chiffres({ r, lecture }: { r: Extract<ReturnType<typeof resolu>, { resolu: unknown }>['resolu']; lecture: LectureResolution }) {
  const { physique, evasion, mentale } = r.sauvegardes;
  const rangees = <T extends { nom: string; ordre: number }>(o: Record<string, T>) => Object.entries(o).sort(([, x], [, y]) => x.ordre - y.ordre);
  return (
    <>
      <p className="cat-chiffres">{direProfil(r)}</p>
      <dl>
        <dt>Dégâts</dt><dd>{signe(r.bonus_degats)}</dd>
        <dt>Sauvegardes</dt><dd>{physique === evasion && evasion === mentale ? `${physique}` : `physique ${physique}, évasion ${evasion}, mentale ${mentale}`}</dd>
        <dt>Moral</dt><dd>{r.moral ?? 'ne teste jamais'}</dd>
        {r.deplacement_m !== null && <><dt>Déplacement</dt><dd>{r.deplacement_m} m</dd></>}
        {r.competence !== null && <><dt>Compétence</dt><dd>{signe(r.competence)}</dd></>}
      </dl>
      {LISTES_PROFIL.map((l) => {
        const items = rangees(r[l] as Record<string, { nom: string; ordre: number }>);
        return items.length > 0 && (
          <div key={l}>
            <h3>{TITRES[l]}</h3>
            <ul>{items.map(([cle, { ordre: _o, ...x }]) => <li key={cle}><strong>{x.nom}</strong> <span>{direLigne(l, sansDefauts(l, x), lecture.arme)}</span></li>)}</ul>
          </div>
        );
      })}
      {r.tactique && <><h3>Tactique</h3><p>{r.tactique}</p></>}
      {r.manques.length > 0 && <ul className="cat-manques">{r.manques.map((m) => <li key={m}>{direManqueProfil(m)}</li>)}</ul>}
    </>
  );
}
/** The dice the resolution wrote on a weapon are said by the weapon already. */
const sansDefauts = (l: ListeProfil, x: object): object => {
  if (l !== 'actions' || (x as { t?: string }).t !== 'arme') return x;
  const { degats: _d, ...reste } = x as { degats?: unknown };
  return reste;
};
