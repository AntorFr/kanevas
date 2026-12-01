import { FileQuestion, Lock, Play, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { appeler, ErreurApi, lire } from '../../api';
import { useBasculeMode, useCharge, useTitreAriane } from '../../cadre-contexte';
import { lecteur, useLecteur } from '../../sons/lecteur';
import type { TypeSon } from '../../sons/regles';
import type { UniversListe } from '../../types';
import { Bouton, BoiteDialogue, Champ, ErreurChargement, Interrupteur, Panneau, Pastille, Chargement, useToasts } from '../../ui';
import '../ecrans.css';
import { adresseSons, apiSons, ECHEC_LECTURE, fichierSon, idLecture, LIBELLE_TYPE, suffixeMode, TYPES, type Son } from './commun';

const ECHEC_ENREGISTREMENT = 'Enregistrement impossible';

/** The page of an unknown key, of a removed sound, of a « GM only » sound for a player and of an account with no role: one page. */
function SonIntrouvable({ vers }: { vers: string }) {
  return (
    <div className="page-message" role="alert">
      <div className="ic-message">
        <FileQuestion size={20} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h1>Son introuvable</h1>
      <div className="actions">
        <Link className="bouton neutre" to={vers}>
          Retour aux sons
        </Link>
      </div>
    </div>
  );
}

/** E-32 Sound: the common part and the universe's library part for a GM; read-only text for a player. */
export function FicheSon() {
  const { id = '', cle = '' } = useParams();
  const navigate = useNavigate();
  const { toast } = useToasts();
  const [univers] = useCharge<UniversListe>(`/api/univers/${id}`);
  const role = univers.etat === 'ok' ? univers.valeur.role : undefined;
  const mode = useBasculeMode(role === 'mj');
  const q = suffixeMode(mode === 'joueur');
  const ecrit = role === 'mj' && mode === 'mj';
  const jouant = useLecteur().entrees.some((e) => e.id === idLecture(id, cle));

  const [etat, setEtat] = useState<'chargement' | 'ok' | 'erreur' | 'introuvable'>('chargement');
  const [son, setSon] = useState<Son>();
  const [rev, setRev] = useState(0);
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [erreurNom, setErreurNom] = useState<string>();
  const [boite, setBoite] = useState(false);
  const [retrait, setRetrait] = useState<{ enCours: boolean; echec: boolean }>({ enCours: false, echec: false });

  useTitreAriane(son?.nom, 'Sons');

  useEffect(() => {
    if (univers.etat === 'erreur' && univers.statut === 404) setEtat('introuvable');
    if (univers.etat !== 'ok') return;
    let actif = true;
    setEtat((e) => (e === 'ok' ? e : 'chargement'));
    lire<Son>(`${apiSons(id)}/${encodeURIComponent(cle)}${q}`).then(
      (s) => {
        if (!actif) return;
        setSon(s);
        setNom(s.nom);
        setDescription(s.description);
        setEtat('ok');
      },
      (e: unknown) => actif && setEtat(e instanceof ErreurApi && e.statut === 404 ? 'introuvable' : 'erreur'),
    );
    return () => {
      actif = false;
    };
  }, [id, cle, q, rev, univers.etat]);

  const retour = adresseSons(id, mode === 'joueur');

  /** Saves a patch at once; on a failure the fields go back to the sound's values. */
  async function enregistrer(corps: unknown): Promise<boolean> {
    try {
      const s = await appeler<Son>('PATCH', `${apiSons(id)}/${encodeURIComponent(cle)}`, corps);
      setSon(s);
      setNom(s.nom);
      setDescription(s.description);
      return true;
    } catch {
      if (son) {
        setNom(son.nom);
        setDescription(son.description);
      }
      toast(ECHEC_ENREGISTREMENT);
      return false;
    }
  }

  const commun = (champs: Record<string, unknown>) => enregistrer({ commun: { version: son!.version, ...champs } });

  async function validerNom() {
    if (!son || nom === son.nom) return;
    if (nom.trim() === '') {
      setErreurNom('Le nom est obligatoire.');
      setNom(son.nom);
      return;
    }
    setErreurNom(undefined);
    await commun({ nom: nom.trim() });
  }

  async function basculerLecture() {
    if (!son) return;
    try {
      await lecteur().jouer({ id: idLecture(id, cle), nom: son.nom, type: son.type, url: fichierSon(id, cle, mode === 'joueur') });
    } catch {
      toast(ECHEC_LECTURE);
    }
  }

  async function retirer() {
    setRetrait({ enCours: true, echec: false });
    try {
      await appeler('DELETE', `${apiSons(id)}/${encodeURIComponent(cle)}`);
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) {
        setBoite(false);
        setEtat('introuvable');
        return;
      }
      setRetrait({ enCours: false, echec: true });
      return;
    }
    setBoite(false);
    toast('Son retiré de la bibliothèque');
    navigate(retour);
  }

  if (etat === 'introuvable') return <SonIntrouvable vers={retour} />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce son" onReessayer={() => setRev((n) => n + 1)} />;
  if (etat === 'chargement' || !son) return <Chargement texte="Chargement du son…" />;

  const ecouter = (
    <Bouton icone={jouant ? Square : Play} aria-pressed={jouant} onClick={() => void basculerLecture()}>
      {jouant ? 'Arrêter' : 'Écouter'}
    </Bouton>
  );

  return (
    <div className="son-page">
      <header className="sons-tete">
        <h1 className="tronque" title={son.nom}>{son.nom}</h1>
        <Pastille sens="neutre">{LIBELLE_TYPE[son.type]}</Pastille>
        {ecouter}
      </header>

      <Panneau titre="Le son">
        {ecrit ? (
          <>
            <Champ
              etiquette="Nom"
              value={nom}
              maxLength={200}
              erreur={erreurNom}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNom(e.target.value)}
              onBlur={() => void validerNom()}
            />
            <Champ
              etiquette="Type"
              liste
              value={son.type}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => void commun({ type: e.target.value as TypeSon })}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>{LIBELLE_TYPE[t]}</option>
              ))}
            </Champ>
            <Champ
              etiquette="Description"
              zone
              facultatif
              placeholder="Où et quand l’utiliser"
              value={description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
              onBlur={() => {
                if (description !== son.description) void commun({ description });
              }}
            />
          </>
        ) : (
          <dl className="son-lecture">
            <dt>Nom</dt>
            <dd>{son.nom}</dd>
            <dt>Type</dt>
            <dd>{LIBELLE_TYPE[son.type]}</dd>
            {son.description !== '' && (
              <>
                <dt>Description</dt>
                <dd>{son.description}</dd>
              </>
            )}
          </dl>
        )}
      </Panneau>

      {ecrit && son.propre && (
        <Panneau titre="Dans cette bibliothèque">
          <Interrupteur
            etiquette="Ouvert aux joueurs"
            ecrit
            coche={son.visibilite === 'joueurs'}
            onChange={(v) => {
              const avant = son;
              setSon({ ...avant, visibilite: v ? 'joueurs' : 'mj' });
              void enregistrer({ bibliotheque: { visibilite: v ? 'joueurs' : 'mj' } }).then((ok) => {
                if (!ok) setSon(avant);
              });
            }}
          />
          {son.visibilite === 'mj' && <Pastille sens="mj" icone={Lock}>MJ seul</Pastille>}
          <div className="actions">
            <Bouton
              variante="danger"
              ecrit
              onClick={() => {
                setRetrait({ enCours: false, echec: false });
                setBoite(true);
              }}
            >
              Retirer de la bibliothèque
            </Bouton>
          </div>
        </Panneau>
      )}

      {boite && (
        <BoiteDialogue
          titre={`Retirer ${son.nom} de la bibliothèque de cet univers ?`}
          texte="Le son n’apparaîtra plus dans les sons de cet univers."
          action="Retirer"
          enCours={retrait.enCours}
          onConfirmer={() => void retirer()}
          onFermer={() => setBoite(false)}
        >
          {retrait.echec && <p role="alert" className="echec">L’action n’a pas abouti. Réessayez.</p>}
        </BoiteDialogue>
      )}
    </div>
  );
}
