import { useState, type ReactNode } from 'react';

import { Bouton, ListeValeurs, LigneValeur, Segments } from '../../../ui';
import { cleAction, type ActionNiveau, type Niveau } from './action-niveau';
import { CarteTalent, GrilleChoix } from './carte-talent';
import { Achat } from './FournisseurEnNiveau';
import type { OptionGratuite, OptionTalent, Talent, VuePersonnage } from './types';

/**
 * « Talents et classe » while the banner is open (E-45 « The talent cards », « The free techniques »). Every offer, reason and
 * due is the module's: the screen only groups and filters them.
 */

type Filtre = 'tous' | 'monter' | 'combat' | 'non_combat';
const FILTRES: { valeur: Filtre; libelle: string }[] = [
  { valeur: 'tous', libelle: 'Tous' },
  { valeur: 'monter', libelle: 'Monter un talent' },
  { valeur: 'combat', libelle: 'Combat' },
  { valeur: 'non_combat', libelle: 'Hors combat' },
];

const cleDe = (id: string, competence?: string | null) => (competence ? `${id}:${competence}` : id);
const prisAu = (niveau: number | null | undefined) => (niveau ? `pris au niveau ${niveau}` : 'pris');

/** The block of cards of a level that gives a talent; `null` otherwise, the sheet's list stands. */
export function cartesDuNiveau(vue: VuePersonnage, n: Niveau): { aide?: string; contenu: ReactNode } | null {
  const t = vue.options?.talents;
  if (!t) return null;
  const choisi = t.choisi ? cleDe(t.choisi.id, t.choisi.competence) : null;
  const bonus = vue.fiche.talents.find((x) => x.cle === choisi)?.bonus;
  return {
    aide: t.choisi ? undefined : `niveau ${vue.fiche.niveau} : un talent à prendre`,
    // A new choice, or a new bonus skill for the same talent, closes « Choisir un autre talent ».
    contenu: <Cartes key={JSON.stringify([choisi, bonus])} vue={vue} n={n} />,
  };
}

function Cartes({ vue, n }: { vue: VuePersonnage; n: Niveau }) {
  const o = vue.options!;
  const t = o.talents!;
  const [filtre, setFiltre] = useState<Filtre>('tous');
  const [change, setChange] = useState(false);
  const choisi = t.choisi ? cleDe(t.choisi.id, t.choisi.competence) : null;
  const offres = choisi === null || change;
  const nomDe = (cle: string) =>
    [...vue.fiche.competences, ...vue.non_apprises].find((c) => c.cle === cle)?.nom ?? o.competences.find((c) => c.id === cle)?.nom ?? cle;
  const garde = (type: string | null | undefined, monte: boolean) => !offres || filtre === 'tous' || (filtre === 'monter' ? monte : type === filtre);

  const prendre = (offre: OptionTalent, competence?: string) => {
    const action: ActionNiveau = offre.competence
      ? { geste: 'choisir_talent', id: offre.id, niveau: offre.niveau, competence, competence_bonus: competence }
      : { geste: 'choisir_talent', id: offre.id, niveau: offre.niveau, ...(competence ? { competence_bonus: competence } : {}) };
    // The same choice again writes nothing: the cards only come back to the talent taken.
    const memeBonus = !(offre.bonus.length > 1) || vue.fiche.talents.some((x) => x.cle === choisi && x.bonus === competence);
    if (change && cleDe(offre.id, offre.competence ? competence : null) === choisi && memeBonus) return setChange(false);
    void n.agir(action);
  };
  const geste = (offre: OptionTalent) => ({ enCours: n.enCours === cleAction({ geste: 'choisir_talent', id: offre.id, niveau: offre.niveau }), attente: n.inerte });
  const aideDe = (x: { description: string | null }, texte: string | null | undefined) => x.description ?? texte ?? null;

  // While choosing again, the level's talent is one offer among the others.
  const tenus = vue.fiche.talents.filter((x) => !(change && x.cle === choisi));
  const montees = offres ? t.permis.filter((p) => !p.nouveau && tenus.some((x) => x.cle === cleDe(p.id, p.competence))) : [];

  const carteTenue = (x: Talent) => {
    const montee = montees.find((p) => cleDe(p.id, p.competence) === x.cle);
    const prise = x.cle === choisi;
    if (!garde(x.type, Boolean(montee))) return null;
    const bonus = prise && x.niveau === 1 ? x.bonus : null;
    return (
      <CarteTalent
        key={x.cle}
        nom={x.nom}
        resume={montee ? `Niveau ${montee.niveau} : ${montee.texte ?? montee.resume ?? ''}` : x.resume ?? x.texte[0]}
        aide={aideDe(x, x.texte.join('\n\n') || montee?.texte)}
        {...(montee
          ? {
              tenu: prisAu(x.pris_au),
              prendre: { ...geste(montee), onPrendre: () => prendre(montee, montee.competence ?? undefined) },
            }
          : { marque: prisAu(x.pris_au) })}
      >
        {bonus && <p className="pj-talent-bonus">{`+3 points vers ${nomDe(bonus)}`}</p>}
        {prise && !change && (
          <Bouton variante="fantome" petit className="pj-lien" onClick={() => setChange(true)}>Choisir un autre talent</Bouton>
        )}
      </CarteTalent>
    );
  };

  // One card per talent: a repeatable one, or one with several bonus skills, asks the skill on it.
  const cartes = new Map<string, { offre: OptionTalent; prenables: OptionTalent[] }>();
  if (offres) {
    for (const p of t.permis) {
      if (montees.includes(p)) continue;
      const c = cartes.get(p.id);
      if (c) c.prenables.push(p);
      else cartes.set(p.id, { offre: p, prenables: [p] });
    }
    for (const x of t.exclus) {
      if (!cartes.has(x.id) && !montees.some((p) => p.id === x.id)) cartes.set(x.id, { offre: x, prenables: [] });
    }
  }
  const carteOfferte = ({ offre, prenables }: { offre: OptionTalent; prenables: OptionTalent[] }) => {
    if (!garde(offre.type, !offre.nouveau)) return null;
    const competences = offre.competence
      ? prenables.map((p) => p.competence!)
      : offre.bonus && offre.bonus.length > 1 ? offre.bonus : null;
    const seule = !offre.competence && offre.bonus?.length === 1 ? offre.bonus[0] : undefined;
    return (
      <CarteTalent
        key={`offre-${offre.id}`}
        nom={offre.nom}
        resume={offre.resume ?? offre.texte}
        aide={aideDe(offre, offre.texte)}
        {...(prenables.length === 0
          ? { raison: offre.raison }
          : {
              prendre: {
                ...geste(offre),
                competences: competences?.map((id) => ({ id, nom: nomDe(id) })),
                onPrendre: (c?: string) => prendre(prenables.find((p) => p.competence && p.competence === c) ?? offre, c ?? seule),
              },
            })}
      />
    );
  };

  // The level's talent comes first.
  const tenues = [...tenus].sort((a, b) => Number(b.cle === choisi) - Number(a.cle === choisi)).map(carteTenue).filter(Boolean);
  const offertes = [...cartes.values()].map(carteOfferte).filter(Boolean);
  return (
    <>
      {offres && (
        <div className="pj-filtres">
          <Segments legende="Talents à montrer" options={FILTRES} valeur={filtre} onChange={setFiltre} />
        </div>
      )}
      {tenues.length + offertes.length === 0 ? (
        <p className="pj-raison">Aucun talent de ce genre à prendre.</p>
      ) : (
        <GrilleChoix>
          {tenues}
          {offertes}
        </GrilleChoix>
      )}
    </>
  );
}

/** « Technique gratuite — une à prendre en … », or the wild psychic's power: nothing when none is due. */
export function TechniquesDues({ vue, n }: { vue: VuePersonnage; n: Niveau }) {
  const g = vue.options?.gratuites;
  if (!g) return null;
  const sauvage = g.par_discipline['*'] !== undefined;
  const complet = g.choisies.length >= g.dues;
  const disciplines = Object.keys(g.par_discipline).map(
    (cle) => vue.fiche.disciplines.find((d) => d.cle === cle)?.nom ?? g.choix.find((c) => c.id_discipline === cle)?.discipline ?? cle,
  );
  const combien = g.dues === 1 ? 'une' : String(g.dues);
  const titre = sauvage ? 'Pouvoir du Psychique sauvage' : g.dues > 1 ? 'Techniques gratuites' : 'Technique gratuite';
  const liste = g.choix.filter((c) => c.choisie || !complet);
  const action = (c: OptionGratuite) => {
    const retrait = g.retraits.find((r) => r.id === c.id);
    const retirer: ActionNiveau = { geste: 'retirer_technique_gratuite', id: c.id };
    return (
      <>
        {c.choisie && (
          <>
            {retrait && !retrait.ok && <span className="pj-raison">{retrait.raison}</span>}
            <Bouton
              variante="fantome" petit ecrit className="pj-annuler" aria-label={`Retirer, ${c.nom}`} enCours={n.enCours === cleAction(retirer)}
              disabled={!retrait?.ok || n.inerte} onClick={() => void n.agir(retirer)}
            >
              Retirer
            </Bouton>
          </>
        )}
        {!complet && c.ok && <Achat n={n} action={{ geste: 'prendre_technique_gratuite', id: c.id }} libelle="Prendre gratuitement" objet={c.nom} />}
        {!complet && !c.ok && !c.choisie && <span className="pj-raison">{c.raison}</span>}
      </>
    );
  };
  return (
    <div className="pj-gratuites">
      <h3>
        {titre} <small>{`— ${combien} à prendre${sauvage ? '' : ` en ${disciplines.join(', ')}`}`}</small>
      </h3>
      <ListeValeurs etiquette={titre}>
        {liste.map((c) => (
          <LigneValeur
            key={c.id}
            nom={c.nom}
            pourquoi={[sauvage || disciplines.length > 1 ? c.discipline : null, c.resume].filter(Boolean).join(' · ')}
            nouveau={c.choisie}
            action={action(c)}
            aide={{ nom: c.nom, texte: c.description ?? c.resume }}
          />
        ))}
      </ListeValeurs>
    </div>
  );
}
