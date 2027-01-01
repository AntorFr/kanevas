// The tab « Vaisseaux » of the game screen: every ship at a glance, and the sheet of one, full page. The fights are in « Combat ».
import { ArrowLeft, ChevronRight, LayoutGrid, Play, Search, X } from 'lucide-react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { chiffres, equipageEnJeu, hors, type EtatVaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import { useCoquille, useSelectionDeVue } from '../../../table/seance/coquille/etat';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { BlocTable, ChampTable, MjSeul, PastilleTable, Reglage, RubanTable, ToucheTable } from '../../../table/seance/ui';
import { Pied, PortraitDe, useReglerPv } from '../entites/commun';
import { FicheLue, FicheVaisseau } from '../entites/fiche-vaisseau';
import { NOMS_CLASSES, VAISSEAU, type Monde } from '../entites/lecture';
import { ouvrirPersonne } from '../entites/memoire';
import { MondeDeLaSeance, useMonde } from '../entites/monde';
import { ouvrirCombat } from '../sol/memoire';
import { combatDe, combatsAvec, naviresDe, type Navire } from './lecture';
import { useMemoireEspace } from './memoire';
import { departLu } from './panneaux';
import './espace.css';

const plat = (x: string): string => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const fin = (e: EtatVaisseau): string | null => { const h = hors(e); return h === null ? null : h === 'detruit' ? 'Détruit' : 'Désemparé'; };
const nomDe = (m: Pick<Monde, 'fil'>, cle: string): string => m.fil.participants[cle]?.nom ?? cle;

/** A combat sheet of the catalogue that is not in the session. */
interface AuCatalogue { cle: string; nom: string; etat: EtatVaisseau; portrait: string | null }
/** The ones the session already holds are left out: a ship is drawn once. */
const catalogueDe = (m: Monde): AuCatalogue[] => m.preparation.reserve.filter((r) => r.genre === VAISSEAU && m.fil.participants[`vaisseau.${r.source}`] === undefined).flatMap((r) => {
  const etat = departLu(r);
  return etat ? [{ cle: r.source, nom: r.nom, etat, portrait: m.preparation.fichiers?.find((f) => f.cle === etat.combat.portrait)?.media ?? null }] : [];
});

/** A ship of ours: its picture, who is aboard, its hull to set. */
function CarteNavire({ n, onOuvrir }: { n: Navire; onOuvrir: () => void }) {
  const monde = useMonde();
  const pv = useReglerPv();
  const f = chiffres(n.etat);
  return (
    <li className="ts-esp-navire">
      <button type="button" className="ts-esp-ouvrir" aria-label={`Ouvrir la fiche ${deNom(n.nom)}`} onClick={onOuvrir}><PortraitDe personne={n} taille="plein" eteint={hors(n.etat) !== null} /></button>
      <div>
        <button type="button" className="ts-ent-nom" onClick={onOuvrir}>{n.nom}</button>
        <span className="ts-petit">{fin(n.etat) ?? (equipageEnJeu(n.etat).map((x) => nomDe(monde, x.participant)).join(', ') || 'Personne à bord')}</span>
        <div className="ts-ent-pv"><Reglage famille="sante" saisie gris nom={`Coque ${deNom(n.nom)}`} valeur={f.pv} maximum={f.pv_max} desactive={!pv.ouvert} onChange={(x) => pv.vaisseau(n.cle, n.nom, f.pv, x)} /><small aria-hidden="true">PV</small><small>CA <b>{f.ca}</b></small></div>
        <small className="ts-petit">{NOMS_CLASSES[n.etat.combat.classe]}</small>
      </div>
    </li>
  );
}
/** Any other ship: its name and its figures UNDER its picture, never over it. */
function Tuile({ nom, portrait, etat, marque, onOuvrir }: { nom: string; portrait: string | null; etat: EtatVaisseau; marque?: string; onOuvrir: () => void }) {
  const f = chiffres(etat);
  return (
    <li>
      <button type="button" className="ts-esp-tuile" aria-label={`Ouvrir la fiche ${deNom(nom)}`} onClick={onOuvrir}>
        <span><PortraitDe personne={{ nom, portrait }} taille="plein" eteint={hors(etat) !== null} />{marque && <PastilleTable sens="accent" icone={Play}>{marque}</PastilleTable>}</span>
        <span><b>{nom}</b><small>{NOMS_CLASSES[etat.combat.classe]}</small><small>{fin(etat) ?? <><strong>{f.pv}</strong> PV · CA {f.ca}</>}</small></span>
      </button>
    </li>
  );
}

function Galerie({ catalogue }: { catalogue: AuCatalogue[] }) {
  const monde = useMonde();
  const { recherche, tenue } = useMemoireEspace();
  const { nous, autres } = naviresDe(monde);
  const mots = plat(recherche.trim());
  // Someone looks for a ship by who flies it as much as by its name.
  const bon = (nom: string, e?: EtatVaisseau): boolean => [nom, ...(e ? equipageEnJeu(e).map((x) => nomDe(monde, x.participant)) : [])].some((x) => plat(x).includes(mots));
  const engages = new Set(Object.entries(monde.fil.episodes).filter(([, e]) => e.statut !== 'fini').flatMap(([cle]) => Object.keys(combatDe(monde, cle)?.e.vx ?? {})));
  const [n, a, k] = [nous.filter((x) => bon(x.nom, x.etat)), autres.filter((x) => bon(x.nom, x.etat)), catalogue.filter((x) => bon(x.nom))];
  const ouvrir = (vaisseau: string): void => tenue.changer({ fiche: { vaisseau }, retour: null });
  const total = nous.length + autres.length + catalogue.length;
  return (
    <div className="ts-ent"><div className="ts-ent-defile"><div className="ts-ent-fiche">
      <div className="ts-ent-outils">
        <ChampTable nom="Chercher un vaisseau" exemple="Chercher un vaisseau" icone={Search} valeur={recherche} onChange={(x) => tenue.changer({ recherche: x })} outils={recherche !== '' && <ToucheTable forme="icone" variante="fantome" icone={X} nom="Effacer la recherche" onClick={() => tenue.changer({ recherche: '' })} />} />
        <span>{total} vaisseau{total > 1 && 'x'}</span>
      </div>
      {n.length > 0 && <BlocTable famille="ident" titre="Les nôtres"><ul className="ts-esp-navires">{n.map((x) => <CarteNavire key={x.cle} n={x} onOuvrir={() => ouvrir(x.cle)} />)}</ul></BlocTable>}
      {a.length > 0 && <BlocTable famille="ident" titre="Dans la séance"><ul className="ts-esp-tuiles">{a.map((x) => <Tuile key={x.cle} {...x} marque={engages.has(x.cle) ? 'En combat' : undefined} onOuvrir={() => ouvrir(x.cle)} />)}</ul></BlocTable>}
      {k.length > 0 && <BlocTable famille="ident" titre="Au catalogue"><ul className="ts-esp-tuiles ts-esp-tuiles-serrees">{k.map((x) => <Tuile key={x.cle} {...x} onOuvrir={() => tenue.changer({ fiche: { catalogue: x.cle }, retour: null })} />)}</ul></BlocTable>}
      {n.length + a.length + k.length === 0 && (mots === '' ? <p className="ts-vide">Aucun vaisseau dans la séance.</p>
        : <div className="ts-ent-rien"><p>Aucun vaisseau ne s’appelle « {recherche.trim()} », ni personne à bord.</p><ToucheTable onClick={() => tenue.changer({ recherche: '' })}>Tout revoir</ToucheTable></div>)}
    </div></div><Pied /></div>
  );
}

const STATUTS = { prepare: 'préparé pour la séance', preparation: 'en préparation', cours: 'en cours', fini: 'fini' } as const;
/** What a ship of the GM does in the session: the fights it is in, each with the way there. */
function DansLaSeance({ vaisseau }: { vaisseau: string }) {
  const monde = useMonde();
  const { acces } = useSeance();
  const { allerA } = useCoquille();
  const l = combatsAvec(monde, vaisseau);
  if (l.length === 0) return null;
  return (
    <BlocTable famille="ident" titre="Dans la séance" outils={<MjSeul />}>
      <ul className="ts-ent-liste ts-esp-seance">
        {l.map((x) => (
          <li key={x.cle}>
            <button type="button" onClick={() => { ouvrirCombat(acces, x.episode); allerA('combat'); }}><span>{x.titre}<small>{x.scene && `Scène ${x.scene.rang} · `}{STATUTS[x.statut]}</small></span><b>{x.episode === null ? 'Les combats' : 'Le combat'}</b><ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
    </BlocTable>
  );
}

function Fiche({ cle, catalogue }: { cle: string; catalogue: AuCatalogue[] }) {
  const monde = useMonde();
  const { acces } = useSeance();
  const { allerA } = useCoquille();
  const { retour, tenue } = useMemoireEspace();
  const { nous, autres } = naviresDe(monde);
  const lue = catalogue.find((x) => `catalogue:${x.cle}` === cle);
  const visage = (n: Omit<AuCatalogue, 'cle'>, k: string) => ({ cle: k, nom: n.nom, image: <PortraitDe personne={n} taille="plein" eteint={hors(n.etat) !== null} /> });
  return (
    <div className="ts-ent">
      <div className="ts-ent-ruban">
        <RubanTable format="vaisseaux" nom="Passer à un autre vaisseau" courant={cle} groupes={[nous.map((n) => visage(n, n.cle)), autres.map((n) => visage(n, n.cle)), catalogue.map((n) => visage(n, `catalogue:${n.cle}`))]}
          onChoisir={(k) => tenue.changer({ fiche: k.startsWith('catalogue:') ? { catalogue: k.slice('catalogue:'.length) } : { vaisseau: k } })}
          retour={retour === null ? { icone: LayoutGrid, nom: 'Tous les vaisseaux', onToucher: () => tenue.changer({ fiche: null }) }
            : { icone: ArrowLeft, nom: 'Revenir au combat', onToucher: () => { ouvrirCombat(acces, retour); tenue.changer({ fiche: null, retour: null }); allerA('combat'); } }} />
      </div>
      <div className="ts-ent-defile">
        {lue ? <FicheLue key={cle} nom={lue.nom} e={lue.etat} portrait={lue.portrait} />
          : <FicheVaisseau key={cle} participant={cle} onPersonne={(x) => { ouvrirPersonne(acces, x); allerA('personnages'); }} seance={autres.some((n) => n.cle === cle) ? <DansLaSeance vaisseau={cle} /> : undefined} />}
      </div>
      <Pied />
    </div>
  );
}

/** The tablet shown to the players: their ships, a picture and a name. No figure, no key, no fight. */
function Montrable() {
  const { nous } = naviresDe(useMonde());
  return (
    <div className="ts-ent"><div className="ts-ent-defile"><div className="ts-ent-fiche">
      <BlocTable famille="ident" titre="Les nôtres"><ul className="ts-esp-tuiles">{nous.map((n) => <li key={n.cle}><span className="ts-esp-tuile"><span><PortraitDe personne={n} taille="plein" /></span><span><b>{n.nom}</b></span></span></li>)}</ul></BlocTable>
    </div></div></div>
  );
}

function Ecran() {
  const monde = useMonde();
  const { montrable } = useCoquille();
  const { fiche, tenue } = useMemoireEspace();
  const ouverte = fiche === null ? null : 'vaisseau' in fiche ? fiche.vaisseau : `catalogue:${fiche.catalogue}`;
  useSelectionDeVue(() => (ouverte === null ? [] : [ouverte]), ([k]) => {
    if (k !== undefined) tenue.changer({ fiche: k.startsWith('catalogue:') ? { catalogue: k.slice('catalogue:'.length) } : { vaisseau: k } });
  });
  if (montrable) return <Montrable />;
  if (!monde.pret) return <p className="ts-vide">Lecture des vaisseaux…</p>;
  const catalogue = catalogueDe(monde);
  // A ship that left the session, or came in from the catalogue since, has no such sheet any more: the gallery says where it is.
  const la = fiche !== null && ('vaisseau' in fiche ? monde.fil.participants[fiche.vaisseau]?.genre === VAISSEAU : catalogue.some((x) => x.cle === fiche.catalogue));
  return la ? <Fiche cle={ouverte!} catalogue={catalogue} /> : <Galerie catalogue={catalogue} />;
}

export default function Vaisseaux() {
  return <MondeDeLaSeance><Ecran /></MondeDeLaSeance>;
}
