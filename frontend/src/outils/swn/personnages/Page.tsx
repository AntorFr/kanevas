import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';

import { ErreurApi, lire, useConnexionPerdue } from '../../../api';
import { useTitreAriane } from '../../../cadre-contexte';
import { Alerte, Avatar, Chargement, ErreurChargement, Onglets, PageIntrouvable, idPanneau } from '../../../ui';
import { BlocFamille } from './bloc-famille';
import { adresseFiche } from '../galaxie/Liens';
import { Gestes } from './Gestes';
import { Journal } from './Journal';
import { OngletCreation, OngletEquipement, OngletFiche, OngletPsy, OngletTalents } from './Contenus';
import { ONGLETS, ongletDe, texteErreur } from './format';
import type { VuePersonnage } from './types';

type Etat = { k: 'chargement' } | { k: 'introuvable' } | { k: 'erreur'; texte: string } | { k: 'ok'; vue: VuePersonnage };

/** E-45's page in reading: header, then the tabs. A character the caller cannot read is « Page introuvable. », like an unknown id. */
export function Page({ universId, id, suffixe }: { universId: number; id: string; suffixe: string }) {
  const [etat, setEtat] = useState<Etat>({ k: 'chargement' });
  const [essai, setEssai] = useState(0);
  const [params, setParams] = useSearchParams();
  const perdue = useConnexionPerdue();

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

  useTitreAriane(etat.k === 'ok' ? etat.vue.nom : undefined);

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

  const { vue } = etat;
  const f = vue.fiche;
  const psychique = f.disciplines.length > 0;
  const onglet = ongletDe(params.get('onglet'), psychique);
  const onglets = ONGLETS.filter((o) => o.id !== 'psy' || psychique);
  const classe = [f.classe?.nom, ...f.partielles.map((p) => p.nom)].filter(Boolean).join(' / ');
  const xp =
    f.xp === null ? null : f.xp_restants !== null && f.xp_restants > 0 ? `${f.xp} XP, encore ${f.xp_restants} XP pour le niveau ${f.niveau + 1}` : `${f.xp} XP`;

  return (
    <div className="personnage-page">
      {perdue && <Alerte>Connexion perdue.</Alerte>}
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
          <p className="personnage-entete-sous">{[xp, f.credits !== null ? `${f.credits} crédits` : null].filter(Boolean).join(' · ')}</p>
        </div>
        <Gestes
          universId={universId}
          suffixe={suffixe}
          vue={vue}
          onVue={(v) => setEtat({ k: 'ok', vue: v })}
          onIntrouvable={() => setEtat({ k: 'introuvable' })}
        />
      </header>
      {vue.perime && <Alerte sens="avertissement">Le catalogue a changé depuis le dernier enregistrement.</Alerte>}
      <Onglets
        variante="chemise"
        etiquette="Personnage"
        prefixe="perso"
        onglets={onglets}
        actif={onglet}
        onChange={(o) =>
          setParams(
            (p) => {
              const n = new URLSearchParams(p);
              n.set('onglet', o);
              return n;
            },
            { replace: true },
          )
        }
      />
      <div role="tabpanel" id={idPanneau('perso', onglet)} aria-labelledby={`perso-onglet-${onglet}`}>
        {onglet === 'fiche' && <OngletFiche f={f} psychique={psychique} />}
        {onglet === 'talents' && <OngletTalents f={f} />}
        {onglet === 'psy' && <OngletPsy f={f} />}
        {onglet === 'equipement' && <OngletEquipement f={f} />}
        {onglet === 'creation' && <OngletCreation f={f} />}
        {onglet === 'journal' && (
          <BlocFamille famille="ident" titre="Journal">
            <Journal key={vue.version} universId={universId} id={vue.id} suffixe={suffixe} />
          </BlocFamille>
        )}
      </div>
    </div>
  );
}
