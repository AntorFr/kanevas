import { useEffect, useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';

import { ErreurApi, lire, useConnexionPerdue } from '../../../api';
import { useTitreAriane } from '../../../cadre-contexte';
import { Alerte, Avatar, Bouton, Chargement, ErreurChargement, Onglets, PageIntrouvable, ValeurSaisie, idPanneau } from '../../../ui';
import { SANS_PROGRESSION } from '../../../../../src/outils/swn/personnages/indexation';
import { MAX_CREDITS } from '../../../../../src/outils/swn/personnages/inventaire';
import { BlocFamille } from './bloc-famille';
import { adresseFiche } from '../galaxie/Liens';
import { Gestes } from './Gestes';
import { FournisseurJeu, useGestes } from './jeu';
import { FournisseurJets } from './jets';
import { FournisseurEnJeu } from './FournisseurEnJeu';
import { useNiveau } from './action-niveau';
import { FournisseurEnNiveau } from './FournisseurEnNiveau';
import { AlertesNiveau, BandeauNiveau, BoutonsNiveau, Experience, PastilleLibre, resteAuxTalents } from './montee';
import { cartesDuNiveau, TechniquesDues } from './talents-niveau';
import { Journal } from './Journal';
import { MarqueRegles } from './marque-regles';
import { FournisseurEquipement } from './FournisseurEquipement';
import { OngletCreation, OngletEquipement, OngletFiche, OngletPsy, OngletTalents } from './Contenus';
import { ONGLETS, ongletDe, texteErreur } from './format';
import type { VuePersonnage } from './types';

type Etat = { k: 'chargement' } | { k: 'introuvable' } | { k: 'erreur'; texte: string } | { k: 'ok'; vue: VuePersonnage };

/** E-45's page in reading: header, then the tabs. A character the caller cannot read is « Page introuvable. », like an unknown id. */
export function Page({ universId, id, suffixe, mj }: { universId: number; id: string; suffixe: string; /** A GM outside Player mode. */ mj: boolean }) {
  const [etat, setEtat] = useState<Etat>({ k: 'chargement' });
  const [essai, setEssai] = useState(0);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    if (!/^\d{1,15}$/.test(id)) return setEtat({ k: 'introuvable' });
    let actif = true;
    setEtat({ k: 'chargement' });
    lire<VuePersonnage>(`/api/univers/${universId}/outils/swn/personnages/${id}${suffixe}`).then(
      (vue) => actif && setEtat({ k: 'ok', vue }),
      (e: unknown) => {
        if (!actif) return;
        if (e instanceof ErreurApi && e.statut === 404) return setEtat({ k: 'introuvable' });
        setEtat({ k: 'erreur', texte: texteErreur(e, 'Impossible de calculer ce personnage.') });
      },
    );
    return () => {
      actif = false;
    };
  }, [universId, id, suffixe, essai]);

  // Without a sheet there is no `PageLue` to name the breadcrumb; the view still carries the character's name.
  useTitreAriane(etat.k === 'ok' && etat.vue.manque ? etat.vue.nom : undefined);

  if (etat.k === 'introuvable')
    return (
      <div className="personnage-page">
        <div className="pj-carte"><PageIntrouvable /></div>
      </div>
    );
  if (etat.k === 'erreur')
    return (
      <div className="personnage-page">
        <div className="pj-carte"><ErreurChargement page texte={etat.texte} onReessayer={() => setEssai((n) => n + 1)} /></div>
      </div>
    );
  if (etat.k === 'chargement')
    return (
      <div className="personnage-page">
        <div className="pj-carte"><Chargement texte="Chargement du personnage…" /></div>
      </div>
    );

  // No sheet at all, never a partial one: the cause, and for the GM the way out (docs/systemes/outils/personnages-progression.md).
  if (etat.vue.manque)
    return (
      <div className="personnage-page">
        <div className="pj-carte">
          <ErreurChargement
            page
            texte="Impossible de calculer ce personnage."
            detail={<>{SANS_PROGRESSION}{mj && <> Importez-la (<Link to={`/univers/${universId}/parametres?onglet=outils`}>Outils</Link>).</>}</>}
            onReessayer={() => setEssai((n) => n + 1)}
          />
        </div>
      </div>
    );

  return <PageLue universId={universId} initiale={etat.vue} suffixe={suffixe} onManque={(vue) => setEtat({ k: 'ok', vue })} onRelire={() => setEssai((n) => n + 1)} onIntrouvable={() => setEtat({ k: 'introuvable' })} onglet={params.get('onglet')} changerOnglet={(o) => setParams((p) => { const n = new URLSearchParams(p); n.set('onglet', o); return n; }, { replace: true })} />;
}

/** The page once read: the controls of play, the panel of rolls and the alerts of a failed write live here (AD-personnages-jouer-2, 4). */
function PageLue({ universId, initiale, suffixe, onManque, onRelire, onIntrouvable, onglet: brut, changerOnglet }: { universId: number; initiale: VuePersonnage; suffixe: string; onManque: (v: VuePersonnage) => void; onRelire: () => void; onIntrouvable: () => void; onglet: string | null; changerOnglet: (o: string) => void }) {
  const perdue = useConnexionPerdue();
  const jeu = useGestes(universId, initiale, suffixe, { onManque, onRelire });
  const { vue } = jeu;
  useTitreAriane(vue.nom);
  const niveau = useNiveau(universId, jeu, suffixe, onRelire);
  // A refused write takes the controls of the level away with those of play.
  const monte = jeu.jouable;
  const equipe = monte && vue.droits.equiper;
  // « Compétences » is one list, the skills not learnt included: each can be rolled (B-178).
  const f = useMemo(() => ({ ...vue.fiche, competences: [...vue.fiche.competences, ...vue.non_apprises] }), [vue]);
  const psychique = f.disciplines.length > 0;
  const onglet = ongletDe(brut, psychique);
  const aFaire = monte && vue.droits.monter && resteAuxTalents(vue);
  const onglets = ONGLETS.filter((o) => o.id !== 'psy' || psychique)
    .map((o) => (o.id === 'talents' && aFaire ? { ...o, marque: <span className="pj-a-faire">à faire</span> } : o));
  // The gestures of a level live with the banner.
  const enMontee = monte && vue.droits.monter && niveau.ouvert;
  const classe = [f.classe?.nom, ...f.partielles.map((p) => p.nom)].filter(Boolean).join(' / ');
  const a = jeu.alea;
  return (
    <FournisseurJeu valeur={jeu}>
    <FournisseurJets fiche={f}>
    <FournisseurEnJeu fiche={f}>
    <div className="personnage-page">
      {perdue && !niveau.horsLigne && <Alerte>Connexion perdue.</Alerte>}
      {a?.k === 'conflit' && <Alerte sens="avertissement" action={<Bouton onClick={jeu.recharger}>Recharger</Bouton>}>Cette fiche a changé</Alerte>}
      {a?.k === 'refus' && <Alerte>Vous ne pouvez pas modifier ce personnage.</Alerte>}
      {a?.k === 'hors_ligne' && <Alerte action={<Bouton onClick={jeu.reessayer}>Réessayer</Bouton>}>Connexion perdue — rien n'a été enregistré.</Alerte>}
      {a?.k === 'lecture' && <Alerte action={<Bouton onClick={jeu.recharger}>Réessayer</Bouton>}>{a.texte}</Alerte>}
      <header className="personnage-entete">
        <Avatar nom={vue.nom} taille="grand" image={vue.portrait?.url} />
        <div className="personnage-entete-texte">
          <h1>{vue.nom}</h1>
          {vue.ficheDeLaBase && (
            <p className="personnage-entete-fiche">
              <Link to={adresseFiche(universId, vue.ficheDeLaBase.id)}><FileText size={14} aria-hidden="true" />Fiche : {vue.ficheDeLaBase.titre}</Link>
            </p>
          )}
          <p>{[classe, f.origine?.nom, `niveau ${f.niveau}`].filter(Boolean).join(' · ')}</p>
          <MarqueRegles problemes={vue.problemes} />
        </div>
        <div className="personnage-entete-droite">
          <Experience vue={vue} />
          <PastilleLibre vue={vue} />
          {f.credits !== null && (
            <p className="personnage-entete-sous">
              Crédits{' '}
              <ValeurSaisie
                nom="Crédits" valeur={vue.credits ?? f.credits} minimum={0} maximum={MAX_CREDITS} desactive={niveau.inerte}
                {...(equipe ? { onChange: (credits: number) => void niveau.agir({ geste: 'changer_credits', credits }) } : {})}
              />
            </p>
          )}
          <div className="personnage-entete-actions">
            {monte && <BoutonsNiveau vue={vue} n={niveau} />}
            <Gestes
              universId={universId}
              suffixe={suffixe}
              vue={vue}
              onVue={jeu.adopter}
              onIntrouvable={onIntrouvable}
              onRelire={onRelire}
            />
          </div>
        </div>
      </header>
      {!niveau.ouvert && monte && <AlertesNiveau n={niveau} />}
      {monte && <BandeauNiveau vue={vue} n={niveau} onChoisir={() => changerOnglet('talents')} />}
      {vue.perime && <Alerte sens="avertissement">Le catalogue a changé depuis le dernier enregistrement.</Alerte>}
      <Onglets
        variante="chemise"
        etiquette="Personnage"
        prefixe="perso"
        onglets={onglets}
        actif={onglet}
        onChange={changerOnglet}
      />
      <div role="tabpanel" id={idPanneau('perso', onglet)} aria-labelledby={`perso-onglet-${onglet}`}>
        <FournisseurEnNiveau vue={vue} n={niveau} actif={enMontee}>
          {onglet === 'fiche' && <OngletFiche f={f} psychique={psychique} />}
          {onglet === 'talents' && (
            <OngletTalents
              f={f}
              cartes={enMontee ? cartesDuNiveau(vue, niveau) : null}
              gratuites={enMontee && <TechniquesDues vue={vue} n={niveau} />}
            />
          )}
          {onglet === 'psy' && <OngletPsy f={f} />}
        </FournisseurEnNiveau>
        <FournisseurEquipement universId={universId} suffixe={suffixe} vue={vue} n={niveau} actif={equipe && onglet === 'equipement'}>
          {onglet === 'equipement' && <OngletEquipement f={f} />}
        </FournisseurEquipement>
        {onglet === 'creation' && <OngletCreation f={f} />}
        {onglet === 'journal' && (
          <BlocFamille famille="ident" titre="Journal">
            <Journal key={vue.version} universId={universId} id={vue.id} suffixe={suffixe} fiche={f} jeuActuel={vue.etat_jeu} />
          </BlocFamille>
        )}
      </div>
    </div>
    </FournisseurEnJeu>
    </FournisseurJets>
    </FournisseurJeu>
  );
}
