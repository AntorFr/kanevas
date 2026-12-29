import { ArrowLeft, Dices, Plus, Settings2, X } from 'lucide-react';
import { useState } from 'react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { bonusInitiative } from '../../../../../../src/outils/swn/seance/espace-regles';
import { espace } from '../../../../../../src/outils/swn/seance/espace';
import { POSTES, equipageEnJeu, titulaire } from '../../../../../../src/outils/swn/seance/vaisseau';
import { BlocTable, ChoixVisibilite, ClavierNombre, OrdreEgalites, Reglage, ToucheTable } from '../../../table/seance/ui';
import { NOMS_POSTES, PJ, portraitDe, signe } from '../entites/lecture';
import { PortraitDe } from '../entites/commun';
import { useMonde } from '../entites/monde';
import { PostesInconnus } from '../entites/postes-inconnus';
import { Image, propositionsDe, type Scene } from './combat';
import { nommer, surCombat, surNavire, useGestesCombat } from './gestes';
import { campDe, chiffresCombat, egalites, estInstallation, nomDe, ordre, type Combat } from './lecture';
import { PanneauxCombat, ditNavire, type Panneau } from './panneaux';

const MANQUES = { combat_introuvable: 'sa fiche de combat est introuvable', coque_illisible: 'sa coque ne se lit pas', participant_absent: 'il n’est pas dans la séance', deja_engage: 'il est déjà dans ce combat' } as const;

/** Who holds which post, on the players' ship: a grid, one touch seats someone, another frees the post. */
function Equipage({ s, v }: { s: Scene; v: string }) {
  const monde = useMonde();
  const { fil } = monde;
  const n = s.c.navire(v)!;
  const abord = equipageEnJeu(n).map((x) => x.participant);
  const gens = [...new Set([...abord, ...Object.entries(fil.participants).filter(([, p]) => p.genre === PJ && !p.retire).map(([cle]) => cle)])];
  const nom = (cle: string): string => fil.participants[cle]?.nom ?? cle;
  return (
    <div className="ts-esp-postes" role="group" aria-label={`Postes ${deNom(nomDe(s.c, v))}`}>
      {gens.flatMap((cle) => [
        <span key={cle}><PortraitDe personne={{ nom: nom(cle), portrait: portraitDe(monde, cle) }} taille="s" />{nom(cle)}</span>,
        ...POSTES.map((p) => {
          const tenu = titulaire(n, p) === cle;
          return <ToucheTable key={`${cle}.${p}`} forme="libre" className="ts-esp-poste" choisie={tenu} disabled={!s.gestes.ouvert} nom={`${nom(cle)}, ${NOMS_POSTES[p]}`} onClick={() => void s.gestes.jouer(tenu ? surNavire(v, 'poste_liberer', { poste: p }) : surNavire(v, 'equipage', { membre: cle, poste: p }))}>{NOMS_POSTES[p]}</ToucheTable>;
        }),
      ])}
    </div>
  );
}

function Initiative({ s, v }: { s: Scene; v: string }) {
  const { c, episode, gestes } = s;
  const { init } = c.e.vx[v]!;
  const nom = nomDe(c, v);
  return (
    <span className="ts-esp-initiative">
      <ToucheTable jet="combat" icone={Dices} marge="etroite" disabled={!gestes.ouvert} nom={`Lancer l’initiative ${deNom(nom)}`} onClick={() => void gestes.jouer(surCombat(episode, 'initiative', nommer(v, estInstallation(c, v))))}>1d8 {signe(bonusInitiative(c, v))}</ToucheTable>
      {init === null ? <small>Pas encore d’initiative</small> : <Reglage famille="combat" saisie nom={`Initiative ${deNom(nom)}`} valeur={init} maximum={99} desactive={!gestes.ouvert} onChange={(valeur) => void gestes.jouer(surCombat(episode, 'regler_tour', { ...nommer(v, estInstallation(c, v)), champ: 'initiative', valeur }))} />}
    </span>
  );
}

/** The fight before it begins: who is there, who flies what, the initiatives, the ties. Nothing starts by itself. */
export function PreparerCombat({ episode, c, onListe }: { episode: string; c: Combat; onListe: () => void }) {
  const monde = useMonde();
  const gestes = useGestesCombat();
  const [panneau, ouvrir] = useState<Panneau | null>(null);
  const s: Scene = { episode, c, gestes, ouvrir };
  const tous = ordre(c);
  const nous = tous.filter((v) => campDe(c, v) === 'joueurs' && !estInstallation(c, v));
  const autres = tous.filter((v) => !nous.includes(v));
  const oter = (v: string): void => void gestes.jouer(surCombat(episode, 'composer', estInstallation(c, v) ? { retirer_installation: v } : { retirer: v }));
  const liens = egalites(c);
  const demander = nous.filter((v) => c.e.vx[v]!.init === null).map((v) => nomDe(c, v));
  return (
    <div className="ts-esp-preparer">
      <header>
        <div><h2>{monde.fil.episodes[episode]?.titre ?? 'Combat spatial'}</h2><span className="ts-petit">À préparer. Qui n’a pas d’initiative la lance au début.</span></div>
        <ToucheTable icone={ArrowLeft} onClick={onListe}>Tous les combats</ToucheTable>
        <ToucheTable icone={Plus} onClick={() => ouvrir({ genre: 'ajout' })}>Ajouter un vaisseau</ToucheTable>
        <ToucheTable variante="principal" disabled={!gestes.ouvert || tous.length === 0} precision={tous.length === 0 ? 'aucun vaisseau' : undefined} onClick={() => void gestes.jouer(surCombat(episode, 'debuter'))}>Débuter le combat</ToucheTable>
      </header>
      {propositionsDe(c, episode).map((p) => (
        <p key={p.cle} className="ts-esp-mot" role="status"><span>{espace.dire(p.dit, Object.fromEntries(tous.map((v) => [v, nomDe(c, v)])))}</span><ToucheTable marge="serree" disabled={!gestes.ouvert} onClick={() => void gestes.jouer(p.commande)}>Le retirer</ToucheTable></p>
      ))}
      {Object.entries(c.e.manques).map(([ligne, m]) => <p key={ligne} className="ts-esp-mot" role="status">« {ligne} » n’est pas entré : {MANQUES[m]}.</p>)}
      <div className="ts-esp-deux">
        <div className="ts-esp-colonne">
          {nous.map((v) => {
            const f = chiffresCombat(c, v);
            const n = c.navire(v)!;
            return (
              <BlocTable key={v} famille="ident" titre={nomDe(c, v)} outils={<ToucheTable forme="icone" variante="fantome" icone={X} nom={`Ôter ${nomDe(c, v)} de ce combat`} disabled={!gestes.ouvert} onClick={() => oter(v)} />}>
                <div className="ts-esp-nous">
                  <span className="ts-esp-vignette"><Image c={c} v={v} /></span>
                  <span className="ts-esp-mots"><small>{ditNavire(n)}</small><small>PC à son tour : {f.pc_base}</small></span>
                </div>
                <ClavierNombre nom={`Le d8 ${deNom(nomDe(c, v))}`} de={1} a={8} colonnes={8} hauteur={48} disabled={!gestes.ouvert} dit={(d) => `Dé ${d}`} onChoisir={(d) => void gestes.jouer(surCombat(episode, 'initiative', { vaisseau: v, de: d }))} />
                <Initiative s={s} v={v} />
                <Equipage s={s} v={v} />
                <PostesInconnus />
              </BlocTable>
            );
          })}
          {nous.length === 0 && <p className="ts-vide">Aucun vaisseau des joueurs dans ce combat.</p>}
          {demander.length > 0 && <p className="ts-petit">Initiative à demander : {demander.join(', ')}.</p>}
        </div>
        <div className="ts-esp-colonne">
          <BlocTable famille="combat" titre="En face, et les autres">
            {autres.length === 0 ? <p className="ts-petit">Personne encore.</p> : (
              <ul className="ts-esp-autres">
                {autres.map((v) => {
                  const n = c.navire(v);
                  const x = c.e.vx[v]!;
                  return (
                    <li key={v}>
                      <span className="ts-esp-vignette"><Image c={c} v={v} /></span>
                      <span className="ts-esp-mots"><b>{nomDe(c, v)}</b><small>{n ? ditNavire(n) : 'Installation'}</small></span>
                      <ToucheTable forme="icone" variante="fantome" icone={Settings2} nom={`Régler ${nomDe(c, v)} dans ce combat`} onClick={() => ouvrir({ genre: 'reglages', v })} />
                      <ToucheTable forme="icone" variante="fantome" icone={X} nom={`Ôter ${nomDe(c, v)} de ce combat`} disabled={!gestes.ouvert} onClick={() => oter(v)} />
                      <Initiative s={s} v={v} />
                      {n && <ChoixVisibilite de={nomDe(c, v)} vue={x.vue} disabled={!gestes.ouvert} onChange={(vue) => void gestes.jouer(surCombat(episode, 'vue', { vaisseau: v, vue }))} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </BlocTable>
          {liens.map(({ init, cles }) => (
            <OrdreEgalites key={init} format="vaisseaux" titre={`Égalité à ${init}, à départager`} lignes={cles.map((v) => ({ cle: v, nom: nomDe(c, v), image: <Image c={c} v={v} /> }))}
              relance={{ libelle: 'Relancer un d8', onToucher: () => void gestes.jouer(surCombat(episode, 'departager', { init })) }} onOrdre={(l) => void gestes.jouer(surCombat(episode, 'departager', { init, ordre: l }))} />
          ))}
        </div>
      </div>
      {panneau && <PanneauxCombat s={s} panneau={panneau} />}
    </div>
  );
}
