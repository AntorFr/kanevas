import { AudioLines, ArrowRightLeft, Ellipsis, Undo2, FolderInput, History, Info, ImageOff, ImagePlus, ImageUp, Lock, Tags, Trash2, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { ErreurApi, appeler, envoyerFichier, lire } from '../../api';
import { Alerte, Bouton, BoutonIcone, Menu, useToasts } from '../../ui';
import type { FicheVue } from './types';
import { ChangerType } from './changer-type';
import { BoiteEtiquetage } from './etiquetage';
import { DeplacerSous } from './deplacer';
import { SousTypeBadge } from './sous-type';
import { adresseIllustration, cleImage, coteImage, illustrationImage, useMJSeul } from './vignette';
import { MarqueDisparu, classeDisparu } from './marque';
import type { Detail } from '../mediatheque/commun';
import { MESSAGE_RESERVE, useAjoutFichier } from './fichiers';
import { MESSAGES_PIECES } from './pieces';
import { libelleDuType, iconeDeNom, marqueDe, typeParType, useTypes } from '../../types-contexte';
import { TitreFiche } from './titre';
import { CleFiche } from './cle-fiche';
import { SupprimerFiche } from './supprimer';
import { lignesDuType } from './lignes/registre';
import { MarquePersonnalise } from './marque-personnalise';
import { FenetreRevenir } from './actions-surcharge';

const AIDE = 'Visible de tous ceux qui voient la fiche.';
const ECHEC = 'L’action n’a pas abouti. Réessayez.';
/** « 3 mars 2021 » (the creation date of the sheet; empty if the server gave none). */
function dateLongue(iso?: string): string {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

/** An inline failure under the header (never a toast); `reessayer` adds « Réessayer ». */
export interface MessageIllustration {
  texte: string;
  reessayer?: () => void;
}

interface Props {
  universId: string;
  fiche: FicheVue;
  /** The GM in GM mode: the gestures exist (absent, never greyed, for anyone else). */
  gestion: boolean;
  /** The GM views as a player: the label links keep the mode. */
  modeJoueur?: boolean;
  badge: string;
  Icone: LucideIcon;
  message: MessageIllustration | undefined;
  setMessage: (m: MessageIllustration | undefined) => void;
  /** Silent refetch of the sheet after a write. */
  rafraichir: () => Promise<void>;
  /** The server said 403: the account is no longer GM. */
  onDroitPerdu: () => void;
  onIntrouvable: () => void;
  /** The system of the universe: the target of « Voir l'élément du système » on a customisation. */
  systemeId?: number;
  /** Beside the title's row: « Personnaliser pour cet univers » on an element (E-9). */
  actionsElement?: React.ReactNode;
}

/** E-9 header: type badge and title, with the illustration at the left when there is one (AD-93). */
export function EnteteFiche({ universId, fiche, gestion, modeJoueur, badge, Icone, message, setMessage, rafraichir, onDroitPerdu, onIntrouvable, systemeId, actionsElement }: Props) {
  const { toast } = useToasts();
  const naviguer = useNavigate();
  const [confirmer, setConfirmer] = useState(false);
  const [retraitEnCours, setRetraitEnCours] = useState(false);
  const [ko, setKo] = useState<string>();
  const [changement, setChangement] = useState(false);
  const [visibilite, setVisibilite] = useState<{ id: number; v: 'joueurs' | 'mj' }>();
  const [etiquetage, setEtiquetage] = useState(false);
  const [deplacement, setDeplacement] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const [retour, setRetour] = useState(false);
  const copie = fiche.origine === 'surcharge';
  const mjSeul = useMJSeul(fiche, true);
  const alias = fiche.alias ?? [];
  const etiquettes = fiche.etiquettes ?? [];
  const { types } = useTypes();
  const [marquage, setMarquage] = useState(false);
  const mots = typeParType(types, fiche.type)?.disparu;
  const marque = marqueDe(types, fiche);

  /** « Marquer mort » and its reverse: written whole, no optimistic badge (E-9, the gone mark). */
  async function marquer() {
    if (!mots || marquage) return;
    const vers = fiche.charge.disparu !== true;
    setMarquage(true);
    setMessage(undefined);
    try {
      await appeler('PATCH', `/api/univers/${universId}/fiches/${fiche.id}`, { disparu: vers });
      await rafraichir();
      toast(vers ? `Fiche marquée : ${mots.oui}.` : 'Marque retirée.');
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) {
        setMessage({ texte: 'Fiche introuvable.' });
        onIntrouvable();
      } else {
        if (e instanceof ErreurApi && e.statut === 403) onDroitPerdu();
        setMessage({ texte: 'Impossible de modifier la fiche. Réessayez.' });
      }
    } finally {
      setMarquage(false);
    }
  }

  const ill = illustrationImage(fiche.illustration);
  const vivante = ill !== null && 'vivante' in ill ? ill : null;
  const fichierIll = ill !== null && 'jeton' in ill ? ill : null;
  const orpheline = fiche.illustration && 'orpheline' in fiche.illustration ? fiche.illustration : null;
  const fermee = fiche.illustration && 'fermee' in fiche.illustration ? fiche.illustration : null;
  const enAttente = fiche.illustration && 'attente' in fiche.illustration ? fiche.illustration : null;
  const cleAttente = enAttente ? (enAttente.cle.length > 60 ? `${enAttente.cle.slice(0, 59)}…` : enAttente.cle) : '';
  const jeton = ill ? cleImage(ill) : undefined;
  // Displayed height of the frame: 220 px on a desktop, 120 on a phone (the side asked is twice that).
  const hauteurCadre = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 600px)').matches ? 120 : 220;
  const base = `/api/univers/${universId}/fiches/${fiche.id}/illustration`;
  const indisponible = jeton !== undefined && ko === jeton;

  function droitPerdu() {
    setConfirmer(false);
    setMessage({ texte: 'Vous ne pouvez plus modifier l’illustration de cette fiche.' });
    onDroitPerdu();
  }

  function droitFichePerdu() {
    setMessage({ texte: 'Vous ne pouvez plus modifier cette fiche.' });
    onDroitPerdu();
  }

  // The two ways to set the illustration (B-55): an image from the device, or one picked in the library.
  const remplace = jeton !== undefined || orpheline !== null;
  const ajout = useAjoutFichier<unknown>({
    universId,
    images: true,
    peutAjouter: true,
    mj: true,
    etiquette: remplace ? 'Remplacer l’illustration' : 'Ajouter une illustration',
    icone: remplace ? ImageUp : undefined,
    declencheur: remplace ? undefined : (
      <>
        <ImagePlus size={14} strokeWidth={1.75} aria-hidden="true" />
        Ajouter une illustration
      </>
    ),
    envoyer: (fichier, progres) => envoyerFichier(base, fichier, progres),
    apres: async () => {
      await rafraichir();
      toast(`Illustration de « ${fiche.titre} » ${remplace ? 'remplacée' : 'ajoutée'}`);
    },
    choisir: async (f) => {
      await appeler('PUT', base, { fichierId: f.id });
      setVisibilite({ id: f.id, v: f.visibilite });
      await rafraichir();
      toast(`Illustration de « ${fiche.titre} » ${remplace ? 'remplacée' : 'ajoutée'}`);
    },
    surMessage: (texte, reessayer) => {
      // A 403 already said « Vous ne pouvez plus modifier… » through droitPerdu: keep that one.
      if (texte === MESSAGES_PIECES.droit) return;
      setMessage(undefined);
      setMessage({ texte, reessayer });
    },
    surDroitPerdu: droitPerdu,
  });
  const envoi = ajout.envois[0] ?? null;
  const illustree = jeton !== undefined || envoi !== null || fermee !== null || enAttente !== null || orpheline !== null;

  // B-55: a file reserved to the GM as the illustration of a sheet the players see.
  const idIll = fichierIll?.id;
  useEffect(() => {
    if (!gestion || idIll === undefined) return;
    let actif = true;
    lire<Detail>(`/api/univers/${universId}/fichiers/${idIll}/detail`).then(
      (d) => actif && setVisibilite({ id: idIll, v: d.fichier.visibilite }),
      () => undefined,
    );
    return () => {
      actif = false;
    };
  }, [gestion, universId, idIll, jeton]);
  const reservee = gestion && idIll !== undefined && visibilite?.id === idIll && visibilite.v === 'mj';

  async function retirer() {
    if (retraitEnCours) return;
    setRetraitEnCours(true);
    setMessage(undefined);
    try {
      await appeler('DELETE', base);
      setConfirmer(false);
      await rafraichir();
      toast(`Illustration de « ${fiche.titre} » retirée`);
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 403) droitPerdu();
      else {
        setConfirmer(false);
        setMessage({ texte: ECHEC, reessayer: () => void retirer() });
      }
    } finally {
      setRetraitEnCours(false);
    }
  }

  return (
    <>
      <header className={`entete${illustree ? ' illustree' : ''}`}>
        {illustree && (
          <figure className={`illustration${envoi ? ' en-envoi' : ''}`}>
            <div className="boite-ill">
              {jeton !== undefined && !indisponible ? (
                <a className={`cadre-ill${classeDisparu(marque)}`} href={adresseIllustration(universId, ill!, 2048)} target="_blank" rel="noopener" title="Ouvrir l’image entière">
                  <img
                    src={adresseIllustration(universId, ill!, coteImage(hauteurCadre))}
                    alt={vivante ? `Illustration de « ${fiche.titre} » — ${vivante.nom}, sur la carte spatiale` : `Illustration de « ${fiche.titre} »`}
                    width={600}
                    height={750}
                    decoding="async"
                    onError={() => setKo(jeton)}
                  />
                  {marque && <MarqueDisparu mot={marque.mot} Icone={marque.Icone} />}
                </a>
              ) : (
                <div className="cadre-ill">
                  {fermee && (
                    <span className="ko-ill ill-fermee">
                      <Lock size={22} strokeWidth={1.75} aria-hidden="true" />
                      {fermee.message}
                    </span>
                  )}
                  {enAttente && (
                    <span className="ko-ill ill-attente" title={`Fichier en attente d'import : « ${enAttente.cle} ».`}>
                      <span>Fichier en attente d'import : <span className="fin-cle-attente">« <span className="cle-attente">{cleAttente}</span> ».</span></span>
                    </span>
                  )}
                  {orpheline && (
                    <span className="ko-ill ill-orpheline">
                      <ImageOff size={22} strokeWidth={1.75} aria-hidden="true" />
                      {orpheline.message}
                    </span>
                  )}
                  {indisponible && (
                    <span className="ko-ill">
                      <ImageOff size={22} strokeWidth={1.75} aria-hidden="true" />
                      Image indisponible.
                    </span>
                  )}
                </div>
              )}
              {gestion && !envoi && (jeton !== undefined || orpheline !== null) && (
                <div className="gestes-ill">
                  {ajout.menu}
                  <BoutonIcone etiquette="Retirer l’illustration" infobulle="Retirer" icone={Trash2} danger ecrit onClick={() => setConfirmer(true)} />
                </div>
              )}
              {envoi && (
                <div className="envoi-ill" role="status" style={{ ['--progres' as string]: `${envoi.pct}%` }}>
                  <span>Envoi… {envoi.pct} %</span>
                  <Bouton variante="fantome" petit onClick={() => ajout.annulerEnvoi(envoi.cle)}>
                    Annuler
                  </Bouton>
                </div>
              )}
            </div>
            {envoi && <figcaption className="aide-ill">{AIDE}</figcaption>}
          </figure>
        )}
        <div className="tete-texte">
          {gestion && !illustree && (
            <div className="ajout-ill">
              {ajout.menu}
              <span className="aide">{AIDE}</span>
            </div>
          )}
          <div className="tete-ligne">
            <span className="type">
              <Icone size={14} strokeWidth={1.75} aria-hidden="true" />
              {badge}
            <SousTypeBadge
              universId={universId}
              ficheId={fiche.id}
              type={fiche.type}
              libelleType={libelleDuType(types, fiche.type)}
              sousType={fiche.sousType}
              gestion={gestion}
              rafraichir={rafraichir}
              onDroitPerdu={onDroitPerdu}
            />
            </span>
            {marque && (
              <span className="type marque-badge" title={marque.mot}>
                <marque.Icone size={14} strokeWidth={1.75} aria-hidden="true" />
                {marque.mot}
              </span>
            )}
            {gestion && mjSeul.badge}
            {gestion && (
              <Link className="bouton neutre petit" to={`/univers/${universId}/fiches/${fiche.id}/table`}>
                <AudioLines size={14} strokeWidth={1.75} aria-hidden="true" />
                Table
              </Link>
            )}
            {/* « ⋯ » (E-9): « Changer le type… » (not for a report) and, for an imported sheet, its origin. */}
            {gestion && (

              <Menu
                etiquette={`Autres actions sur « ${fiche.titre} »`}
                icone={Ellipsis}
                aligne="fin"
                entrees={[
                  ...(fiche.type !== 'compte_rendu'
                    ? [{ libelle: 'Changer le type…', icone: ArrowRightLeft, onChoisir: () => setChangement(true) }]
                    : []),
                  ...(mots
                    ? [{
                        libelle: fiche.charge.disparu === true ? mots.menuNon : mots.menuOui,
                        icone: iconeDeNom(mots.icone),
                        impossible: marquage,
                        onChoisir: () => void marquer(),
                      }]
                    : []),
                  { libelle: 'Déplacer sous…', icone: FolderInput, onChoisir: () => setDeplacement(true) },
                  { libelle: 'Alias et étiquettes…', icone: Tags, onChoisir: () => setEtiquetage(true) },
                  { libelle: 'Historique', icone: History, onChoisir: () => naviguer(`/univers/${universId}/historique?fiche=${fiche.id}`) },
                  ...(copie ? [{ libelle: 'Revenir à l’élément du système', icone: Undo2, danger: true, onChoisir: () => setRetour(true) }] : []),
                  ...(fiche.cleOrigine ? [{ separateur: true as const }] : []),
                  ...(fiche.cleOrigine
                    ? [
                        {
                          contenu: (
                            <div className="info-fiche">
                              <Info size={14} strokeWidth={1.75} aria-hidden="true" />
                              <span>
                                Importée · créée le {dateLongue(fiche.creeLe)}
                              </span>
                            </div>
                          ),
                        },
                      ]
                    : []),
                  { separateur: true },
                  { libelle: 'Supprimer la fiche…', icone: Trash2, danger: true, onChoisir: () => setSuppression(true) },
                ]}
              />
            )}
          </div>
          {gestion && mjSeul.aide}
          <div className="ligne-titre">
            <TitreFiche universId={universId} fiche={fiche} gestion={gestion} rafraichir={rafraichir}
              onDroitPerdu={droitFichePerdu} onIntrouvable={onIntrouvable} />
            {copie && <MarquePersonnalise />}
            {copie && fiche.surchargeDe !== undefined && systemeId !== undefined && (
              <Link className="voir-systeme" to={`/systemes/${systemeId}/fiches/${fiche.surchargeDe}`}>Voir l’élément du système</Link>
            )}
            {actionsElement && <span className="ligne-titre-action">{actionsElement}</span>}
          </div>
          <CleFiche universId={universId} fiche={fiche} gestion={gestion} rafraichir={rafraichir} onDroitPerdu={droitFichePerdu} />
          {lignesDuType(fiche.type).map((l, i) => (
            <l.composant key={i} universId={universId} fiche={fiche} gestion={gestion} rafraichir={rafraichir} />
          ))}
          {alias.length > 0 && <p className="alias-fiche">Aussi appelée {alias.join(', ')}</p>}
          {etiquettes.length > 0 && (
            <ul className="etiquettes-fiche" aria-label="Étiquettes">
              {etiquettes.map((nom) => (
                <li key={nom}>
                  <Link
                    className="pastille neutre cliquable"
                    title={nom}
                    to={`/univers/${universId}/recherche?etiquette=${encodeURIComponent(nom)}${modeJoueur ? '&mode=joueur' : ''}`}
                  >
                    {nom}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>
      {gestion && ajout.etat}
      {reservee && (
        <div className="avert-mj" role="status">
          <TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{MESSAGE_RESERVE}</span>
        </div>
      )}
      {gestion && changement && (
        <ChangerType universId={universId} fiche={fiche} onFermer={() => setChangement(false)} rafraichir={rafraichir} onDroitPerdu={droitFichePerdu} />
      )}
      {gestion && suppression && (
        <SupprimerFiche universId={universId} fiche={fiche} onFermer={() => setSuppression(false)}
          onDroitPerdu={droitFichePerdu} onIntrouvable={onIntrouvable} />
      )}
      {gestion && copie && retour && (
        <FenetreRevenir universId={universId} fiche={fiche} onFermer={() => setRetour(false)} onDroitPerdu={droitFichePerdu} />
      )}
      {gestion && deplacement && (
        <DeplacerSous universId={universId} fiche={fiche} onFermer={() => setDeplacement(false)} rafraichir={rafraichir} onDroitPerdu={onDroitPerdu} />
      )}
      {gestion && etiquetage && (
        <BoiteEtiquetage universId={universId} fiche={fiche} onFermer={() => setEtiquetage(false)} rafraichir={rafraichir} onDroitPerdu={onDroitPerdu} />
      )}
      {gestion && confirmer && (
        <div className="confirmation-ill" role="group" aria-label="Retirer l’illustration">
          <span>Retirer l’illustration de « {fiche.titre} » ? {vivante || orpheline ? 'L’astre reste sur la carte.' : 'L’image sera perdue.'}</span>
          <span className="actions-ill">
            <Bouton petit onClick={() => setConfirmer(false)}>
              Annuler
            </Bouton>
            <Bouton petit variante="danger" ecrit icone={Trash2} enCours={retraitEnCours} onClick={() => void retirer()}>
              Retirer l’illustration
            </Bouton>
          </span>
        </div>
      )}
      {message && (
        <div className="message-ill">
          <Alerte
            action={
              <span className="actions-ill">
                {message.reessayer && (
                  <Bouton petit ecrit onClick={message.reessayer}>
                    Réessayer
                  </Bouton>
                )}
                <Bouton petit variante="fantome" onClick={() => setMessage(undefined)}>
                  Ignorer
                </Bouton>
              </span>
            }
          >
            {message.texte}
          </Alerte>
        </div>
      )}
    </>
  );
}
