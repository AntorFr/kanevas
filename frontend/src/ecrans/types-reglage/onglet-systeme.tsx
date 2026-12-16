import { useState } from 'react';

import { ErreurApi, appeler } from '../../api';
import { Interrupteur, useToasts } from '../../ui';
import { iconeDeNom } from '../../types-contexte';
import './types-reglage.css';

const ECHEC = 'L’action n’a pas abouti. Réessayez.';
const PLUS_DROIT = 'Vous ne pouvez plus modifier ce système.';

export interface BasculeType {
  systemeId: string;
  type: string;
  active: boolean;
  onChange: (type: string, active: boolean) => void;
  /** The success toast: called once the server accepted, before `onEnregistre`. */
  onAccepte: () => void;
  onEnregistre?: () => void;
  onDroitPerdu: () => void;
  /** The PUT call; `appeler` by default (injected by the tests). */
  appel?: (methode: string, chemin: string, corps: unknown) => Promise<unknown>;
}

/** The switch of one type, without React: returns the failure message, or nothing when the server accepted. */
export async function basculerType(p: BasculeType): Promise<string | undefined> {
  p.onChange(p.type, p.active);
  try {
    await (p.appel ?? appeler)('PUT', `/api/systemes/${p.systemeId}/types/${p.type}`, { active: p.active });
    p.onAccepte();
    p.onEnregistre?.();
    return undefined;
  } catch (e) {
    p.onChange(p.type, !p.active);
    if (e instanceof ErreurApi && (e.statut === 403 || e.statut === 404)) {
      p.onDroitPerdu();
      return PLUS_DROIT;
    }
    return ECHEC;
  }
}

/**
 * E-15, tab « Types de fiche »: one switch per settable type. The server owns the list and its words (AD-120):
 * they come with the system's read (`GET /api/systemes/:sid`), so a GM with no universe sees them too.
 */
export function OngletTypesSysteme({
  systemeId,
  systemeNom,
  actifs,
  nbUnivers,
  peutEcrire,
  onChange,
  onEnregistre,
  onDroitPerdu,
}: {
  systemeId: string;
  systemeNom: string;
  actifs: { type: string; active: boolean; singulier: string; icone: string }[];
  nbUnivers: number;
  peutEcrire: boolean;
  onChange: (type: string, active: boolean) => void;
  /** Called once a switch is saved, so the shared system is read again and the bar follows. */
  onEnregistre?: () => void;
  onDroitPerdu: () => void;
}) {
  const { toast } = useToasts();
  const [attente, setAttente] = useState<string>();
  const [echec, setEchec] = useState<string>();

  async function basculer(t: { type: string; singulier: string }, active: boolean) {
    if (attente) return;
    setEchec(undefined);
    setAttente(t.type);
    try {
      setEchec(
        await basculerType({
          systemeId,
          type: t.type,
          active,
          onChange,
          onAccepte: () => toast(`${t.singulier} ${active ? 'activé' : 'désactivé'} pour ${systemeNom}.`),
          onEnregistre,
          onDroitPerdu,
        }),
      );
    } finally {
      setAttente(undefined);
    }
  }
  
  return (
    <>
      {echec && (
        <div className="echec" role="alert">
          {echec}
        </div>
      )}
      <div className="tete-col" aria-hidden="true">
        <span>Type</span>
        <span>Activé</span>
      </div>
      <ul className="types-sys">
        {actifs.map((t) => (
          <li key={t.type}>
            <Interrupteur
              etiquette={t.singulier}
              icone={iconeDeNom(t.icone)}
              coche={t.active}
              disabled={!peutEcrire || Boolean(attente)}
              ecrit
              onChange={(v) => void basculer(t, v)}
            />
          </li>
        ))}
      </ul>
      <p className="note-sys">
        Utilisé par {nbUnivers} univers. Un univers peut forcer un type à activé ou désactivé dans ses
        paramètres.
      </p>
    </>
  );
}
