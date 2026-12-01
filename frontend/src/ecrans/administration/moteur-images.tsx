import { ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { appeler, ErreurApi, lire } from '../../api';
import { Alerte, Bouton, Chargement, ErreurChargement, ValeurCopiable } from '../../ui';

/** State of the engine as the server reads it — the file's date, never the file (AD-codex-3). */
interface EtatMoteur {
  connecte: boolean;
  connecteLe: string | null;
}

interface Connexion {
  connexionId: string;
  adresse: string;
  code: string;
  expireLe: string;
}

type Phase = 'repos' | 'demarrage' | 'attente' | 'confirmation' | 'deconnexion';
type Message = 'echec' | 'expiree' | 'demarrage' | 'deconnexion' | 'suivi';

const BASE = '/api/instance/image/codex';
const SONDAGE_MS = 3000;

const TEXTES: Record<Message, string> = {
  echec: 'La connexion n’a pas abouti. Recommencez.',
  expiree: 'La connexion a expiré. Recommencez.',
  demarrage: 'La connexion n’a pas pu démarrer. Réessayez.',
  deconnexion: 'La déconnexion n’a pas abouti.',
  suivi: 'La connexion n’a pas pu être suivie.',
};

function dateLongue(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function resteTexte(ms: number): string {
  if (ms < 60_000) return 'Reste moins d’une minute.';
  return `Reste ${Math.ceil(ms / 60_000)} min.`;
}

/** The code read letter by letter for a screen reader. */
function epele(code: string): string {
  return [...code].map((c) => (c === '-' ? 'tiret' : c)).join(' ');
}

function useReste(expireLe: string | undefined): number | null {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    if (!expireLe) return;
    setMaintenant(Date.now());
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(t);
  }, [expireLe]);
  return expireLe ? Date.parse(expireLe) - maintenant : null;
}

/** E-5 panel « Moteur d'images » (P-15 bis): connects the image engine; the screen takes no code, it polls. */
export function MoteurImages() {
  const [etat, setEtat] = useState<EtatMoteur | null>(null);
  const [lecture, setLecture] = useState<'chargement' | 'ok' | 'erreur'>('chargement');
  const [phase, setPhase] = useState<Phase>('repos');
  const [connexion, setConnexion] = useState<Connexion | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [vientDeConnecter, setVientDeConnecter] = useState(false);
  const [rendreFocus, setRendreFocus] = useState<'connecter' | 'etat' | null>(null);
  const actions = useRef<HTMLDivElement>(null);
  const ouvrir = useRef<HTMLAnchorElement>(null);
  const ligneEtat = useRef<HTMLParagraphElement>(null);

  const charger = useCallback(() => {
    setLecture('chargement');
    lire<EtatMoteur>(BASE).then(
      (e) => {
        setEtat(e);
        setLecture('ok');
      },
      () => setLecture('erreur'),
    );
  }, []);
  useEffect(charger, [charger]);

  const reste = useReste(connexion?.expireLe);

  const terminer = useCallback((m: Message | null) => {
    setConnexion(null);
    setPhase('repos');
    setMessage(m);
    setRendreFocus('connecter');
  }, []);

  // The deadline passed on this side: the server answers the same at its next poll.
  useEffect(() => {
    if (phase === 'attente' && reste !== null && reste <= 0) terminer('expiree');
  }, [phase, reste, terminer]);

  // Polling every 3 s while the session is open.
  const id = connexion?.connexionId;
  useEffect(() => {
    if (phase !== 'attente' || !id) return;
    let vivant = true;
    const t = setInterval(() => {
      lire<{ etat: 'attente' | 'connectee' | 'echouee' }>(`${BASE}/connexion/${id}`).then(
        (r) => {
          if (!vivant) return;
          if (r.etat === 'connectee') {
            // The state is re-read: the date comes from the file.
            lire<EtatMoteur>(BASE).then(
              (e) => {
                if (!vivant) return;
                setEtat(e);
                setVientDeConnecter(true);
                setConnexion(null);
                setPhase('repos');
                setMessage(null);
                setRendreFocus('etat');
              },
              () => vivant && setMessage('suivi'),
            );
          } else if (r.etat === 'echouee') terminer('echec');
          else setMessage(null);
        },
        (e) => {
          if (!vivant) return;
          const statut = e instanceof ErreurApi ? e.statut : 0;
          if (statut === 410) terminer('expiree');
          else if (statut !== 0) setMessage('suivi');
        },
      );
    }, SONDAGE_MS);
    return () => {
      vivant = false;
      clearInterval(t);
    };
  }, [phase, id, terminer]);

  useEffect(() => {
    if (phase === 'attente') ouvrir.current?.focus();
  }, [phase, id]);
  useEffect(() => {
    if (!rendreFocus || phase !== 'repos') return;
    if (rendreFocus === 'connecter') actions.current?.querySelector('button')?.focus();
    else ligneEtat.current?.focus();
    setRendreFocus(null);
  }, [rendreFocus, phase]);

  const demarrer = async () => {
    setMessage(null);
    setVientDeConnecter(false);
    setPhase('demarrage');
    try {
      setConnexion(await appeler<Connexion>('POST', `${BASE}/connexion`));
      setPhase('attente');
    } catch (e) {
      terminer(e instanceof ErreurApi && e.statut === 0 ? null : 'demarrage');
    }
  };

  const annuler = async () => {
    try {
      await appeler('DELETE', `${BASE}/connexion`);
    } catch {
      /* the server drops it at its own deadline */
    }
    terminer(null);
  };

  const deconnecter = async () => {
    setPhase('deconnexion');
    setMessage(null);
    try {
      setEtat(await appeler<EtatMoteur>('DELETE', BASE));
      setVientDeConnecter(false);
      setPhase('repos');
      setRendreFocus('etat');
    } catch {
      // The state read afterwards is the one displayed.
      setMessage('deconnexion');
      try {
        setEtat(await lire<EtatMoteur>(BASE));
      } catch {
        /* the previous state stays */
      }
      setPhase('repos');
      setRendreFocus('connecter');
    }
  };

  let corps;
  if (lecture === 'chargement' && !etat) {
    corps = <Chargement texte="Chargement de l’état du moteur…" />;
  } else if (lecture === 'erreur' && !etat) {
    corps = <ErreurChargement texte="Impossible de charger l’état du moteur." onReessayer={charger} />;
  } else if (etat) {
    const attente = phase === 'attente' && connexion;
    const ligne = etat.connecte ? `Moteur connecté le ${dateLongue(etat.connecteLe)}.` : 'Moteur non connecté.';
    corps = (
      <>
        {message && message !== 'suivi' && <Alerte>{TEXTES[message]}</Alerte>}
        {!attente && (
          <div aria-live="polite">
            <p ref={ligneEtat} tabIndex={-1} role={vientDeConnecter ? 'status' : undefined}>{ligne}</p>
            {phase === 'deconnexion' && <p aria-busy="true">Déconnexion…</p>}
          </div>
        )}
        {!attente && phase !== 'confirmation' && (
          <p className="note-admin">
            {etat.connecte
              ? 'La génération d’images est disponible : « Génération » de la battle map et l’assistant.'
              : 'Sans moteur, la génération d’images est absente.'}
          </p>
        )}
        {!attente && phase !== 'confirmation' && (
          <div className="jeton-actions" ref={actions}>
            <Bouton
              variante={etat.connecte ? 'neutre' : 'principal'}
              ecrit
              onClick={() => void demarrer()}
              disabled={phase === 'demarrage' || phase === 'deconnexion'}
              aria-busy={phase === 'demarrage' || undefined}
            >
              {etat.connecte ? 'Reconnecter le moteur' : 'Connecter le moteur'}
            </Bouton>
            {etat.connecte && (
              <Bouton
                variante="danger"
                ecrit
                disabled={phase === 'demarrage' || phase === 'deconnexion'}
                onClick={() => setPhase('confirmation')}
              >
                Déconnecter le moteur
              </Bouton>
            )}
            {phase === 'demarrage' && <span role="status">Connexion en cours…</span>}
          </div>
        )}
        {phase === 'confirmation' && (
          <>
            <p>Déconnecter le moteur d’images ? La génération d’images sera indisponible jusqu’à une nouvelle connexion.</p>
            <div className="jeton-actions">
              <Bouton variante="danger" ecrit onClick={() => void deconnecter()}>
                Déconnecter
              </Bouton>
              <Bouton onClick={() => setPhase('repos')}>Annuler</Bouton>
            </div>
          </>
        )}
        {attente && (
          <div className="jeton-connexion">
            <span className="jeton-etiquette">1. Ouvrez cette adresse</span>
            <div className="jeton-ligne moteur-valeur">
              <ValeurCopiable etiquette="Adresse" valeur={connexion.adresse} messageCopie="Adresse copiée." />
              <a ref={ouvrir} className="bouton neutre" href={connexion.adresse} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                Ouvrir
              </a>
            </div>
            <span className="jeton-etiquette">2. Saisissez ce code</span>
            <div className="jeton-ligne moteur-valeur">
              <ValeurCopiable etiquette={`Code : ${epele(connexion.code)}`} valeur={connexion.code} messageCopie="Code copié." />
              <Bouton ecrit onClick={() => void annuler()}>
                Annuler
              </Bouton>
            </div>
            <p role="status">En attente de votre connexion…</p>
            {message === 'suivi' && <p role="alert" className="note-admin">{TEXTES.suivi}</p>}
            <p className="note-admin">
              Cette connexion expire dans 15 minutes. {reste !== null && reste > 0 ? resteTexte(reste) : ''}
            </p>
          </div>
        )}
      </>
    );
  }

  return (
    <section className="panneau jeton-assistant moteur-images" aria-labelledby="moteur-titre" aria-busy={phase === 'demarrage' || undefined}>
      <h2 id="moteur-titre">Moteur d’images</h2>
      {corps}
    </section>
  );
}
