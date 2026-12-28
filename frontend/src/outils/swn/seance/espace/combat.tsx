import { Eye, EyeOff, HeartCrack, Hourglass, Rocket, Settings2, Sparkles, Swords, UserRound, type LucideIcon } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import type { Lecture } from '../../../../../../src/outils/table/seance/contrat';
import { espace, type ContexteEspace } from '../../../../../../src/outils/swn/seance/espace';
import type { Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { DesLibres, ActionPoste, ActionsPostes, Camp, CaseTable, Etiquette, Etiquettes, OrdreCombat, PastilleTable, ToucheTable, type FamilleTable, type SeparateurOrdre, type TeteOrdre } from '../../../table/seance/ui';
import { lancerLibre } from '../../../table/seance/journal/des';
import { JournalDeSeance } from '../../../table/seance/journal/journal';
import { estDite } from '../../../table/seance/journal/lecture';
import { PortraitDe } from '../entites/commun';
import { NOMS_CLASSES, NOMS_POSTES, portraitDe } from '../entites/lecture';
import { useMonde } from '../entites/monde';
import { conclusionsDe, finir, gardeDe, nommer, roundsDe, surCombat, surFil, surNavire, useGestesCombat } from './gestes';
import {
  attentesDe, campDe, chiffresCombat, ditHors, ditQualites, estInstallation, horsJeu, membresDe, meneParJoueurs, nomDe, offresArmes, offresDuPoste, offresGenerales, ordre, poidsSur, premierMembre, sousNom,
  type Combat, type Offre, type OffreGenerale, type Poids,
} from './lecture';
import { useMemoireEspace } from './memoire';
import { PanneauxCombat, type Panneau } from './panneaux';
import { entreeAttente, suiteConclue } from './reglement';

/** What every piece of the fight needs: its episode, its rules, how to play a gesture, how to open a panel. */
export interface Scene {
  episode: string;
  c: Combat;
  gestes: ReturnType<typeof useGestesCombat>;
  ouvrir: (p: Panneau | null) => void;
}

/** The picture of a fighter, framed by its side. */
export function Image({ c, v, eteint }: { c: Combat; v: string; eteint?: boolean }) {
  const monde = useMonde();
  return <Camp camp={campDe(c, v)} mot={false}><PortraitDe personne={{ nom: nomDe(c, v), portrait: portraitDe(monde, v) }} taille="plein" eteint={eteint} /></Camp>;
}

const MARQUES = { silhouette: { icone: <UserRound size={14} aria-hidden="true" />, dit: 'en silhouette pour les joueurs' }, cache: { icone: <EyeOff size={14} aria-hidden="true" />, dit: 'caché aux joueurs' } } as const;

/** The heads of the order from the one who plays, the next round after a line, those who are out at the end. */
function tetesDuCombat({ c, gestes, ouvrir }: Scene): (TeteOrdre | SeparateurOrdre)[] {
  const tous = ordre(c);
  const i = Math.max(0, tous.indexOf(c.e.courant ?? ''));
  const file = [...tous.slice(i), ...tous.slice(0, i)];
  const tete = (v: string): TeteOrdre => {
    const f = chiffresCombat(c, v);
    const x = c.e.vx[v]!;
    const n = c.navire(v);
    const fin = ditHors(c, v);
    const nom = nomDe(c, v);
    return {
      cle: v, nom, image: <Image c={c} v={v} />, hors: horsJeu(c, v), ...(x.vue === 'portrait' || x.fixe ? {} : { marque: MARQUES[x.vue] }),
      ...(f.pv === null || n === null ? { phrase: fin ?? (x.duree > 0 ? `Encore ${x.duree} ${x.duree > 1 ? 'tours' : 'tour'}` : 'Installation') }
        : { chiffre: <><span className="ts-ordre-ligne ts-esp-classe">{NOMS_CLASSES[n.combat.classe]}</span><CaseTable famille="sante" seule nom={`PV de ${nom}`} valeur={f.pv} etat={f.pv === 0 ? 'zero' : undefined} disabled={!gestes.ouvert} geste="régler" onToucher={() => ouvrir({ genre: 'coque', v })} /></> }),
      ligne: fin ?? (f.ca === null ? undefined : <>CA <b>{f.ca}</b></>),
    };
  };
  const enJeu = file.filter((v) => !horsJeu(c, v));
  const suivants = enJeu.filter((v) => tous.indexOf(v) < i);
  const dehors = file.filter((v) => horsJeu(c, v));
  return [
    ...enJeu.filter((v) => !suivants.includes(v)).map(tete),
    ...(suivants.length > 0 ? [{ cle: 'round', separateur: `R${c.e.round + 1}`, dit: `Round ${c.e.round + 1}` }, ...suivants.map(tete)] : []),
    ...(dehors.length > 0 ? [{ cle: 'dehors', separateur: '', dit: 'Hors du combat' }, ...dehors.map(tete)] : []),
  ];
}

const FAMILLES: Readonly<Record<Poids['genre'], { famille: FamilleTable; icone: LucideIcon }>> = {
  crise: { famille: 'combat', icone: HeartCrack }, effet: { famille: 'comp', icone: Sparkles }, temps: { famille: 'ident', icone: Hourglass }, avance: { famille: 'objet', icone: Rocket },
};
/** What weighs on a ship: each label says what it does, how long, and is taken off by its own key. */
function Poids({ s, v }: { s: Scene; v: string }) {
  const l = poidsSur(s.c, v);
  if (l.length === 0) return null;
  return (
    <Etiquettes>
      {l.map((p) => (
        <Etiquette key={p.cle} nom={p.nom} {...FAMILLES[p.genre]} valeur={p.valeur}
          bulle={{
            texte: p.texte, duree: p.duree,
            actions: p.oter ? <ToucheTable marge="serree" disabled={!s.gestes.ouvert} onClick={() => void s.gestes.jouer(surCombat(s.episode, p.oter!.commande, p.oter!.donnees))}>Retirer</ToucheTable>
              : <ToucheTable marge="serree" onClick={() => s.ouvrir({ genre: 'reglages', v })}>Régler</ToucheTable>,
          }} />
      ))}
    </Etiquettes>
  );
}

const Case = ({ famille, nom, valeur, sous, onToucher, disabled }: { famille: FamilleTable; nom: string; valeur: number; sous?: string; onToucher?: () => void; disabled?: boolean }) => (
  <span className="ts-esp-case"><CaseTable famille={famille} seule nom={nom} valeur={valeur} onToucher={onToucher} disabled={disabled} geste="régler" /><span aria-hidden="true"><b>{nom}</b>{sous && <small>{sous}</small>}</span></span>
);

/** The posts one acts from: a key per action. A price is paid when it is touched; one key too many is taken back by « Annuler ». */
function Actions({ s, v, membre, postes }: { s: Scene; v: string; membre: string | null; postes: readonly Poste[] }) {
  const { c, gestes, episode, ouvrir } = s;
  const plus = membre === null ? {} : { pour: membre };
  const jouer = (o: Offre): void => {
    if (o.choix === 'adversaire') ouvrir({ genre: 'adversaire', v, action: o.action, membre });
    else if (o.choix === 'poste') ouvrir({ genre: 'poste', v, membre });
    else void gestes.jouer(surCombat(episode, 'agir', { vaisseau: v, action: o.action }, plus));
  };
  const touche = (cle: string, o: Pick<Offre, 'nom' | 'prix' | 'jet' | 'raison'>, onToucher: () => void): ReactNode =>
    <ActionPoste key={cle} nom={o.nom} prix={o.prix} jet={o.jet || undefined} raison={o.raison ?? (gestes.ouvert ? undefined : 'Rien ne s’écrit en ce moment.')} onToucher={onToucher} />;
  const general = (o: OffreGenerale): void => void gestes.jouer(surCombat(episode, o.action, { vaisseau: v, ...(o.crise === undefined ? {} : { crise: o.crise }) }, plus));
  const colonnes = postes.filter((p) => p !== 'artillerie').map((p) => ({ cle: p, titre: NOMS_POSTES[p], actions: offresDuPoste(c, v, p).map((o) => touche(o.action, o, () => jouer(o))) }));
  return (
    <>
      {postes.includes('artillerie') && <Artillerie s={s} v={v} membre={membre} touche={touche} />}
      <ActionsPostes colonnes={3} postes={[
        ...colonnes,
        ...(membre === null ? [] : [{ cle: 'general', titre: 'Au lieu du poste', actions: offresGenerales(c, v, membre).map((o) => touche(o.cle, o, () => general(o))) }]),
      ]} />
    </>
  );
}

function Artillerie({ s, v, membre, touche }: { s: Scene; v: string; membre: string | null; touche: (cle: string, o: Pick<Offre, 'nom' | 'prix' | 'jet' | 'raison'>, f: () => void) => ReactNode }) {
  const { armes, toutes } = offresArmes(s.c, v);
  const fixe = estInstallation(s.c, v);
  const plus = membre === null ? {} : { pour: membre };
  const tirer = (ids: string[], vise: boolean): void => void s.gestes.jouer(surCombat(s.episode, 'tirer', { ...nommer(v, fixe), armes: ids, ...(vise ? { vise: true } : {}) }, plus));
  return (
    <section className="ts-esp-armes" aria-label={NOMS_POSTES.artillerie}>
      <h4 className="ts-poste-titre">{NOMS_POSTES.artillerie}</h4>
      {armes.length === 0 && <p className="ts-petit">Aucune arme.</p>}
      <ul>
        {armes.map(({ arme, note, tir, vise }) => (
          <li key={arme.id}>
            <span className="ts-esp-arme"><b>{arme.nom}</b><small>{note}</small></span>
            {ditQualites(arme).length > 0 && <Etiquettes>{ditQualites(arme).map((q) => <Etiquette key={q} nom={q} famille="combat" taille="qualite" />)}</Etiquettes>}
            <span className="ts-esp-tirs">
              {touche('tir', tir, () => (tir.choix ? s.ouvrir({ genre: 'adversaire', v, action: 'tir', arme: arme.id, membre }) : tirer([arme.id], false)))}
              {vise && touche('vise', vise, () => tirer([arme.id], true))}
            </span>
          </li>
        ))}
        {toutes && <li><span className="ts-esp-tirs">{touche('toutes', toutes, () => tirer(armes.filter((a) => a.raison === undefined && a.arme.esquive === undefined).map((a) => a.arme.id), false))}</span></li>}
      </ul>
    </section>
  );
}

const TOUS_LES_POSTES = ['artillerie', 'passerelle', 'ingenierie', 'comms'] as const;

/**
 * The FIGHT card of a ship: its figures of the moment, what weighs on it, and what each post may do now. The detailed sheet is
 * another thing, behind « Fiche ». A crew of NPCs is one: its posts are shown together and the app rolls for it.
 */
function Carte({ s, v }: { s: Scene; v: string }) {
  const { c, gestes, ouvrir } = s;
  const monde = useMonde();
  const { membres: choisis, tenue } = useMemoireEspace();
  const f = chiffresCombat(c, v);
  const nom = nomDe(c, v);
  const fin = ditHors(c, v);
  const fixe = estInstallation(c, v);
  const membres = membresDe(c, v);
  const choisi = membres.some((x) => x.cle === choisis[v]) ? choisis[v]! : premierMembre(membres);
  const membre = membres.find((x) => x.cle === choisi);
  const etat = c.navire(v);
  const improvise = etat !== null && etat.source === null;
  const garde = improvise ? gardeDe(gestes.journal, v) : null;
  return (
    <article className={`ts-esp-carte${c.e.courant === v ? ' ts-esp-tour' : ''}`} aria-label={`Carte de combat de ${nom}`}>
      <header>
        <div className="ts-esp-image"><Image c={c} v={v} eteint={fin !== null} /></div>
        <div className="ts-esp-qui">
          <h3>{nom}</h3>
          {fin ? <PastilleTable>{fin}</PastilleTable> : c.e.courant === v ? <PastilleTable icone={Swords}>À son tour</PastilleTable> : null}
          <span className="ts-petit">{sousNom(c, v)}</span>
        </div>
        <div className="ts-esp-outils">
          {!fixe && <ToucheTable icone={Rocket} marge="serree" onClick={() => tenue.changer({ lieu: { genre: 'fiche', vaisseau: v, retour: s.episode } })}>Fiche</ToucheTable>}
          <ToucheTable forme="icone" icone={Settings2} nom={`Régler ${nom} dans ce combat`} onClick={() => ouvrir({ genre: 'reglages', v })} />
        </div>
        {f.ca !== null && (
          <div className="ts-esp-chiffres">
            <Case famille="ident" nom="CA" valeur={f.ca} />
            <Case famille="ident" nom="Armure" valeur={f.armure ?? 0} />
            {f.vitesse !== null && <Case famille="comp" nom="Vitesse" valeur={f.vitesse} />}
            {f.pc !== null && <Case famille="objet" nom="PC" valeur={f.pc} sous={`sur ${f.pc_base}`} disabled={!gestes.ouvert} onToucher={() => ouvrir({ genre: 'reglages', v })} />}
          </div>
        )}
      </header>
      <Poids s={s} v={v} />
      {fin !== null ? <p className="ts-petit">Il ne joue plus. « Régler » le fait revenir, ou lui rend des points de coque.</p> : (
        <>
          {membres.length > 0 && (
            <div className="ts-esp-equipage" role="group" aria-label={`Équipage de ${nom}`}>
              {membres.map((x) => (
                <button key={x.cle} type="button" className="ts-esp-membre" aria-pressed={x.cle === choisi} onClick={() => tenue.changer({ membres: { ...choisis, [v]: x.cle } })}>
                  <PortraitDe personne={{ nom: x.nom, portrait: portraitDe(monde, x.cle) }} taille="s" />
                  <span><b>{x.nom}</b><small>{x.fait !== null ? 'A agi' : x.postes.map((p) => NOMS_POSTES[p]).join(', ') || 'Sans poste'}</small></span>
                </button>
              ))}
            </div>
          )}
          {meneParJoueurs(c, v)
            ? membre ? <Actions s={s} v={v} membre={membre.cle} postes={membre.postes} /> : <p className="ts-petit">Personne n’est à bord : « Fiche » le règle.</p>
            : <Actions s={s} v={v} membre={null} postes={fixe ? ['artillerie'] : TOUS_LES_POSTES} />}
        </>
      )}
      {improvise && (
        <p className="ts-esp-garder">
          <span>{garde === null ? 'Vaisseau improvisé à la table.' : 'Sa fiche de combat est à créer, au bilan de la séance.'}</span>
          <ToucheTable marge="serree" disabled={!gestes.ouvert} onClick={() => void (garde === null ? gestes.jouer(surNavire(v, 'garder')) : gestes.annuler(garde))}>{garde === null ? 'Garder au catalogue' : 'Ne plus la garder'}</ToucheTable>
        </p>
      )}
    </article>
  );
}

/** What the rules propose and never do alone: a side is gone, a ship should not be there. */
export const propositionsDe = (c: Combat, episode: string) => espace.propositions!(c.l as Lecture<ContexteEspace>, `episode:${episode}`);

/** Whether the players' screen shows the order of this fight, and the key that shows it or takes it away. */
export function MontrerOrdre({ s }: { s: Pick<Scene, 'episode' | 'gestes'> }) {
  const { fil } = useMonde();
  const montre = Object.values(fil.ecran.calques).some((x) => x.genre === 'episode' && x.episode === s.episode) || (fil.ecran.vue.genre === 'episode' && fil.ecran.vue.episode === s.episode);
  const vue = fil.ecran.vue.genre === 'episode' && fil.ecran.vue.episode === s.episode;
  const cle = Object.entries(fil.ecran.calques).find(([, x]) => x.genre === 'episode' && x.episode === s.episode)?.[0] ?? 'initiative';
  const basculer = (): void => void s.gestes.jouer(vue ? surFil(fil.ecran.garde ? 'remettre_ecran' : 'masquer', {}) : surFil('calque', { calque: cle, pose: montre ? null : { genre: 'episode', episode: s.episode } }));
  return <ToucheTable variante="table" choisie={montre} icone={montre ? EyeOff : Eye} disabled={!s.gestes.ouvert} onClick={basculer}>{montre ? 'Retirer l’ordre de l’écran des joueurs' : 'Montrer l’ordre aux joueurs'}</ToucheTable>;
}

/** The space fight under way: its order, the card of who plays or is looked at, the journal with what waits for an answer. */
export function CombatEnCours({ episode, c }: { episode: string; c: Combat }) {
  const { regardee, tenue } = useMemoireEspace();
  const gestes = useGestesCombat();
  const monde = useMonde();
  const [panneau, ouvrir] = useState<Panneau | null>(null);
  const s: Scene = { episode, c, gestes, ouvrir };
  const v = regardee !== null && Object.hasOwn(c.e.vx, regardee) ? regardee : c.e.courant ?? ordre(c)[0]!;
  const tetes = tetesDuCombat(s);
  const suivant = tetes.filter((t): t is TeteOrdre => 'nom' in t && !t.hors)[1];
  const conclus = useMemo(() => conclusionsDe(gestes.journal), [gestes.journal]);
  const rounds = useMemo(() => roundsDe(gestes.journal, episode), [gestes.journal, episode]);
  const finie = propositionsDe(c, episode)[0];
  return (
    <div className="ts-esp-combat">
      <OrdreCombat titre={monde.fil.episodes[episode]?.titre ?? 'Combat spatial'} format="vaisseaux" round={c.e.round} aide="touche les PV pour les changer" onTous={() => tenue.changer({ lieu: { genre: 'tous' } })}
        tetes={tetes} tour={c.e.courant ?? ''} regardee={regardee} onRegarder={(cle) => tenue.changer({ regardee: cle === c.e.courant ? null : cle })}
        suivant={{ ...(suivant ? { precision: suivant.nom } : {}), ...(gestes.ouvert ? {} : { raison: 'Pas maintenant' }), onToucher: () => { tenue.changer({ regardee: null }); void gestes.jouer(surCombat(episode, 'suivant', { depuis_pas: c.e.pas })); } }}
        onAjouter={() => ouvrir({ genre: 'ajout' })} onFinir={() => { tenue.changer({ lieu: { genre: 'tous' }, regardee: null }); void gestes.jouer(finir(episode)); }} />
      {finie && <p className="ts-esp-mot" role="status">{espace.dire(finie.dit, {})}</p>}
      <div className="ts-esp-deux">
        <Carte s={s} v={v} />
        <div className="ts-esp-suivi">
          <JournalDeSeance
            attente={attentesDe(c).map((a) => entreeAttente(s, a))}
            lieu={(l) => rounds.get(l.rang) ?? 'Avant ce combat'}
            habiller={(l) => (estDite(l.ligne) && l.ligne.compte ? suiteConclue(s, conclus, l.ligne) : undefined)}
            des={<DesLibres onLancer={(jet) => void gestes.jouer(lancerLibre(jet))} />} />
          <MontrerOrdre s={s} />
        </div>
      </div>
      {panneau && <PanneauxCombat s={s} panneau={panneau} />}
    </div>
  );
}
