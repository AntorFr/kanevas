import { SlidersHorizontal, Zap } from 'lucide-react';

import { derriere, estChasseur, pcDepart, routeDe } from '../../../../../../src/outils/swn/seance/course-regles';
import { AuxPostes } from '../entites/bord';
import { NOMS_CLASSES, NOMS_POSTES, portraitDe } from '../entites/lecture';
import { PostesInconnus } from '../entites/postes-inconnus';
import { ActionPoste, ActionsPostes, BlocTable, CaseTable, Etiquette, Etiquettes, PastilleTable, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { ImageVaisseau, chiffresDe } from './commun';
import { useCourse } from './contexte';
import { carteDe, conduite, deNom, effets, equipiers, nomDe, postesDe, type ActionMontree } from './modele';
import { vaisseauVu } from './ordre';

const ETATS_CHASSEUR = [{ valeur: 'pret', libelle: 'Prêt' }, { valeur: 'tire', libelle: 'A tiré' }, { valeur: 'desactive', libelle: 'Écarté' }, { valeur: 'abattu', libelle: 'Abattu' }] as const;

/** What the ship on the screen may do, post by post; a fighter of the patrol has its shot and its state. */
export function Actions() {
  const c = useCourse();
  const vu = vaisseauVu(c);
  if (vu === null) return null;
  return estChasseur(vu) ? <Chasseur key={vu} cle={vu} /> : <Vaisseau key={vu} cle={vu} />;
}

function Chasseur({ cle }: { cle: string }) {
  const c = useCourse();
  const x = c.etat.patrouille[cle]!;
  const p = c.d?.patrouille;
  return (
    <BlocTable famille="combat" titre={nomDe(c, cle)} aide={c.etat.actif === cle ? 'À son tour' : undefined}>
      <div className="ts-crs-colonne">
        <p>Il vise <b>{nomDe(c, x.cible)}</b>{p && <> · CA {p.ca} · {p.arme.nom}, {p.arme.degats}</>}</p>
        <ToucheTable jet="combat" taille="grande" icone={Zap} disabled={!c.libre || x.etat !== 'pret'} precision={x.etat === 'pret' ? undefined : 'Il ne peut plus tirer à cette étape'} onClick={() => void c.jouer({ nom: 'tir_chasseur', donnees: { chasseur: cle } })}>Tirer</ToucheTable>
        <SegmentsTable large nom={`État ${deNom(nomDe(c, cle))}`} options={ETATS_CHASSEUR} valeur={x.etat} disabled={!c.libre} onChange={(etat) => void c.jouer({ nom: 'chasseur', donnees: { chasseur: cle, etat } })} />
      </div>
    </BlocTable>
  );
}

/** What a ship is under, each label taken off by hand. */
export function Effets({ cle }: { cle: string }) {
  const c = useCourse();
  const l = effets(c, cle);
  if (l.length === 0) return null;
  return (
    <Etiquettes>
      {l.map((x) => (
        <Etiquette key={x.cle} nom={x.nom} famille={x.sens === 'bon' ? 'comp' : 'combat'} valeur={x.valeur || undefined}
          bulle={{ texte: x.texte, actions: c.libre && <ToucheTable marge="serree" onClick={() => void c.jouer(x.oter)}>Retirer</ToucheTable> }} />
      ))}
    </Etiquettes>
  );
}

/** Which way a ship takes at this stage, while its race roll is not made. */
export function Route({ cle }: { cle: string }) {
  const c = useCourse();
  const v = c.etat.v[cle]!;
  const routes = c.e?.routes ?? [];
  if (routes.length < 2) return null;
  const nom = (r: (typeof routes)[number]): string => `${r.nom ?? r.cle}${r.bonus ? ` ${r.bonus > 0 ? '+' : '−'}${Math.abs(r.bonus)}` : ''}`;
  return <SegmentsTable large nom={`Route ${deNom(v.nom)}`} options={routes.map((r) => ({ valeur: r.cle, libelle: nom(r) }))} valeur={routeDe(v, c.e)?.cle ?? ''} disabled={!c.libre || v.jet !== null} onChange={(route) => void c.jouer({ nom: 'route', donnees: { concurrent: cle, route } })} />;
}

/** The card a ship holds: its name, what it does, and the key that plays it. */
export function CarteTenue({ cle }: { cle: string }) {
  const c = useCourse();
  const carte = carteDe(c.d, c.etat.v[cle]!.carte);
  if (!carte) return null;
  const jouer = () => {
    const geste = { nom: 'carte_jouer', donnees: { concurrent: cle } };
    const { t } = carte.effet;
    const autres = Object.keys(c.etat.v).filter((k) => k !== cle);
    const vifs = Object.values(c.etat.patrouille).some((x) => x.etat === 'pret' || x.etat === 'tire');
    const suivi = derriere(c.etat, c.e, cle);
    if (t === 'brouiller') return c.memoire.tenue.changer({ panneau: { t: 'contre', titre: carte.nom, geste, champ: 'cible', cibles: autres } });
    if (t === 'mine' && vifs) return c.memoire.tenue.changer({ panneau: { t: 'contre', titre: carte.nom, geste, champ: 'cible', cibles: [...(suivi === null ? [] : [suivi]), 'patrouille'] } });
    void c.jouer(geste);
  };
  return <ToucheTable large marge="serree" disabled={!c.libre} precision={carte.texte} onClick={jouer}>Jouer la carte : {carte.nom}</ToucheTable>;
}

function Vaisseau({ cle }: { cle: string }) {
  const c = useCourse();
  const { etat, memoire } = c;
  const v = etat.v[cle]!;
  const { ca, armure, vitesse } = chiffresDe(c, cle);
  const gens = equipiers(v);
  const voulu = memoire.equipier[cle];
  // A crew of the GM is played as a whole; aboard one of ours, someone acts.
  const par = v.joueurs ? (voulu !== undefined && gens.includes(voulu) ? voulu : gens[0] ?? null) : null;
  const postes = postesDe(c, cle, par);
  const plan = v.joueurs ? null : conduite(c, cle);
  const nomDuBord = (k: string): string => c.monde.fil.participants[k]?.nom ?? k;
  const jouer = (a: ActionMontree) => {
    if (a.cibler) return memoire.tenue.changer({ panneau: { t: 'contre', titre: a.nom, geste: a.geste, champ: 'contre', cibles: Object.keys(etat.v).filter((k) => k !== cle) } });
    void c.jouer(a.geste);
  };
  const actions = (l: ActionMontree[]) => l.map((a) => <ActionPoste key={a.cle} nom={a.nom} prix={a.prix} jet={a.jet} raison={a.raison ?? (c.libre ? undefined : c.fini ? 'La course est finie' : 'Un instant')} onToucher={() => jouer(a)} />);
  return (
    <section className={`ts-crs-vaisseau${etat.actif === cle ? ' ts-crs-actif' : ''}`} aria-label={v.nom}>
      <div className="ts-crs-fiche">
        <span className="ts-crs-grande"><ImageVaisseau cle={cle} /></span>
        <div className="ts-crs-qui">
          <h2>{v.nom}<span className="ts-petit">{NOMS_CLASSES[v.classe]}</span>{etat.actif === cle ? <PastilleTable sens="accent">À son tour</PastilleTable> : <PastilleTable>{Object.hasOwn(etat.joues, cle) ? 'A joué' : 'Attend son tour'}</PastilleTable>}</h2>
          <div className="ts-crs-cases">
            <CaseTable famille="sante" nom="PV" valeur={v.pv} secondaire={`sur ${v.pv_max}`} />
            <CaseTable famille="combat" nom="CA" valeur={ca} />
            <CaseTable famille="combat" nom="Armure" valeur={armure} />
            <CaseTable famille="attr" nom="Vitesse" valeur={vitesse} />
            <CaseTable famille="objet" nom="PC" valeur={v.pc} secondaire={`sur ${pcDepart(v, c.e)}`} />
          </div>
        </div>
        <ToucheTable forme="icone" icone={SlidersHorizontal} nom={`Régler ${v.nom}`} onClick={() => memoire.tenue.changer({ panneau: { t: 'regler', concurrent: cle } })} />
      </div>
      <Effets cle={cle} />
      <Route cle={cle} />
      <CarteTenue cle={cle} />
      {plan && <ToucheTable large taille="grande" jet="ident" icone={Zap} disabled={!c.libre || !plan.jouable} precision={plan.dit} onClick={() => void c.jouer({ nom: 'conduire', donnees: { concurrent: cle } })}>L’app le conduit</ToucheTable>}
      {v.joueurs && (
        <AuxPostes navire={v.nom} choisi={par} onChoisir={(k) => memoire.tenue.changer({ equipier: { ...memoire.equipier, [cle]: k } })}
          membres={gens.map((k) => ({ cle: k, nom: nomDuBord(k), portrait: portraitDe(c.monde, k), dit: v.equipage[k]!.postes.map((p) => NOMS_POSTES[p]).join(', ') || 'Sans poste' }))} />
      )}
      {v.joueurs && par !== null && <PostesInconnus parmi={v.equipage[par]!.postes} />}
      <ActionsPostes colonnes={postes.length > 2 ? 3 : 2} postes={postes.map((p) => ({ cle: p.cle, titre: p.titre, actions: actions(p.actions) }))} />
    </section>
  );
}
