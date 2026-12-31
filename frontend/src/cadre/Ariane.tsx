import { ChevronRight, Dices, Library } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { adresseUnivers, racineUnivers, refUniversDeLAdresse, universDeRef } from '../adresse-univers';
import { useMoi, useUnivers, useVue } from '../cadre-contexte';
import { GROUPE_ADMIN, LIGNES_UNIVERS, lignesArbre } from '../menu';
import { Sceau } from '../Barre';
import { useSysteme } from '../systeme-contexte';
import { iconeDuType, useTypes } from '../types-contexte';
import { Menu } from '../ui';
import { maillons, pageDeSysteme } from './maillons';
import { useMedia } from './media';
import { retourDeEntree } from './retour';

/** The bar keeps the universe's and the tool's names whole: where it has no room left for them beside the trail, ancestors fold. */
const TROIS_REPLIES = '(min-width: 760px) and (max-width: 1279px), (pointer: coarse) and (min-width: 760px) and (max-width: 1365px)';
/** Touch (B-172): the 44 px crumbs fold two below 1100 px, on the second row of a phone too. */
const DEUX_REPLIES = '(min-width: 760px) and (max-width: 1199px), (pointer: coarse) and (max-width: 1099px), (pointer: coarse) and (min-width: 760px) and (max-width: 1239px)';
/** Where the bar is narrowest, and narrower for a finger, there is no room even for one. */
const UN_REPLIE = '(min-width: 760px) and (max-width: 799px), (pointer: coarse) and (min-width: 760px) and (max-width: 899px)';

/** Phone width (docs/ecrans.md, E-9 header): the trail folds its ancestors into the « … » menu. */
const TELEPHONE_ARIANE = '(max-width: 480px)';

function useTelephoneAriane(): boolean {
  const [oui, setOui] = useState(() => typeof window !== 'undefined' && window.matchMedia(TELEPHONE_ARIANE).matches);
  useEffect(() => {
    const mq = window.matchMedia(TELEPHONE_ARIANE);
    const maj = () => setOui(mq.matches);
    maj();
    mq.addEventListener('change', maj);
    return () => mq.removeEventListener('change', maj);
  }, []);
  return oui;
}

/** The breadcrumb. Inside a universe the universe's crumb is not drawn: the universe is the button of the bar. */
export function Ariane({ outil }: { outil?: string }) {
  const telephone = useTelephoneAriane();
  const { pathname, state } = useLocation();
  // « Retour à … » takes the trail's room: two ancestors or more then fold as they do on a phone.
  const retour = retourDeEntree(state, pathname) !== null;
  const troisReplies = useMedia(TROIS_REPLIES);
  const deuxReplies = useMedia(DEUX_REPLIES);
  const unReplie = useMedia(UN_REPLIE);
  const { univers } = useUnivers();
  const moi = useMoi();
  const { titre, section, ancetres, bascule } = useVue();
  const navigate = useNavigate();
  const ref = refUniversDeLAdresse(pathname);
  const nombre = ancetres?.length ?? 0;
  const replier = ref !== null && ((retour && nombre >= 2) || (troisReplies && nombre >= 3) || (deuxReplies && nombre >= 2) || (unReplie && nombre >= 1));
  const lu = univers.etat === 'ok' ? universDeRef(univers.valeur, ref) : undefined;
  const connu = univers.etat !== 'ok' || lu !== undefined;
  const dedans = ref !== null && connu;
  const id = lu ? adresseUnivers(lu) : ref;
  const nom = lu ? lu.nom : univers.etat === 'chargement' ? '…' : undefined;
  const { types } = useTypes();
  const lore = lignesArbre(types).filter((l) => l.section === 'Lore');
  const { systeme } = useSysteme();
  const pageSysteme = pageDeSysteme(pathname, systeme);
  const complet = maillons(pathname, nom, titre, dedans, section, lore, ancetres, telephone || replier, bascule, id ?? undefined, pageSysteme ? { nom: systeme?.nom, page: pageSysteme } : undefined, moi.etat === 'ok' && moi.valeur.groups.includes(GROUPE_ADMIN));
  // The folding rules were written on the list that opens with the universe: its place is kept in the count.
  const decalage = dedans && complet[0]?.sceau ? 1 : 0;
  const sansUnivers = complet.slice(decalage);
  // A lone crumb that names the tool the bar already shows is not said twice.
  const liste = dedans && outil !== undefined && sansUnivers.length === 1 && sansUnivers[0]!.libelle === outil ? [] : sansUnivers;
  const typeDe = (t: string) => iconeDuType(types, t);
  const icones = dedans ? new Map([...lignesArbre([]), ...LIGNES_UNIVERS, ...lore].map((i) => [i.libelle, i.icone])) : new Map();
  if (liste.length === 0) return null;
  return (
    <nav className="ariane" aria-label="Fil d’Ariane" style={{ '--avant': liste.filter((m, i) => i < liste.length - 1 && !m.sceau && !m.long && !m.autres && !(i + decalage > 0 && m.icone === 'item' && icones.get(m.libelle) !== undefined)).length } as CSSProperties}>
      {liste.map((m, i) => {
        const dernier = i === liste.length - 1;
        const Icone = m.icone === 'bibliotheque' ? Library : m.icone === 'item' ? icones.get(m.libelle) : m.icone === 'systemes' || m.icone === 'systemes-court' ? Dices : undefined;
        const milieu = !dernier && i + decalage > 0 && m.icone === 'item' && Icone !== undefined;
        if (m.autres) {
          return (
            <span key={i} className="maillon plie">
              <ChevronRight className="sep-ariane" size={14} strokeWidth={1.75} aria-hidden="true" />
              <Menu
                etiquette="Autres ancêtres"
                declencheur={<span>…</span>}
                aligne="debut"
                entrees={m.autres.map((a) => ({ libelle: a.titre, icone: typeDe(a.type), onChoisir: () => navigate(racineUnivers(id!) + `/fiche/${a.id}`) }))}
              />
            </span>
          );
        }
        const contenu = (
          <>
            {m.sceau && <Sceau nom={m.libelle} petit />}
            {Icone && !m.sceau && <Icone className={m.icone === 'item' || m.icone === 'systemes-court' ? 'court' : 'toujours'} size={14} strokeWidth={1.75} aria-hidden="true" />}
            <span className={`${milieu ? 'lib-ariane ' : ''}tronque`}>{m.libelle}</span>
          </>
        );
        return (
          <span key={i} className={`maillon${dernier ? ' dernier' : ''}${(m.sceau || m.long) && !dernier ? ' long' : ''}${milieu ? ' milieu' : ''}`}>
            {i > 0 && <ChevronRight className={`sep-ariane${i === 1 && (liste[0]!.sceau || liste[0]!.long) ? ' long' : ''}`} size={14} strokeWidth={1.75} aria-hidden="true" />}
            {m.vers ? (
              <Link to={m.vers} title={m.libelle}>
                {contenu}
              </Link>
            ) : (
              <span className="courant" aria-current={dernier ? 'page' : undefined} title={m.libelle}>
                {contenu}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
