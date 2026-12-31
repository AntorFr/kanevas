import { ArrowLeft, Dices, Ellipsis, Plus } from 'lucide-react';

import { egalites, estPj } from '../../../../../../src/outils/swn/seance/sol';
import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { BlocTable, CaseTable, ChoixVisibilite, ClavierNombre, Coche, OrdreEgalites, Reglage, ToucheTable } from '../../../table/seance/ui';
import { Entete, VisageDe } from './commun';
import { usePanneauSol, type CombatOuvert } from './crochets';
import { combattantDe, nomDeLigne, type Combattant } from './lecture';
import { signe } from '../entites/lecture';
import { useMemoire } from './memoire';

/** One opponent before the start: who, their figures, how many, and what the players will see of them. */
function Groupe({ c, x }: { c: CombatOuvert; x: Combattant }) {
  const panneau = usePanneauSol();
  // A named NPC is one person: it has no headcount.
  const nomme = c.monde.fil.participants[x.cle]?.portee === 'seance';
  const pv = x.membres[0]?.pv ?? 0;
  return (
    <li className="ts-sol-groupe">
      <span className="ts-sol-tete"><VisageDe de={x} /></span>
      <span className="ts-sol-nom"><b>{x.nom}</b><small>{x.camp === 'ennemi' ? (nomme ? 'seul' : x.effectif > 1 ? 'en groupe' : 'seul') : x.camp === 'allie' ? 'allié' : 'neutre'}</small></span>
      <span className="ts-sol-chiffres">CA <b>{x.ca ?? '–'}</b><br />PV <b>{pv}</b>{x.effectif > 1 && ' chacun'}</span>
      {nomme ? <span /> : <Reglage nom={`Nombre : ${x.nom}`} moins={`Un de moins : ${x.nom}`} plus={`Un de plus : ${x.nom}`} valeur={x.effectif} minimum={1} maximum={30} desactive={!c.ouvert} onChange={(n) => void c.pas(c.sur('effectif', { ligne: x.cle, delta: n - x.effectif }))} />}
      <ChoixVisibilite de={x.nom} vue={x.vue} disabled={!c.ouvert} onChange={(vue) => void c.faire(c.sur('vue', { qui: x.cle, vue }))} />
      <ToucheTable forme="icone" variante="fantome" icone={Ellipsis} nom={`Réglages : ${x.nom}`} onClick={() => panneau({ genre: 'reglages', episode: c.episode, qui: x.cle })} />
    </li>
  );
}

/** The fight before its first round: who is in front, who of the players takes part, and the initiatives of the players. */
export function Preparation({ c, onListe }: { c: CombatOuvert; onListe: () => void }) {
  const { saisie, tenue } = useMemoire();
  const panneau = usePanneauSol();
  const { monde, l, etat, tous } = c;
  const adversaires = tous.filter((x) => !x.pj);
  const joueurs = Object.entries(monde.fil.participants).filter(([cle, p]) => estPj(l, cle) && !p.retire && (p.sorti === null || etat.lignes[cle]?.present)).map(([cle]) => ({ x: combattantDe(monde, l, etat, cle), la: etat.lignes[cle]?.present ?? false }));
  const presents = joueurs.filter((j) => j.la).map((j) => j.x);
  const manquent = presents.filter((x) => x.init === null);
  const entre = presents.find((x) => x.cle === saisie) ?? manquent[0] ?? null;
  const total = adversaires.reduce((n, x) => n + x.effectif, 0);
  const plus = entre === null || entre.initBonus === 0 ? '' : ` ${signe(entre.initBonus)}`;
  const raison = presents.length === 0 ? 'Aucun personnage dans ce combat' : adversaires.every((x) => x.hors) ? 'Personne en face' : undefined;
  const nom = (cle: string) => tous.find((x) => x.cle === cle)!;
  const poser = (donnees: Record<string, unknown>) => { if (entre) void c.faire(c.sur('initiative', { qui: entre.cle, ...donnees })).then((ok) => { if (ok) tenue.changer({ saisie: null }); }); };
  return (
    <div className="ts-sol-defile ts-sol-prepa">
      <Entete dessus="Préparer le combat" titre={c.titre}><ToucheTable icone={ArrowLeft} onClick={onListe}>Tous les combats</ToucheTable></Entete>
      <div className="ts-sol-deux">
        <div>
          <BlocTable famille="combat" titre="En face" nu aide={adversaires.length === 0 ? undefined : `${adversaires.length} groupe${adversaires.length > 1 ? 's' : ''}, ${total} combattant${total > 1 ? 's' : ''}`}>
            {adversaires.length === 0 ? <p className="ts-vide">Personne pour l’instant : ajoute un adversaire.</p> : <ul className="ts-sol-groupes">{adversaires.map((x) => <Groupe key={x.cle} c={c} x={x} />)}</ul>}
          </BlocTable>
          {Object.values(etat.renforts).length > 0 && <p className="ts-petit ts-sol-renforts">{Object.values(etat.renforts).map((r) => `${nomDeLigne(r, c.profils)} : au round ${r.entre_au_round}`).join(' · ')}</p>}
          <ToucheTable large icone={Plus} disabled={!c.ouvert} onClick={() => panneau({ genre: 'ajouter', episode: c.episode })}>Ajouter un adversaire</ToucheTable>
        </div>
        <div>
          <BlocTable famille="ident" titre="Les joueurs" aide="initiative" nu>
            <ul className="ts-sol-joueurs">
              {joueurs.map(({ x, la }) => (
                <li key={x.cle} className={entre?.cle === x.cle ? 'ts-sol-saisi' : undefined}>
                  <Coche nom={`${x.nom} participe`} cochee={la} disabled={!c.ouvert} onChange={(present) => void c.faire(c.sur('presence', { qui: x.cle, present }))} />
                  <span className="ts-sol-tete"><VisageDe de={{ ...x, hors: !la || x.hors }} /></span>
                  <span className="ts-sol-nom"><b>{x.nom}</b><small>{la ? x.initDite : 'ne participe pas'}</small></span>
                  <CaseTable seule famille="ident" nom={`Initiative ${deNom(x.nom)}`} valeur={x.init ?? '–'} geste="saisir" disabled={!la || !c.ouvert} onToucher={() => tenue.changer({ saisie: x.cle })} />
                </li>
              ))}
            </ul>
          </BlocTable>
          {entre && (
            <section className="ts-sol-saisie" aria-label={`Initiative ${deNom(entre.nom)}`}>
              <b>Initiative {deNom(entre.nom)}</b>
              <ToucheTable jet="comp" large taille="grande" icone={Dices} disabled={!c.ouvert} onClick={() => poser({ lancer: true })}>Lancer 1d8{plus}</ToucheTable>
              <span className="ts-petit">Ou le dé lancé à la table{plus !== '' && ` (${plus.trim()} s’ajoute tout seul)`} :</span>
              <ClavierNombre nom={`Dé d’initiative ${deNom(entre.nom)}`} a={8} colonnes={4} hauteur={48} disabled={!c.ouvert} onChoisir={(de) => poser({ de })} />
            </section>
          )}
          {egalites(l, etat).map((g) => (
            <OrdreEgalites key={`${g.init} ${g.cles[0]}`} titre={g.tranche ? `Égalité à ${g.init}, départagée` : `Égalité à ${g.init}, à départager`} lignes={g.cles.map((cle) => ({ cle, nom: nom(cle).nom, image: <VisageDe de={nom(cle)} /> }))}
              relance={{ libelle: 'Relancer', onToucher: () => void c.faire(c.sur('departager', { init: g.init, relancer: true })) }} onOrdre={(ordre) => void c.faire(c.sur('departager', { init: g.init, ordre }))} />
          ))}
        </div>
      </div>
      <footer className="ts-sol-depart">
        <p className="ts-petit">{manquent.length > 0 ? `Il manque ${manquent.map((x) => x.nom).join(', ')} : sans initiative, on joue en dernier. ` : ''}Les adversaires tirent la leur au départ : 1d8 par groupe, sans bonus.</p>
        <ToucheTable variante="principal" taille="grande" disabled={!c.ouvert || raison !== undefined} precision={raison} onClick={() => void c.faire(c.sur('debuter'))}>Débuter le combat</ToucheTable>
      </footer>
    </div>
  );
}
