import { Rocket, Swords, Undo2, Zap } from 'lucide-react';
import type { ReactNode } from 'react';

import { derriere, estChasseur, pcDepart, routeDe } from '../../../../../../src/outils/swn/seance/course-regles';
import { AuxPostes } from '../entites/bord';
import { NOMS_CLASSES, NOMS_POSTES, portraitDe } from '../entites/lecture';
import { PostesInconnus } from '../entites/postes-inconnus';
import { ActionPoste, ActionsPostes, BlocTable, Etiquette, Etiquettes, PastilleTable, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { Chiffre, ImageVaisseau, chiffresDe } from './commun';
import { useCourse } from './contexte';
import { aNom, carteDe, conduite, deNom, effets, equipiers, nomDe, postesDe, type ActionMontree, type PosteMontre } from './modele';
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

/** What an action says on its key: the roll first, then what the weapon does. */
const coupe = (jet: string | undefined): [string | undefined, string] => { const [des, ...reste] = (jet ?? '').split(' · '); return [des || undefined, reste.join(' · ')]; };

/** The weapons, first and across the whole card: one a line, what it does under its name, the plain shot and the aimed one beside. */
function Artillerie({ poste, touche }: { poste: PosteMontre; touche: (a: ActionMontree, plus?: { nom: string; jet?: string }) => ReactNode }) {
  const de = (genre: string) => poste.actions.filter((a) => a.cle.startsWith(`${genre}.`));
  const armes = de('tir').map((tir) => ({ tir, vise: de('vise').find((v) => v.cle.slice(5) === tir.cle.slice(4)) }));
  const reste = poste.actions.filter((a) => !a.cle.includes('.'));
  return (
    <section aria-label={poste.titre}>
      <h4 className="ts-poste-titre">{poste.titre}</h4>
      {armes.length > 0 && (
        <ul className="ts-crs-armes">
          {armes.map(({ tir, vise }) => (
            <li key={tir.cle} aria-label={tir.nom}>
              <span className="ts-crs-mots"><b>{tir.nom}</b><small>{coupe(tir.jet)[1]}</small></span>
              {touche(tir, { nom: 'Tir unique', jet: coupe(tir.jet)[0] })}
              {vise && touche(vise, { nom: 'Tir visé', jet: coupe(vise.jet)[0] })}
            </li>
          ))}
        </ul>
      )}
      {reste.length > 0 && <div className="ts-crs-reste">{reste.map((a) => touche(a))}</div>}
    </section>
  );
}

/** The card of a ship, the whole height: its picture and its figures, what weighs on it, then what each post may do. */
function Vaisseau({ cle }: { cle: string }) {
  const c = useCourse();
  const { etat, memoire } = c;
  const { tenue } = memoire;
  const v = etat.v[cle]!;
  const { ca, armure, vitesse } = chiffresDe(c, cle);
  const gens = equipiers(v);
  const voulu = memoire.equipier[cle];
  // A crew of the GM is played as a whole; aboard one of ours, someone acts.
  const par = v.joueurs ? (voulu !== undefined && gens.includes(voulu) ? voulu : gens[0] ?? null) : null;
  const postes = postesDe(c, cle, par);
  const artillerie = postes.find((p) => p.cle === 'artillerie');
  const autres = postes.filter((p) => p !== artillerie);
  // Three columns at most: with three posts beside it, what is done in place of the post goes under them.
  const colonnes = autres.length > 3 ? autres.filter((p) => p.cle !== 'general') : autres;
  const dessous = autres.find((p) => !colonnes.includes(p));
  const plan = v.joueurs ? null : conduite(c, cle);
  const tour = etat.actif === cle;
  const nomDuBord = (k: string): string => c.monde.fil.participants[k]?.nom ?? k;
  const regler = () => tenue.changer({ panneau: { t: 'regler', concurrent: cle } });
  const jouer = (a: ActionMontree) => {
    if (a.cibler) return tenue.changer({ panneau: { t: 'contre', titre: a.nom, geste: a.geste, champ: 'contre', cibles: Object.keys(etat.v).filter((k) => k !== cle) } });
    void c.jouer(a.geste);
  };
  const touche = (a: ActionMontree, plus?: { nom: string; jet?: string }) =>
    <ActionPoste key={a.cle} nom={plus?.nom ?? a.nom} prix={a.prix} jet={plus ? plus.jet : a.jet} raison={a.raison ?? (c.libre ? undefined : c.fini ? 'La course est finie' : 'Un instant')} onToucher={() => jouer(a)} />;
  return (
    <section className={`ts-crs-plaque ts-crs-vaisseau${tour ? ' ts-crs-actif' : ''}`} aria-label={v.nom}>
      <header>
        <span className="ts-crs-photo"><ImageVaisseau cle={cle} eteint={v.pv === 0} /></span>
        <div className="ts-crs-qui">
          <h2>{v.nom}{tour ? <PastilleTable sens="accent" icone={Swords}>À son tour</PastilleTable> : <PastilleTable>{Object.hasOwn(etat.joues, cle) ? 'A joué' : 'Attend son tour'}</PastilleTable>}</h2>
          <span className="ts-petit">{NOMS_CLASSES[v.classe]} · {v.pv} PV sur {v.pv_max}</span>
        </div>
        <ToucheTable icone={Rocket} marge="serree" nom={`Fiche : ${v.nom}`} onClick={regler}>Fiche</ToucheTable>
        <div className="ts-crs-cases">
          <Chiffre famille="ident" nom="CA" valeur={ca} />
          <Chiffre famille="ident" nom="Armure" valeur={armure} />
          <Chiffre famille="comp" nom="Vitesse" valeur={vitesse} />
          <Chiffre famille="objet" nom="PC" valeur={v.pc} sous={`sur ${pcDepart(v, c.e)}`} disabled={!c.libre} onToucher={regler} />
        </div>
      </header>
      <Effets cle={cle} />
      <Route cle={cle} />
      <CarteTenue cle={cle} />
      {plan && <ToucheTable large taille="grande" jet="ident" icone={Zap} disabled={!c.libre || !plan.jouable} precision={plan.dit} onClick={() => void c.jouer({ nom: 'conduire', donnees: { concurrent: cle } })}>L’app le conduit</ToucheTable>}
      {v.joueurs && (
        <AuxPostes navire={v.nom} choisi={par} onChoisir={(k) => tenue.changer({ equipier: { ...memoire.equipier, [cle]: k } })}
          membres={gens.map((k) => ({ cle: k, nom: nomDuBord(k), portrait: portraitDe(c.monde, k), dit: v.equipage[k]!.postes.map((p) => NOMS_POSTES[p]).join(', ') || 'Sans poste' }))} />
      )}
      {v.joueurs && par !== null && <PostesInconnus parmi={v.equipage[par]!.postes} />}
      {artillerie && <Artillerie poste={artillerie} touche={touche} />}
      <ActionsPostes colonnes={3} postes={colonnes.map((p) => ({ cle: p.cle, titre: p.titre, actions: p.actions.map((a) => touche(a)) }))} />
      {dessous && <section aria-label={dessous.titre}><h4 className="ts-poste-titre">{dessous.titre}</h4><div className="ts-crs-reste">{dessous.actions.map((a) => touche(a))}</div></section>}
      {!tour && etat.actif !== null && <ToucheTable className="ts-crs-revenir" icone={Undo2} large onClick={() => tenue.changer({ regarde: null })}>Revenir {aNom(nomDe(c, etat.actif))}</ToucheTable>}
    </section>
  );
}
