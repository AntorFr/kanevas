// The editor of the combat sheet of a ship: its hull, taken from a design (its figures are then read, never typed) or typed in;
// its crew, the players' or NPCs set as a whole; its links to the lore.
import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { Alerte, Bouton, BoutonIcone, Champ, Segments, type EntreeMenu } from '../../../../ui';
import { resoudreFicheCombat, type ManqueCombat } from '../../../../../../src/outils/swn/seance/combat-vaisseau';
import { schemaFicheCombat, type ArmeSaisie, type CombatResolu, type Coque, type Equipage, type FicheCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import type { AccesCatalogues, ConceptionChoisie, VueCombat } from './acces';
import { Identite, PageAtelier, Section, useAtelier } from './atelier';
import { avecChamp, libelleValeur, noeudDeCoque, type ChampDe, type Donnees } from './champs';
import { ChampChoix, ChampNombre, Faute, FournisseurFormulaire, Groupe } from './formulaire';
import { ChampFiches, useFiches } from './liens';
import {
  COQUE_VIDE, EQUIPAGE_VIDE, armesParCle, bonusHabituel, cleSuivie, direAjustements, direEquipage, direManque, fautesCombat, poserBonus, saisieDepuis, signe, suivreArmes,
  type Brouillon, type ElementCombat,
} from './modele';

type Saisie = Extract<Coque, { source: 'saisie' }>;
type DePnj = Extract<Equipage, { genre: 'pnj' }>;
const CHAMPS_COQUE: readonly ChampDe[] = ['classe', 'pv', 'ca', 'armure', 'vitesse', 'armes', 'systemes'].map((nom) => ({ nom, noeud: noeudDeCoque(nom), requis: nom !== 'systemes' }));

/** An empty line of a list of words says nothing: it is not sent. */
const sansVides = (mots: readonly string[] | undefined): string[] => (mots ?? []).map((m) => m.trim()).filter((m) => m !== '');
/** The sheet as it is sent. A ship has one set of figures, and no weapon to dodge: neither variants nor `esquive` is written. */
export function preparerCombat({ variantes: _variantes, ...f }: FicheCombat & { variantes?: unknown }): FicheCombat {
  if (f.coque.source === 'conception') return f;
  const { systemes, armes, ...coque } = f.coque;
  const lesSystemes = sansVides(systemes);
  return { ...f, coque: {
    ...coque,
    armes: armes.map(({ traits, esquive: _esquive, ...arme }: ArmeSaisie & { esquive?: unknown }) => { const t = sansVides(traits); return t.length === 0 ? arme : { ...arme, traits: t }; }),
    ...(lesSystemes.length === 0 ? {} : { systemes: lesSystemes }),
  } };
}

export function EditeurVaisseau({ univers, acces, suffixe, element, depart, tous, conceptions, avis, entrees, vueLue, onEcrit, onRetour }: {
  univers: number; acces: AccesCatalogues; suffixe: string; element: ElementCombat | null; depart: Brouillon<FicheCombat>; tous: readonly ElementCombat[]; conceptions: readonly ConceptionChoisie[];
  avis: readonly string[]; entrees: EntreeMenu[];
  /** The figures already read (a render without effects). */
  vueLue?: VueCombat | null;
  onEcrit: (cle: string, signalements: string[]) => Promise<void>; onRetour: () => void;
}) {
  const prises = useMemo(() => new Set(tous.map((e) => e.cle)), [tous]);
  const a = useAtelier<'vaisseaux_combat'>({ nature: 'vaisseaux_combat', acces, element, depart, prises, juger: (b) => fautesCombat(b.donnees), preparer: preparerCombat, onEcrit });
  const { donnees, fautes } = a;
  const f = a.b.donnees;
  const { coque, equipage } = f;
  const [fiches, retenir] = useFiches(acces, [...(f.fiche === undefined ? [] : [f.fiche]), ...(f.appartient ?? [])]);

  // The figures of the design, as the server reads them for the sheet SAVED: they are nobody's to type.
  const [vue, setVue] = useState<VueCombat | null>(vueLue ?? null);
  const [vueEchouee, setVueEchouee] = useState(false);
  const enregistree = element?.donnees?.coque;
  const lueSous = element && enregistree?.source === 'conception' ? `${element.cle} ${element.version}` : null;
  useEffect(() => {
    if (lueSous === null) return;
    let actif = true;
    setVueEchouee(false);
    acces.lireCombat(element!.cle).then((v) => { if (actif) setVue(v); }, () => { if (actif) setVueEchouee(true); });
    return () => { actif = false; };
  }, [acces, lueSous]); // eslint-disable-line react-hooks/exhaustive-deps
  const suivie = coque.source === 'conception' && enregistree?.source === 'conception' && enregistree.conception === coque.conception ? sansChangements(coque, vue) : null;

  // Going from one hull to the other loses nothing of either while the page is open; so does the crew.
  const gardees = useRef<{ saisie?: Saisie; conception?: Extract<Coque, { source: 'conception' }>; pnj?: DePnj }>({});
  const changerSource = (source: Coque['source']) => donnees((d) => {
    if (d.coque.source === source) return d;
    if (d.coque.source === 'saisie') {
      gardees.current.saisie = d.coque;
      return { ...d, coque: gardees.current.conception ?? { source: 'conception', conception: '' } };
    }
    gardees.current.conception = d.coque;
    const saisie = gardees.current.saisie ?? (suivie?.combat ? saisieDepuis(suivie.combat) : COQUE_VIDE);
    return { ...d, coque: saisie, equipage: suivreArmes(d.equipage, [], saisie.armes) };
  });
  const changerGenre = (genre: Equipage['genre']) => donnees((d) => {
    if (d.equipage.genre === genre) return d;
    if (d.equipage.genre === 'pnj') { gardees.current.pnj = d.equipage; return { ...d, equipage: { genre: 'joueurs' } }; }
    const pnj = gardees.current.pnj ?? EQUIPAGE_VIDE;
    return { ...d, equipage: d.coque.source === 'saisie' ? suivreArmes(pnj, [], d.coque.armes) : pnj };
  });
  const changerCoque = (v: Saisie) => donnees((d) => ({ ...d, coque: v, equipage: suivreArmes(d.equipage, d.coque.source === 'saisie' ? d.coque.armes : [], v.armes ?? []) }));
  const poser = (nom: string) => (v: unknown) => donnees((d) => avecChamp(d, nom, v));

  const enregistrees = new Set(enregistree?.source === 'saisie' ? enregistree.armes.map((x) => x.cle) : []);
  const autour = {
    fautes, citables: () => [],
    cleDe: (_chemin: string, avant: Donnees, nom: string) =>
      cleSuivie(avant, nom, enregistrees.has(String(avant.cle ?? '')), false, new Set(coque.source === 'saisie' ? coque.armes.map((x) => x.cle).filter(Boolean) : [])),
  };
  const armes = armesParCle(coque.source === 'saisie' ? coque.armes : suivie?.combat?.armes ?? []);
  const choisie = coque.source === 'conception' ? conceptions.find((c) => c.cle === coque.conception) : undefined;
  const joue = joueDe(f, suivie);

  return (
    <FournisseurFormulaire value={autour}>
      <PageAtelier a={a} element={element} titreNeuf="Nouvelle fiche de combat" retour="Vaisseaux de combat" onRetour={onRetour} entrees={entrees} avis={avis} cote={<VaisseauJoue vu={joue} />}>
        <Section titre="Identité">
          <Identite a={a} prises={prises} />
          <Champ etiquette="Portrait (clé du fichier)" value={f.portrait ?? ''} onChange={(e: React.ChangeEvent<HTMLInputElement>) => poser('portrait')(e.target.value === '' ? undefined : e.target.value)} />
        </Section>
        <Section titre="Dans l’univers">
          <ChampFiches univers={univers} acces={acces} titre="Ce vaisseau est" aide="La fiche du vaisseau que cette fiche de combat fait jouer, s’il en a une. Une seule fiche de combat par vaisseau." unique cles={f.fiche === undefined ? [] : [f.fiche]} fiches={fiches} retenir={retenir} erreur={fautes.get('fiche')} onChange={([c]) => poser('fiche')(c)} />
          <ChampFiches univers={univers} acces={acces} titre="Se rattache à" aide="Une faction, une flotte, un lieu : leurs fiches montrent ce vaisseau parmi les leurs." cles={f.appartient ?? []} fiches={fiches} retenir={retenir} erreur={fautes.get('appartient')} onChange={(c) => poser('appartient')(c.length === 0 ? undefined : c)} />
        </Section>
        <Section titre="Coque">
          <Segments legende="D’où viennent ses chiffres" options={[{ valeur: 'conception', libelle: 'D’une conception' }, { valeur: 'saisie', libelle: 'Saisis ici' }]} valeur={coque.source} onChange={changerSource} />
          <Faute chemin="coque.source" />
          {coque.source === 'conception' ? (
            <>
              <ChampChoix etiquette="Conception" valeur={coque.conception} options={conceptions.map((c) => ({ cle: c.cle, nom: `${c.titre} (${c.coque})` }))} erreur={fautes.get('coque.conception')} onChange={(c) => donnees((d) => ({ ...d, coque: { source: 'conception', conception: c ?? '' } }))} />
              {conceptions.length === 0 && <p className="cat-aide">Aucune conception dans cet univers : dessinez le vaisseau dans le <Link to={`/univers/${univers}/outils/swn/vaisseaux`}>concepteur de vaisseaux</Link>, ou saisissez ses chiffres ici.</p>}
              <CoqueLue vue={suivie} echec={vueEchouee} />
              {coque.ajustements && (
                <div className="cat-cadre" role="group" aria-label="Changé après une séance">
                  <p className="cat-cadre-titre">Changé après une séance</p>
                  <p className="cat-aide">Ces changements ne valent que pour cette fiche de combat : la conception n’a pas bougé.</p>
                  <ul className="cat-ajustes">{direAjustements(coque.ajustements, vue?.sans_ajustements).map((dit) => <li key={dit}>{dit}</li>)}</ul>
                  <Bouton onClick={() => donnees((d) => ({ ...d, coque: { source: 'conception', conception: coque.conception } }))}>Revenir aux chiffres de la conception</Bouton>
                </div>
              )}
              {choisie && <p className="cat-aide">Ces chiffres ne se saisissent pas ici : ils suivent la <Link to={`/univers/${univers}/outils/swn/vaisseaux?fiche=${choisie.fiche}${suffixe.replace(/^\?/, '&')}`}>conception de « {choisie.titre} »</Link>.</p>}
            </>
          ) : <Groupe champs={CHAMPS_COQUE} chemin="coque" valeur={coque as unknown as Donnees} onChange={(v) => changerCoque(v as unknown as Saisie)} />}
        </Section>
        <Section titre="Équipage">
          <Segments legende="Qui est à bord" options={[{ valeur: 'pnj', libelle: 'Des PNJ' }, { valeur: 'joueurs', libelle: 'Les joueurs' }]} valeur={equipage.genre} onChange={changerGenre} />
          {equipage.genre === 'joueurs'
            ? <p className="cat-aide">Rien à régler : les points de commandement, les compétences et les bonus viennent des personnages présents, au moment de jouer.</p>
            : <EquipagePnj equipage={equipage} armes={armes} connues={coque.source === 'saisie' || suivie?.combat != null} fautes={fautes} onChange={(e) => donnees((d) => ({ ...d, equipage: e }))} />}
        </Section>
      </PageAtelier>
    </FournisseurFormulaire>
  );
}

/** The hull of a design: figures to read, no field. */
export function CoqueLue({ vue, echec }: { vue: VueCombat | null; echec?: boolean }) {
  if (echec) return <Alerte>Les chiffres de la conception n’ont pas pu être lus.</Alerte>;
  if (!vue) return <p className="cat-aide">Ses chiffres seront lus une fois la fiche enregistrée.</p>;
  return (
    <>
      {vue.combat && <ChiffresCoque c={vue.combat} />}
      {vue.perime && <Alerte sens="avertissement">Cette conception a été calculée avec d’anciens réglages : ouvrez-la dans le concepteur pour la mettre à jour.</Alerte>}
    </>
  );
}
function ChiffresCoque({ c }: { c: CombatResolu }) {
  const chiffres: [string, string][] = [
    ['Classe', libelleValeur('classe', c.classe)], ['PV', String(c.pv)], ['CA', String(c.ca)], ['Armure', String(c.armure)], ['Vitesse', c.vitesse === null ? 'immobile' : String(c.vitesse)],
    ...(c.rang_moteur === null ? [] : [['Moteur', `rang ${c.rang_moteur}`] as [string, string]]),
  ];
  return <dl className="cat-coque">{chiffres.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>;
}

/** The crew of NPCs, set as a whole: never one NPC by one, nor post by post. */
function EquipagePnj({ equipage, armes, connues, fautes, onChange }: {
  equipage: DePnj; armes: readonly { cle: string; nom: string }[];
  /** Whether the weapons of the ship are known: a bonus for none of them is then a leftover. */
  connues: boolean; fautes: ReadonlyMap<string, string>; onChange: (e: DePnj) => void;
}) {
  const poser = (nom: string, v: unknown) => onChange(avecChamp(equipage, nom, v));
  const bonus = equipage.bonus ?? {};
  const perdus = connues ? Object.keys(bonus).filter((cle) => !armes.some((x) => x.cle === cle)) : [];
  const nombreSur = typeof equipage.competence === 'number';
  return (
    <div className="cat-groupe">
      <p className="cat-aide">Réglé d’un bloc pour tout l’équipage ; une rencontre peut l’ajuster, et vous le changez à la table.</p>
      <div className="cat-grille serree">
        <ChampNombre etiquette="Points de commandement" valeur={equipage.pc} min={0} erreur={fautes.get('equipage.pc')} onChange={(v) => poser('pc', v)} />
        <ChampNombre etiquette="Compétence" valeur={equipage.competence} erreur={fautes.get('equipage.competence')} onChange={(v) => poser('competence', v)} />
        <ChampNombre etiquette="Initiative" valeur={equipage.initiative} erreur={fautes.get('equipage.initiative')} onChange={(v) => poser('initiative', v)} />
        <Champ etiquette="Qualité" placeholder="Vétéran, régulier…" value={equipage.niveau ?? ''} onChange={(e: React.ChangeEvent<HTMLInputElement>) => poser('niveau', e.target.value === '' ? undefined : e.target.value)} />
      </div>
      {armes.length > 0 && (
        <div className="cat-cadre" role="group" aria-label="Bonus pour toucher">
          <p className="cat-cadre-titre">Bonus pour toucher</p>
          <p className="cat-aide">Vide : la compétence de l’équipage, plus 2.</p>
          <div className="cat-grille serree">
            {armes.map((x) => (
              <ChampNombre key={x.cle} etiquette={x.nom || x.cle} valeur={bonus[x.cle]} erreur={fautes.get(`equipage.bonus.${x.cle}`)} indice={nombreSur ? `${signe(bonusHabituel(equipage, x.cle))} (habituel)` : undefined} onChange={(v) => onChange(poserBonus(equipage, avecChamp(bonus, x.cle, v)))} />
            ))}
          </div>
        </div>
      )}
      {perdus.map((cle) => (
        <p key={cle} className="cat-reste">
          Un bonus de {signe(bonus[cle]!)} reste pour « {cle} », que ce vaisseau ne porte pas.
          <BoutonIcone icone={X} etiquette={`Retirer le bonus de « ${cle} »`} infobulle="Retirer" onClick={() => onChange(poserBonus(equipage, avecChamp(bonus, cle, undefined)))} />
        </p>
      ))}
      <Faute chemin="equipage" />
    </div>
  );
}

/** What was read, as the draft stands: once it gives up the changes of a session, the figures are the design's own again. */
function sansChangements(coque: Extract<Coque, { source: 'conception' }>, vue: VueCombat | null): VueCombat | null {
  if (coque.ajustements !== undefined || vue?.sans_ajustements === undefined) return vue;
  const { sans_ajustements: combat, ...reste } = vue;
  return { ...reste, combat: combat!, manques: vue.manques.filter((m) => m.quoi !== 'ajustement_sans_arme') };
}
/** The sheet with the crew of the draft: resolved here for a hull typed in, from what the server read for a design. */
function joueDe(f: FicheCombat, suivie: VueCombat | null): { combat: CombatResolu | null; manques: ManqueCombat[] } | null {
  if (!schemaFicheCombat.safeParse(f).success) return null;
  if (f.coque.source === 'saisie') return resoudreFicheCombat(f);
  if (!suivie) return null;
  return { combat: suivie.combat && { ...suivie.combat, equipage: f.equipage }, manques: suivie.manques.filter((m) => m.quoi !== 'bonus_sans_arme') };
}
function VaisseauJoue({ vu }: { vu: ReturnType<typeof joueDe> }) {
  return (
    <section className="cat-joue" aria-label="Tel qu’il se joue">
      <h2>Tel qu’il se joue</h2>
      {vu?.combat ? <FicheJouee c={vu.combat} /> : vu === null && <p className="cat-aide">Les chiffres apparaissent dès que la fiche est complète et sa conception lue.</p>}
      {vu && vu.manques.length > 0 && <ul className="cat-manques">{vu.manques.map((m) => <li key={`${m.quoi} ${m.cle}`}>{direManque(m)}</li>)}</ul>}
    </section>
  );
}
/** A combat sheet with its figures, for reading. */
export function FicheJouee({ c }: { c: CombatResolu }) {
  return (
    <>
      <ChiffresCoque c={c} />
      <p>{direEquipage(c.equipage).replace(/^é/, 'É')}{c.equipage.genre === 'pnj' && c.equipage.initiative !== undefined ? `, initiative ${signe(c.equipage.initiative)}` : ''}</p>
      {c.armes.length > 0 && <><h3>Armes</h3><ul>{c.armes.map((x) => <li key={x.id}><strong>{x.nom}</strong> <span>{direArme(x, c.equipage)}</span></li>)}</ul></>}
      {c.systemes.length > 0 && <><h3>Systèmes</h3><p>{c.systemes.map((s) => s.nom).join(', ')}</p></>}
    </>
  );
}
const direArme = (x: ArmeSaisie & { perforant?: number }, e: Equipage): string => [
  x.degats, ...(e.genre === 'pnj' ? [`${signe(e.bonus?.[x.cle] ?? bonusHabituel(e, x.cle))} pour toucher`] : []),
  ...((x.perforant ?? 0) > 0 ? [`perforant ${x.perforant}`] : []), ...(x.traits ?? []),
].filter(Boolean).join(' · ');
