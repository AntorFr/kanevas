import { Plus, Search } from 'lucide-react';
import { useState } from 'react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { LIEUX, type EtatPj, type Lieu, type ObjetPj } from '../../../../../../src/outils/swn/seance/pj';
import { BlocTable, ChampTable, JetonsTable, PanneauTable, Reglage, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { JETONS_MAX } from './commun';
import { surEntite, useGestes } from './gestes';
import { NOMS_LIEUX, inventaire, signe } from './lecture';
import { useMonde } from './monde';

const OPTIONS_LIEUX = LIEUX.map((l) => ({ valeur: l, libelle: NOMS_LIEUX[l] }));
/** Without accents nor case: what a search compares. */
const plat = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** The objects shown at once in « Ajouter un objet »: a longer list is narrowed by the search. */
const MONTRES = 12;

/** Everything a character carries, place by place, with − and +. Touching a name moves the object; one can be added. */
export function Inventaire({ participant, nom, etat }: { participant: string; nom: string; etat: EtatPj }) {
  const { ctx } = useMonde();
  const { faire, ouvert } = useGestes();
  const [ranger, setRanger] = useState<string | null>(null);
  const [ajouter, setAjouter] = useState(false);
  const lieux = inventaire(etat, ctx);
  const tous = LIEUX.flatMap((l) => lieux[l]);
  const objet = tous.find((o) => o.ligne === ranger);
  const credits = etat.credits + etat.credits_delta;
  const charges = tous.filter((o) => o.charges);
  const quantite = (o: ObjetPj, n: number) => { if (n !== o.qte) void faire(`${o.nom} : ${signe(n - o.qte)}`, surEntite('swn/pj', 'objet_quantite', participant, { ligne: o.ligne, delta: n - o.qte })); };
  return (
    <>
      <BlocTable famille="objet" titre="Inventaire" aide={tous.length > 0 && ctx ? 'touche un objet pour le changer de place' : undefined}
        outils={<ToucheTable marge="serree" icone={Plus} disabled={!ouvert || !ctx} onClick={() => setAjouter(true)}>Ajouter un objet</ToucheTable>}>
        {tous.length === 0 && <p className="ts-ent-fait">Rien sur soi, ni à bord.</p>}
        {LIEUX.filter((l) => lieux[l].length > 0).map((l) => (
          <section key={l} className="ts-ent-lieu" aria-label={NOMS_LIEUX[l]}>
            <h3>{NOMS_LIEUX[l]}</h3>
            <ul>
              {lieux[l].map((o) => (
                <li key={o.ligne} className={o.qte === 0 ? 'ts-ent-epuise' : undefined}>
                  <button type="button" className="ts-ent-lancer" disabled={!ouvert || !ctx || o.qte === 0} aria-label={`${o.nom}, ${NOMS_LIEUX[l].toLowerCase()} : changer de place`} onClick={() => setRanger(o.ligne)}>{o.nom}</button>
                  <Reglage famille="objet" nom={o.nom} valeur={o.qte} gris desactive={!ouvert || !ctx} onChange={(n) => quantite(o, n)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {charges.length > 0 && (
          <section className="ts-ent-lieu" aria-label="Charges">
            <h3>Charges</h3>
            <ul>
              {charges.map((o) => {
                const { restantes, max } = o.charges!;
                const regler = (n: number) => { if (n !== restantes) void faire(`${o.nom} : ${signe(n - restantes)} charge${Math.abs(n - restantes) > 1 ? 's' : ''}`, surEntite('swn/pj', 'charges', participant, { ligne: o.ligne, delta: n - restantes })); };
                return (
                  <li key={o.ligne}>
                    <span>{o.nom}<small className="ts-petit">{restantes} sur {max}</small></span>
                    {max > JETONS_MAX
                      ? <Reglage famille="objet" nom={`Charges, ${o.nom}`} valeur={restantes} maximum={max} desactive={!ouvert || !ctx} onChange={regler} />
                      : <JetonsTable famille="objet" nom={`Charge, ${o.nom}`} reste={restantes} total={max} desactive={!ouvert || !ctx} onChange={regler} />}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <div className="ts-ent-credits">
          <b>Crédits</b>
          <Reglage famille="objet" saisie nom={`Crédits ${deNom(nom)}`} valeur={credits} maximum={1_000_000_000} desactive={!ouvert}
            onChange={(n) => { if (n !== credits) void faire(`${nom} : ${signe(n - credits)} crédits`, surEntite('swn/pj', 'credits', participant, { delta: n - credits })); }} />
        </div>
      </BlocTable>
      {objet && <Ranger participant={participant} objet={objet} onFermer={() => setRanger(null)} />}
      {ajouter && <Ajouter participant={participant} nom={nom} onFermer={() => setAjouter(false)} />}
    </>
  );
}

/** Where an object goes, and how many of it. One born in the session may be taken away altogether. */
function Ranger({ participant, objet: o, onFermer }: { participant: string; objet: ObjetPj; onFermer: () => void }) {
  const { faire } = useGestes();
  const [n, setN] = useState(o.qte);
  const partir = (vers: Lieu) => {
    onFermer();
    void faire(`${o.nom} : ${NOMS_LIEUX[vers].toLowerCase()}`, surEntite('swn/pj', 'objet_deplacer', participant, { ligne: o.ligne, vers, ...(n < o.qte ? { n } : {}) }));
  };
  return (
    <PanneauTable titre={o.nom} sousTitre={NOMS_LIEUX[o.lieu]} largeur={520} onFermer={onFermer}>
      <div className="ts-ent-panneau">
        {o.qte > 1 && <div className="ts-ent-ligne"><span>Combien</span><Reglage famille="objet" nom={`Combien ${deNom(o.nom)}`} valeur={n} minimum={1} maximum={o.qte} onChange={setN} /></div>}
        {LIEUX.filter((l) => l !== o.lieu).map((l) => <ToucheTable key={l} taille="grande" large onClick={() => partir(l)}>{l === 'pret' ? 'Prendre sur soi' : l === 'range' ? 'Mettre dans le sac' : 'Laisser à bord'}</ToucheTable>)}
        <ToucheTable variante="fantome" large onClick={() => { onFermer(); void faire(`${o.nom} : retiré`, surEntite('swn/pj', 'objet_retirer', participant, { ligne: o.ligne })); }}>Retirer de l’inventaire</ToucheTable>
      </div>
    </PanneauTable>
  );
}

/** An object of the catalogue, or a free name: a free one is only listed, no rule can read it. */
function Ajouter({ participant, nom, onFermer }: { participant: string; nom: string; onFermer: () => void }) {
  const { ctx } = useMonde();
  const { faire } = useGestes();
  const [mots, setMots] = useState('');
  const [lieu, setLieu] = useState<Lieu>('range');
  const [qte, setQte] = useState(1);
  const cherche = plat(mots.trim());
  const trouves = (ctx?.personnages.catalogue.natures.equipement ?? []).filter((o) => plat(o.nom).includes(cherche)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const libre = mots.trim();
  const poser = (quoi: { id: string } | { nom: string }, dit: string) => {
    onFermer();
    void faire(`${nom} reçoit ${qte > 1 ? `${qte} × ` : ''}${dit}`, surEntite('swn/pj', 'objet_ajouter', participant, { ...quoi, qte, lieu }));
  };
  return (
    <PanneauTable titre="Ajouter un objet" sousTitre={nom} largeur={720} onFermer={onFermer}>
      <div className="ts-ent-panneau">
        <ChampTable nom="Chercher un objet, ou écrire son nom" exemple="Chercher un objet, ou écrire son nom" icone={Search} valeur={mots} maxLength={120} onChange={setMots} />
        <div className="ts-ent-ligne">
          <SegmentsTable nom="Où il va" options={OPTIONS_LIEUX} valeur={lieu} onChange={setLieu} />
          <Reglage famille="objet" nom="Combien" valeur={qte} minimum={1} maximum={999} onChange={setQte} />
        </div>
        <div className="ts-ent-objets">
          {trouves.slice(0, MONTRES).map((o) => <ToucheTable key={o.cle} large onClick={() => poser({ id: o.cle }, o.nom)}>{o.nom}</ToucheTable>)}
        </div>
        {trouves.length > MONTRES && <p className="ts-ent-fait">Encore {trouves.length - MONTRES} : précise le nom.</p>}
        {libre !== '' && <ToucheTable large icone={Plus} onClick={() => poser({ nom: libre }, libre)}>Ajouter « {libre} », hors catalogue</ToucheTable>}
      </div>
    </PanneauTable>
  );
}
