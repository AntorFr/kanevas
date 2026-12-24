import { GalleryHorizontal, Paperclip } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { ErreurApi, envoyerFichier, lire, useConnexionPerdue } from '../../api';
import { referenceFichier, useToasts, type ApiEditeurFichier } from '../../ui';
import type { Detail, Fichier } from '../mediatheque/commun';
import { SelecteurFichier, useAjoutFichier, type ResultatPellicule } from './fichiers';

interface Props {
  api: ApiEditeurFichier;
  universId: string;
  sectionId: number;
  /** `?mode=joueur` or ''. */
  suffixeMode: string;
  /** The effective role is GM: a file may be added inside a GM block. */
  mj: boolean;
  /** A file entered the text: the screen keeps what it knows of its visibility (B-55). */
  surFichier: (fichier: Fichier) => void;
}

/**
 * « Fichier » (`paperclip`) of the editor's toolbar (B-44, B-55): from the device the file enters the library
 * (its visibility follows the place of the caret) and an image or a link is put in the text; from the library
 * the same reference is put, the file untouched.
 */
export function OutilFichier({ api, universId, sectionId, suffixeMode, mj, surFichier }: Props) {
  const { toast } = useToasts();
  const poser = (f: Fichier) => {
    surFichier(f);
    api.inserer(referenceFichier(f.nom, f.id, f.image));
  };
  const ajout = useAjoutFichier<Fichier>({
    universId,
    suffixeMode,
    peutAjouter: true,
    mj,
    etiquette: 'Fichier',
    icone: Paperclip,
    envoyer: (fichier, progres) =>
      envoyerFichier<Fichier>(`/api/univers/${universId}/fichiers`, fichier, progres, 'POST', {
        section: String(sectionId),
        maniere: 'texte',
        blocMj: mj && api.dansBlocMJ() ? 'true' : 'false',
      }),
    apres: async (f) => {
      poser(f);
      toast(`« ${f.nom} » ajouté`);
    },
    choisir: async (f) => {
      // The grid is a snapshot: a file may have been deleted or become unreadable since it opened.
      const detail = await lire<Detail>(`/api/univers/${universId}/fichiers/${f.id}/detail${suffixeMode}`);
      poser(detail.fichier);
    },
  });
  const perdue = useConnexionPerdue();
  // The film strip picker; `dansPellicule` is frozen when it opens (the box takes the focus, the caret stays).
  const [pellicule, setPellicule] = useState<{ dansPellicule: boolean }>();
  async function inserer(choisis: Fichier[]): Promise<ResultatPellicule> {
    // Each id is read again: the grid is a snapshot, a file may be gone or unreadable since.
    const lus: Array<Fichier | null> = await Promise.all(
      choisis.map(async (f) => {
        try {
          return (await lire<Detail>(`/api/univers/${universId}/fichiers/${f.id}/detail${suffixeMode}`)).fichier;
        } catch (e) {
          if (e instanceof ErreurApi && e.statut === 404) return null;
          throw e;
        }
      }),
    );
    const gardes = lus.filter((f): f is Fichier => f !== null);
    const disparues = choisis.length - gardes.length;
    const minimum = pellicule?.dansPellicule ? 1 : 2;
    const texte = disparues === 0 ? undefined : disparues === 1 ? "1 image n'existe plus : elle n'a pas été insérée." : `${disparues} images n'existent plus : elles n'ont pas été insérées.`;
    if (gardes.length < minimum) return { message: texte, insere: false };
    gardes.forEach(surFichier);
    api.insererPellicule(gardes);
    return { message: texte, insere: true };
  }
  useEffect(() => {
    api.depot.current = ajout.deposer;
    return () => {
      api.depot.current = null;
    };
  });
  return (
    <>
      {ajout.menu}
      <button
        type="button"
        className="outil-md"
        aria-label="Pellicule"
        title="Pellicule · plusieurs images"
        disabled={!api.ecriture || perdue}
        onClick={() => setPellicule({ dansPellicule: api.dansPellicule() })}
      >
        <GalleryHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {api.sous && createPortal(ajout.etat, api.sous)}
      {api.sous && pellicule && createPortal(
        <SelecteurFichier
          universId={universId}
          suffixeMode={suffixeMode}
          images
          peutAjouter={false}
          mj={mj}
          onFermer={() => setPellicule(undefined)}
          onChoisir={async () => undefined}
          onEnvoyer={async () => ({ ok: false })}
          multiple={{ dansPellicule: pellicule.dansPellicule, onChoisirPlusieurs: inserer }}
        />,
        api.sous,
      )}
    </>
  );
}
