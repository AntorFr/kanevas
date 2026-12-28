import { ArrowLeft, Play, Plus, RotateCcw, Search, Undo2, X } from 'lucide-react';
import { useState } from 'react';

import { espacesARemettre } from '../../../../../../src/outils/swn/seance/espace';
import { chiffres, equipageEnJeu, hors, type EtatVaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import { useCoquille } from '../../../table/seance/coquille/etat';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { BlocTable, Camp, CaseTable, ChampTable, PanneauTable, PastilleTable, Reglage, RubanTable, ToucheTable } from '../../../table/seance/ui';
import { Cases, Pied, PortraitDe } from '../entites/commun';
import { FicheVaisseau } from '../entites/fiche-vaisseau';
import { NOMS_CLASSES, VAISSEAU, des, ditQualites, signe } from '../entites/lecture';
import { MondeDeLaSeance, useMonde } from '../entites/monde';
import { CombatEnCours } from './combat';
import { clotureDe, ouvrirImprovise, ouvrirPrepare, surNavire, surSocle, useGestesCombat } from './gestes';
import { cleAOuvrir, combatDe, enCoursIci, naviresDe, rencontresDe, type Navire, type Rencontre } from './lecture';
import { useMemoireEspace } from './memoire';
import { departLu } from './panneaux';
import { PreparerCombat } from './preparer';
import './espace.css';

const ETATS = { prete: 'Prêt, pas encore ouvert', preparation: 'Ouvert, à préparer', cours: 'En cours', finie: 'Fini' } as const;
const plat = (x: string): string => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** One fight: who is in it, where it stands, and the key that leads there. Only the first one to play is a full key. */
function LigneCombat({ r, premiere }: { r: Rencontre; premiere: boolean }) {
  const monde = useMonde();
  const { seance } = useSeance();
  const gestes = useGestesCombat();
  const { tenue } = useMemoireEspace();
  const aller = (episode: string): void => tenue.changer({ lieu: { genre: 'combat', episode }, regardee: null });
  const ouvrir = async (): Promise<void> => {
    const cle = cleAOuvrir(monde, r.element!, seance.scenarios);
    if (await gestes.jouer(ouvrirPrepare(cle, r.element!))) aller(cle);
  };
  const c = r.episode === null ? null : combatDe(monde, r.episode);
  const cloture = r.etat === 'finie' ? clotureDe(gestes.journal, r.episode!) : null;
  const libelle = { prete: 'Ouvrir le combat', preparation: 'Préparer', cours: 'Reprendre', finie: 'Rejouer' }[r.etat];
  return (
    <li className="ts-esp-rencontre">
      <span className="ts-esp-file" aria-hidden="true">{r.engages.slice(0, 4).map((x, i) => <span key={i}><Camp camp={x.camp} mot={false}><PortraitDe personne={x} taille="plein" /></Camp></span>)}</span>
      <span className="ts-esp-mots">
        <b>{r.titre}</b>
        <small>{r.etat === 'cours' ? `Round ${r.round}${r.tour ? `, au tour de ${r.tour}` : ''}` : ETATS[r.etat]}</small>
        <small>{r.engages.map((x) => x.nom).join(', ') || 'Aucun vaisseau encore'}</small>
      </span>
      <span className="ts-esp-touches">
        {r.etat === 'finie' && cloture !== null && <ToucheTable icone={Undo2} disabled={!gestes.ouvert} onClick={() => void gestes.annuler(cloture)}>Rouvrir</ToucheTable>}
        {r.etat === 'cours' && c && <ToucheTable icone={RotateCcw} disabled={!gestes.ouvert} onClick={() => void gestes.jouer(surSocle('remettre', { espaces: espacesARemettre(c.l, `episode:${r.episode}`), repere: 'debut' }))}>Reprendre au départ</ToucheTable>}
        {(r.etat !== 'finie' || r.element !== null) && (
          <ToucheTable variante={premiere ? 'principal' : 'neutre'} icone={r.etat === 'cours' ? Play : undefined} disabled={!gestes.ouvert && r.episode === null} nom={`${libelle} : ${r.titre}`}
            onClick={() => (r.etat === 'prete' || r.etat === 'finie' ? void ouvrir() : aller(r.episode!))}>{libelle}</ToucheTable>
        )}
      </span>
    </li>
  );
}

function Combats() {
  const monde = useMonde();
  const gestes = useGestesCombat();
  const { tenue } = useMemoireEspace();
  const [titre, setTitre] = useState<string | null>(null);
  const l = rencontresDe(monde);
  const premiere = [...l.ici, ...l.ailleurs].find((r) => r.etat !== 'finie')?.id;
  const improviser = async (): Promise<void> => {
    let n = 1;
    while (Object.hasOwn(monde.fil.episodes, `combat-spatial-${n}`)) n += 1;
    const cle = `combat-spatial-${n}`;
    const nom = titre!.trim() || 'Combat spatial';
    setTitre(null);
    if (await gestes.jouer(ouvrirImprovise(cle, nom))) tenue.changer({ lieu: { genre: 'combat', episode: cle }, regardee: null });
  };
  return (
    <>
      <BlocTable famille="combat" titre={l.scene ? `Combats · scène ${l.scene.rang}` : 'Combats'} aide={l.scene?.titre} outils={<ToucheTable icone={Plus} marge="etroite" className="ts-esp-plaque" disabled={!gestes.ouvert} onClick={() => setTitre('')}>Combat improvisé</ToucheTable>}>
        {l.ici.length === 0 ? <p className="ts-petit">{l.scene ? 'Aucun combat spatial n’est prévu dans cette scène.' : 'Aucune scène n’est lancée.'}</p>
          : <ul className="ts-esp-rencontres">{l.ici.map((r) => <LigneCombat key={r.id} r={r} premiere={r.id === premiere} />)}</ul>}
      </BlocTable>
      {l.ailleurs.length > 0 && <BlocTable famille="combat" titre="Ouverts dans une autre scène"><ul className="ts-esp-rencontres">{l.ailleurs.map((r) => <LigneCombat key={r.id} r={r} premiere={r.id === premiere} />)}</ul></BlocTable>}
      {titre !== null && (
        <PanneauTable titre="Combat improvisé" sousTitre="dans la scène en cours ; ses vaisseaux s’ajoutent ensuite" largeur={560} onFermer={() => setTitre(null)}>
          <div className="ts-esp-panneau"><ChampTable nom="Titre du combat" exemple="Combat spatial" valeur={titre} onChange={setTitre} /><ToucheTable large taille="grande" disabled={!gestes.ouvert} onClick={() => void improviser()}>Ouvrir ce combat</ToucheTable></div>
        </PanneauTable>
      )}
    </>
  );
}

const fin = (e: EtatVaisseau): string | null => { const h = hors(e); return h === null ? null : h === 'detruit' ? 'Détruit' : 'Désemparé'; };

function CarteNavire({ n, onOuvrir }: { n: Navire; onOuvrir: () => void }) {
  const { fil } = useMonde();
  const gestes = useGestesCombat();
  const f = chiffres(n.etat);
  return (
    <li className="ts-esp-navire">
      <button type="button" className="ts-esp-ouvrir" aria-label={`Ouvrir la fiche de ${n.nom}`} onClick={onOuvrir}><PortraitDe personne={n} taille="plein" eteint={hors(n.etat) !== null} /></button>
      <div>
        <button type="button" className="ts-ent-nom" onClick={onOuvrir}>{n.nom}</button>
        <span className="ts-petit">{fin(n.etat) ?? equipageEnJeu(n.etat).map((x) => fil.participants[x.participant]?.nom ?? x.participant).join(', ')}</span>
        <div className="ts-ent-pv"><Reglage famille="sante" saisie gris nom={`Coque de ${n.nom}`} valeur={f.pv} maximum={f.pv_max} sur={f.pv_max} desactive={!gestes.ouvert} onChange={(x) => { if (x !== f.pv) void gestes.jouer(surNavire(n.cle, 'pv', { delta: x - f.pv })); }} /><small>{NOMS_CLASSES[n.etat.combat.classe]}, CA {f.ca}</small></div>
      </div>
    </li>
  );
}
const Tuile = ({ nom, portrait, dit, marque, eteint, onOuvrir }: { nom: string; portrait: string | null; dit: string; marque?: string; eteint?: boolean; onOuvrir: () => void }) => (
  <li>
    <button type="button" className="ts-esp-tuile" aria-label={`Ouvrir la fiche de ${nom}`} onClick={onOuvrir}>
      <PortraitDe personne={{ nom, portrait }} taille="plein" eteint={eteint} />
      <span><b>{nom}</b><small>{dit}</small></span>
      {marque && <PastilleTable sens="accent" icone={Play}>{marque}</PastilleTable>}
    </button>
  </li>
);

/** The ships of the session, then the combat sheets of the catalogue that are not in it. A ship opens its DETAILED sheet. */
function Flotte() {
  const monde = useMonde();
  const { recherche, tenue } = useMemoireEspace();
  const [vu, setVu] = useState<{ nom: string; e: EtatVaisseau } | null>(null);
  const { nous, autres } = naviresDe(monde);
  const bon = (nom: string): boolean => plat(nom).includes(plat(recherche.trim()));
  const engages = new Set(Object.entries(monde.fil.episodes).filter(([, e]) => e.statut !== 'fini').flatMap(([cle]) => Object.keys(combatDe(monde, cle)?.e.vx ?? {})));
  const catalogue = monde.preparation.reserve.filter((r) => r.genre === VAISSEAU && monde.fil.participants[`vaisseau.${r.source}`] === undefined && bon(r.nom)).flatMap((r) => { const e = departLu(r); return e ? [{ r, e }] : []; });
  const [n, a] = [nous.filter((x) => bon(x.nom)), autres.filter((x) => bon(x.nom))];
  const ouvrir = (vaisseau: string): void => tenue.changer({ lieu: { genre: 'fiche', vaisseau, retour: null } });
  const dit = (e: EtatVaisseau): string => { const f = chiffres(e); return `${NOMS_CLASSES[e.combat.classe]} · ${f.pv} PV · CA ${f.ca}`; };
  const image = (e: EtatVaisseau): string | null => monde.preparation.fichiers?.find((f) => f.cle === e.combat.portrait)?.media ?? null;
  return (
    <>
      <div className="ts-ent-outils">
        <ChampTable nom="Chercher un vaisseau" exemple="Chercher un vaisseau" icone={Search} valeur={recherche} onChange={(x) => tenue.changer({ recherche: x })} outils={recherche !== '' && <ToucheTable forme="icone" variante="fantome" icone={X} nom="Effacer la recherche" onClick={() => tenue.changer({ recherche: '' })} />} />
        <span>{nous.length + autres.length} dans la séance</span>
      </div>
      {n.length > 0 && <BlocTable famille="ident" titre="Les nôtres"><ul className="ts-esp-navires">{n.map((x) => <CarteNavire key={x.cle} n={x} onOuvrir={() => ouvrir(x.cle)} />)}</ul></BlocTable>}
      {a.length > 0 && <BlocTable famille="ident" titre="Dans la séance"><ul className="ts-esp-tuiles">{a.map((x) => <Tuile key={x.cle} nom={x.nom} portrait={x.portrait} dit={fin(x.etat) ?? dit(x.etat)} eteint={hors(x.etat) !== null} marque={engages.has(x.cle) ? 'En combat' : undefined} onOuvrir={() => ouvrir(x.cle)} />)}</ul></BlocTable>}
      {catalogue.length > 0 && <BlocTable famille="ident" titre="Au catalogue"><ul className="ts-esp-tuiles">{catalogue.map(({ r, e }) => <Tuile key={r.source} nom={r.nom} portrait={image(e)} dit={dit(e)} onOuvrir={() => setVu({ nom: r.nom, e })} />)}</ul></BlocTable>}
      {n.length + a.length + catalogue.length === 0 && <p className="ts-vide">{recherche.trim() === '' ? 'Aucun vaisseau dans la séance.' : `Aucun vaisseau ne s’appelle « ${recherche.trim()} ».`}</p>}
      {vu && <FicheCombatLue nom={vu.nom} e={vu.e} onFermer={() => setVu(null)} />}
    </>
  );
}

/** A combat sheet of the catalogue, read: it is not in the session, so nothing of it is set here. */
function FicheCombatLue({ nom, e, onFermer }: { nom: string; e: EtatVaisseau; onFermer: () => void }) {
  const f = chiffres(e);
  return (
    <PanneauTable titre={nom} sousTitre={`${NOMS_CLASSES[e.combat.classe]}. Fiche de combat du catalogue. Il entre dans la séance par « Ajouter », dans un combat.`} largeur={640} onFermer={onFermer}>
      <div className="ts-esp-panneau">
        <Cases>
          <CaseTable famille="sante" nom="Coque" valeur={f.pv} /><CaseTable famille="combat" nom="CA" valeur={f.ca} /><CaseTable famille="combat" nom="Armure" valeur={f.armure} />
          {f.vitesse !== null && <CaseTable famille="comp" nom="Vitesse" valeur={f.vitesse} />}{f.pc !== null && <CaseTable famille="ident" nom="PC" valeur={f.pc} />}{f.competence !== null && <CaseTable famille="comp" nom="Compétence" valeur={signe(f.competence)} />}
        </Cases>
        <ul className="ts-esp-lignes">{e.combat.armes.map((a) => <li key={a.id}><span className="ts-esp-mots"><b>{a.nom}</b><small>{[des(a.degats), ...ditQualites(a)].join(', ')}</small></span></li>)}</ul>
      </div>
    </PanneauTable>
  );
}

function Fiche({ vaisseau, retour }: { vaisseau: string; retour: string | null }) {
  const monde = useMonde();
  const { tenue } = useMemoireEspace();
  const { nous, autres } = naviresDe(monde);
  const visage = (n: Navire) => ({ cle: n.cle, nom: n.nom, image: <PortraitDe personne={n} taille="plein" eteint={hors(n.etat) !== null} /> });
  return (
    <div className="ts-ent">
      <div className="ts-ent-ruban">
        <RubanTable format="vaisseaux" nom="Passer à un autre vaisseau" courant={vaisseau} groupes={[nous.map(visage), autres.map(visage)]} onChoisir={(cle) => tenue.changer({ lieu: { genre: 'fiche', vaisseau: cle, retour } })}
          retour={{ icone: ArrowLeft, nom: retour === null ? 'Tous les vaisseaux' : 'Revenir au combat', onToucher: () => tenue.changer({ lieu: retour === null ? { genre: 'tous' } : { genre: 'combat', episode: retour } }) }} />
      </div>
      <div className="ts-ent-defile"><FicheVaisseau key={vaisseau} participant={vaisseau} /></div>
      <Pied />
    </div>
  );
}

/** The tablet shown to the players: their ships, a picture and a name. No figure, no key, no fight. */
function Montrable() {
  const { nous } = naviresDe(useMonde());
  return (
    <div className="ts-ent"><div className="ts-ent-defile"><div className="ts-ent-fiche">
      <BlocTable famille="ident" titre="Les nôtres"><ul className="ts-esp-tuiles">{nous.map((n) => <li key={n.cle}><span className="ts-esp-tuile"><PortraitDe personne={n} taille="plein" /><span><b>{n.nom}</b></span></span></li>)}</ul></BlocTable>
    </div></div></div>
  );
}

function Ecran() {
  const monde = useMonde();
  const { montrable } = useCoquille();
  const { lieu } = useMemoireEspace();
  if (montrable) return <Montrable />;
  if (!monde.pret) return <p className="ts-vide">Lecture des vaisseaux…</p>;
  if (lieu?.genre === 'fiche' && monde.fil.participants[lieu.vaisseau]) return <Fiche vaisseau={lieu.vaisseau} retour={lieu.retour} />;
  const episode = lieu === null ? enCoursIci(rencontresDe(monde)) : lieu.genre === 'combat' ? lieu.episode : null;
  // A fight taken back, or over, has no screen of its own any more: the list says where it stands.
  const c = episode === null || monde.fil.episodes[episode]?.statut !== 'en_cours' ? null : combatDe(monde, episode);
  if (c && episode !== null) return c.e.phase === 'cours' ? <CombatEnCours key={episode} episode={episode} c={c} /> : <PreparerCombat key={episode} episode={episode} c={c} />;
  return <div className="ts-ent"><div className="ts-ent-defile"><div className="ts-ent-fiche"><Combats /><Flotte /></div></div></div>;
}

/** The tab « Vaisseaux » of the game screen: the space fights of the scene, then the ships and their sheets. */
export default function Vaisseaux() {
  return <MondeDeLaSeance><Ecran /></MondeDeLaSeance>;
}
