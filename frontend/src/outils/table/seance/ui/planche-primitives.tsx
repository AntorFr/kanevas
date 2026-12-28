import { Check, Eye, Flame, HeartCrack, Info, Search, ShieldOff, Swords, Undo2, X } from 'lucide-react';

import { BlocTable, JetTable, MjSeul, PastilleTable, VignetteTable } from './blocs-table';
import { CorpsBulle } from './bulle';
import { Camp } from './camp';
import { Capacite } from './capacite';
import { CaseTable, JetonsTable, Reglage } from './chiffres';
import { ChoixCible, type Cible } from './choix-cible';
import { ChoixVisibilite } from './choix-visibilite';
import { ClavierNombre } from './clavier-nombre';
import { De, DesLibres, ToucheDe } from './de';
import { Effort } from './effort';
import { Etiquette, Etiquettes } from './etiquette';
import { FAMILLES_TABLE, RacineTable, ToucheTable, type FamilleTable } from './index';
import { MotTouchable } from './mot';
import { OngletsTable } from './onglets-table';
import { EtatPlanche as Etat, PartiePlanche, RangeePlanche as Rangee } from './planche';
import { Portrait } from './portrait';
import { Repere } from './repere';
import { ChampTable, Coche, ZoneTable } from './saisie';
import { SegmentsTable } from './segments-table';
import { ToucheSon } from './touche-son';
import './primitives.css';

const rien = () => {};
/** A picture made here: a shape on a texture, without a colour nor a file. */
const image = (formes: string, l: number, h: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${h}" width="${l * 4}" height="${h * 4}"><filter id="t" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="4"/><feColorMatrix type="saturate" values=".35"/><feComponentTransfer><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter><rect width="${l}" height="${h}" filter="url(#t)"/>${formes}</svg>`)}`;
const PORTRAIT = image('<g fill-opacity=".72"><circle cx="40" cy="36" r="17"/><path d="M8 100V82q4-22 32-22t32 22v18z"/></g>', 80, 100);
const VUE = image('<path fill-opacity=".72" d="M0 90V66l22-8 14 6 30-22 26 18 20-8 48 20v18z"/>', 160, 90);

export function TouchesSuite() {
  return (
    <PartiePlanche titre="4. Les touches, suite" texte="Le son, le dé, le mot dans un texte. La touche elle-même est dans la partie 1.">
      <Rangee nom="Son" regle="Lance ou arrête un son. Le carré remplace le pictogramme quand il joue.">
        <Etat nom="au repos"><div style={{ width: 150 }}><ToucheSon titre="Le sas se referme" joue={false} /></div></Etat>
        <Etat nom="il joue"><div style={{ width: 150 }}><ToucheSon titre="Le quai" lecture="musique" joue /></div></Etat>
        <Etat nom="une musique"><div style={{ width: 150 }}><ToucheSon titre="Le sillage" lecture="musique" joue={false} /></div></Etat>
        <Etat nom="un fond"><div style={{ width: 150 }}><ToucheSon titre="Ventilation" lecture="fond" joue={false} /></div></Etat>
        <Etat nom="appuyée"><div style={{ width: 150 }}><ToucheSon titre="Ventilation" lecture="fond" joue={false} appui /></div></Etat>
        <Etat nom="désactivée"><div style={{ width: 150 }}><ToucheSon titre="Alarme du pont" joue={false} disabled /></div></Etat>
      </Rangee>
      <Rangee nom="Dé, icône seule" regle="Lance le jet écrit à côté. 48 px, à la couleur du jet.">
        {(['comp', 'attr', 'combat', 'psy'] as const).map((f, i) => <Etat key={f} nom={['compétence', 'sauvegarde', 'combat', 'psychique'][i]!}><ToucheDe famille={f} nom="Lancer le jet" /></Etat>)}
        <Etat nom="appuyée"><ToucheDe famille="comp" nom="Lancer le jet" appui /></Etat>
        <Etat nom="désactivée"><ToucheDe famille="comp" nom="Lancer le jet" disabled /></Etat>
      </Rangee>
      <Rangee nom="Mot qui se touche" regle="Souligné de points, dans un texte. Rien d’autre n’a ces points.">
        <Etat nom="un jet"><span style={{ font: '400 var(--t-22)/1.5 var(--police-lecture)' }}>le garde fait sa ronde, <MotTouchable>Discrétion 9</MotTouchable> pour chacun</span></Etat>
        <Etat nom="à la couleur du jet"><span>pour ouvrir le sas : <MotTouchable famille="comp">Réparer 8</MotTouchable></span></Etat>
        <Etat nom="mène ailleurs"><span>la suite est au <MotTouchable vers>Relais Kestrel</MotTouchable></span></Etat>
      </Rangee>
    </PartiePlanche>
  );
}

const CIBLES: Cible[] = [
  { cle: 'ilse', nom: 'Ilse Varn', src: PORTRAIT, camp: 'joueurs', precision: 'CA 15' },
  { cle: 'rhea', nom: 'Rhea Maddox', camp: 'ennemi', precision: 'CA 16' },
  { cle: 'gardes', nom: 'Gardes du relais', camp: 'ennemi', precision: 'CA 13' },
  { cle: 'noor', nom: 'Noor Castellan', camp: 'allie', precision: 'CA 14' },
  { cle: 'docker', nom: 'Un docker', camp: 'neutre', precision: 'CA 10' },
  { cle: 'teo', nom: 'Teo Brandt', src: PORTRAIT, camp: 'joueurs', precision: 'à terre', eteint: true, impossible: true },
];

export function Choix() {
  return (
    <PartiePlanche titre="5. Les choix" texte="Ce qui est choisi est enfoncé, allumé et cerné, quelle que soit la forme.">
      <Rangee nom="Segments" regle="Un choix parmi quelques-uns, tous visibles. La piste est en creux.">
        <Etat nom="un réglage"><div style={{ width: 236 }}><SegmentsTable large nom="Quoi" options={[{ valeur: 'd', libelle: 'Dégâts' }, { valeur: 's', libelle: 'Soins' }]} valeur="d" onChange={rien} /></div></Etat>
        <Etat nom="ce que voient les joueurs"><div style={{ width: 300 }}><SegmentsTable large nom="À l’écran" ton="table" options={[{ valeur: 'e', libelle: 'L’étape' }, { valeur: 'c', libelle: 'Le classement' }]} valeur="e" onChange={rien} /></div></Etat>
        <Etat nom="un système abîmé"><div style={{ width: 354 }}><SegmentsTable large nom="État du système" ton="abime" options={[{ valeur: 'ok', libelle: 'En état' }, { valeur: 'off', libelle: 'Coupé' }, { valeur: 'ko', libelle: 'Détruit' }]} valeur="off" onChange={rien} /></div></Etat>
        <Etat nom="à la largeur de ses mots, désactivés"><div><SegmentsTable nom="Quoi" disabled options={[{ valeur: 'd', libelle: 'Dégâts' }, { valeur: 's', libelle: 'Soins' }]} valeur="d" onChange={rien} /></div></Etat>
      </Rangee>
      <Rangee nom="Nombre en un toucher" regle="Le chiffre lu sur le vrai dé, ou les dégâts. La face qui gagne est cernée de vert, l’accident de rouge, avec son mot.">
        <Etat nom="un d6 : 5 ou 6 gagne, 3 est choisi"><div style={{ width: 330 }}><ClavierNombre nom="Le d6" a={6} colonnes={6} choisi={3} marques={{ 5: { sens: 'bon' }, 6: { sens: 'bon' } }} onChoisir={rien} /></div></Etat>
        <Etat nom="un jet de course"><div style={{ width: 330 }}><ClavierNombre nom="Le jet" de={2} a={7} colonnes={6} hauteur={48} marques={{ 2: { sens: 'alerte', mot: 'choc' }, 3: { sens: 'alerte', mot: 'choc' } }} onChoisir={rien} /></div></Etat>
        <Etat nom="des dégâts, et au-delà"><div style={{ width: 400 }}><ClavierNombre nom="Dégâts" a={10} dit={(n) => `${n} dégâts`} autre={99} onChoisir={rien} /></div></Etat>
        <Etat nom="désactivé"><div style={{ width: 230 }}><ClavierNombre nom="Le d6" a={4} colonnes={4} disabled onChoisir={rien} /></div></Etat>
      </Rangee>
      <Rangee nom="Cible" regle="À qui vont les dégâts. Le camp se lit au cadre du portrait. « Raté » est une place vide.">
        <Etat nom="un toucher décide"><div style={{ width: 760 }}><ChoixCible cibles={CIBLES} onChoisir={rien} onRate={rien} /></div></Etat>
        <Etat nom="plusieurs, ici Rhea Maddox"><div style={{ width: 330 }}><ChoixCible cibles={CIBLES.slice(0, 3)} choisies={['rhea']} colonnes={3} onChoisir={rien} /></div></Etat>
      </Rangee>
      <Rangee nom="Repère" regle="Un fait acquis, ou pas encore. Une touche, puis enfoncée et turquoise.">
        <Etat nom="pas encore"><Repere nom="Le badge" acquis={false} onChange={rien} /></Etat>
        <Etat nom="trouvé"><Repere nom="Le badge" acquis onChange={rien} /></Etat>
        <Etat nom="ses mots à lui"><Repere nom="Premier tiers" acquis mots={['à copier', 'copié']} onChange={rien} /></Etat>
        <Etat nom="désactivé"><Repere nom="Le badge" acquis={false} disabled onChange={rien} /></Etat>
      </Rangee>
      <Rangee nom="Coche" regle="Il participe, ou pas.">
        <Etat nom="non"><Coche nom="Mina Ostrow participe" cochee={false} onChange={rien} /></Etat>
        <Etat nom="oui"><Coche nom="Mina Ostrow participe" cochee onChange={rien} /></Etat>
        <Etat nom="avec ses mots"><Coche cochee onChange={rien}>Mina Ostrow</Coche></Etat>
        <Etat nom="désactivée"><Coche cochee disabled onChange={rien}>Teo Brandt</Coche></Etat>
      </Rangee>
      <Rangee nom="Onglets" regle="Un trait clair sous celui où l’on est.">
        <Etat nom="Combat est ouvert"><div style={{ width: 360 }}><OngletsTable nom="Vues" onglets={[{ id: 'n', libelle: 'Notes' }, { id: 'c', libelle: 'Combat' }, { id: 'g', libelle: 'Carte' }]} actif="c" onChange={rien} /></div></Etat>
      </Rangee>
      <Rangee nom="Champ" regle="On y écrit. En creux, cerné quand on tape.">
        <Etat nom="vide"><div style={{ width: 250 }}><ChampTable nom="Chercher" icone={Search} exemple="Chercher un nom" valeur="" onChange={rien} /></div></Etat>
        <Etat nom="rempli, avec sa touche"><div style={{ width: 250 }}><ChampTable nom="Chercher" icone={Search} valeur="badge" onChange={rien} outils={<ToucheTable forme="icone" variante="fantome" icone={X} nom="Effacer" />} /></div></Etat>
        <Etat nom="une page"><div style={{ width: 440 }}><ZoneTable nom="Notes" valeur="" exemple="Ce qui s’est passé ce soir…" onChange={rien} /></div></Etat>
      </Rangee>
      <Rangee nom="Ce que voient les joueurs" regle="L’image de l’adversaire, sa silhouette, ou rien. Un toucher passe au suivant.">
        <Etat nom="son image"><ChoixVisibilite vue="portrait" de="Rhea Maddox" onChange={rien} /></Etat>
        <Etat nom="une forme"><ChoixVisibilite vue="silhouette" de="Rhea Maddox" onChange={rien} /></Etat>
        <Etat nom="rien"><ChoixVisibilite vue="cache" de="Rhea Maddox" onChange={rien} /></Etat>
        <Etat nom="désactivée"><ChoixVisibilite vue="cache" disabled de="Rhea Maddox" onChange={rien} /></Etat>
      </Rangee>
    </PartiePlanche>
  );
}

const DIT: Record<FamilleTable, [string, string]> = { attr: ['attribut', '14'], sante: ['santé', '28'], comp: ['compétence', '+2'], combat: ['combat', '+9'], psy: ['psychique', '0'], objet: ['objet', '3'], ident: ['le reste', '16'] };
const PERFORANT = { texte: 'L’armure compte 15 de moins.' };

export function Chiffres() {
  return (
    <PartiePlanche titre="6. Les chiffres et les étiquettes" texte="Une barre au pied veut dire : ça se touche. Sans barre, on lit seulement.">
      <Rangee nom="Case" regle="Un chiffre de jeu, au contour de sa famille.">
        <Etat nom="se lit"><CaseTable famille="ident" nom="CA" valeur={16} seule /></Etat>
        <Etat nom="se touche"><CaseTable famille="sante" nom="PV" valeur={32} seule geste="régler" onToucher={rien} /></Etat>
        <Etat nom="appuyée"><CaseTable famille="sante" nom="PV" valeur={32} seule appui onToucher={rien} /></Etat>
        <Etat nom="à zéro"><CaseTable famille="sante" nom="PV" valeur={0} etat="zero" seule /></Etat>
        <Etat nom="parti en fuite"><CaseTable famille="ident" nom="PV" valeur={9} etat="parti" seule /></Etat>
        <Etat nom="à saisir"><CaseTable famille="combat" nom="Initiative" etat="a-saisir" seule onToucher={rien} /></Etat>
        <Etat nom="désactivée"><CaseTable famille="sante" nom="PV" valeur={32} seule disabled onToucher={rien} /></Etat>
        <Etat nom="avec son nom"><CaseTable famille="sante" nom="PV" secondaire="sur 44" valeur={32} geste="régler" onToucher={rien} /></Etat>
        <Etat nom="son nom à côté"><CaseTable famille="combat" nom="Fusil du relais" secondaire="1d10" valeur="+4" cote geste="lancer" onToucher={rien} /></Etat>
        <Etat nom="grande"><CaseTable famille="sante" nom="PV" valeur={32} grande seule /></Etat>
      </Rangee>
      <Rangee nom="Les familles" regle="La couleur dit de quoi on parle, partout la même.">
        {FAMILLES_TABLE.map((f) => <Etat key={f} nom={DIT[f][0]}><CaseTable famille={f} nom={DIT[f][0]} valeur={DIT[f][1]} seule onToucher={rien} /></Etat>)}
      </Rangee>
      <Rangee nom="Réglage" regle="Moins, case, plus. 6 px entre les trois, relief compris.">
        <Etat nom="au milieu"><Reglage famille="objet" nom="Cellules" valeur={3} onToucher={rien} onChange={rien} /></Etat>
        <Etat nom="à zéro"><Reglage famille="psy" nom="Effort" valeur={0} onToucher={rien} onChange={rien} /></Etat>
        <Etat nom="au maximum"><Reglage famille="sante" nom="PV" valeur={28} maximum={28} onToucher={rien} onChange={rien} /></Etat>
        <Etat nom="des PV à zéro"><Reglage famille="sante" nom="PV" valeur={0} maximum={28} gris onToucher={rien} onChange={rien} /></Etat>
        <Etat nom="on y écrit, refusé"><Reglage famille="sante" nom="PV" valeur={28} maximum={28} saisie sur={28} refus="Entre 0 et 28." onChange={rien} /></Etat>
        <Etat nom="désactivé"><Reglage famille="sante" nom="PV" valeur={12} desactive onToucher={rien} onChange={rien} /></Etat>
      </Rangee>
      <Rangee nom="Effort et capacité" regle="Ce qui est engagé, par durée ; ce qui reste arrête le plus. Une capacité, une fois par scène.">
        <Etat nom="deux engagés, puis tout">
          <div style={{ width: 420, display: 'grid', gap: 14 }}>
            <Effort total={5} lignes={[{ cle: 'scene', nom: 'Scène', quoi: 'de la scène', engage: 2 }, { cle: 'jour', nom: 'Journée', quoi: 'de la journée', engage: 0 }]} onChange={rien} />
            <Effort total={2} lignes={[{ cle: 'scene', nom: 'Scène', quoi: 'de la scène', engage: 1 }, { cle: 'jour', nom: 'Journée', quoi: 'de la journée', engage: 1 }]} onChange={rien} />
          </div>
        </Etat>
        <Etat nom="disponible, utilisée">
          <div style={{ width: 420, display: 'grid', gap: 8 }}>
            <Capacite nom="Sang-froid" texte="relance un jet raté" utilisee={false} onChange={rien} />
            <Capacite nom="Sang-froid" texte="relance un jet raté" utilisee onChange={rien} />
          </div>
        </Etat>
      </Rangee>
      <Rangee nom="Jetons" regle="Plein : il en reste. Un toucher en prend un, ou le rend.">
        <Etat nom="se lisent"><JetonsTable famille="objet" nom="Points de commande" reste={2} total={4} lecture /></Etat>
        <Etat nom="se touchent"><JetonsTable famille="objet" nom="Points de commande" reste={2} total={4} onChange={rien} /></Etat>
        <Etat nom="au-delà de six"><JetonsTable famille="comp" nom="Usages" reste={5} total={8} onChange={rien} /></Etat>
        <Etat nom="désactivés"><JetonsTable famille="objet" nom="Points de commande" reste={2} total={4} desactive onChange={rien} /></Etat>
      </Rangee>
      <Rangee nom="Étiquette" regle="Un effet ou une qualité. La toucher dit ce qu’elle fait.">
        <Etat nom="qualités"><Etiquettes><Etiquette taille="qualite" famille="combat" icone={ShieldOff} nom="Perforant 15" bulle={PERFORANT} /><Etiquette taille="qualite" famille="ident" icone={Info} nom="Encombrant" bulle={{ texte: 'Il faut les deux mains.' }} /></Etiquettes></Etat>
        <Etat nom="un effet"><Etiquette famille="combat" icone={HeartCrack} nom="Armure fendue" bulle={{ texte: 'Sa CA baisse de 2.' }} /></Etat>
        <Etat nom="sa valeur, sa durée"><Etiquette famille="comp" icone={Flame} nom="Fumée" valeur="−4" reste={2} bulle={{ texte: 'Les tirs à travers.' }} /></Etat>
        <Etat nom="se lisent"><Etiquettes><Etiquette famille="comp" nom="Fumée" valeur="−4" /><Etiquette taille="qualite" famille="combat" nom="Perforant 15" /></Etiquettes></Etat>
      </Rangee>
      <Rangee nom="Bulle" regle="À côté de ce qu’on a touché. Une seule à la fois ; un toucher ailleurs la ferme.">
        <Etat nom="une qualité"><CorpsBulle famille="combat" icone={ShieldOff} titre="Perforant 15" {...PERFORANT} /></Etat>
        <Etat nom="un effet"><CorpsBulle famille="comp" icone={Flame} titre="Fumée" texte="−4 aux tirs qui la traversent." duree="encore 2 rounds" actions={<ToucheTable marge="serree" icone={Undo2}>Retirer</ToucheTable>} /></Etat>
      </Rangee>
      <Rangee nom="Pastille" regle="Un état. Elle ne se touche jamais : ni relief, ni barre.">
        <Etat nom="là où l’on est"><PastilleTable sens="accent" icone={Swords}>À son tour</PastilleTable></Etat>
        <Etat nom="neutre"><PastilleTable>Pas son tour</PastilleTable></Etat>
        <Etat nom="vu des joueurs"><PastilleTable sens="table" icone={Eye}>À l’écran</PastilleTable></Etat>
        <Etat nom="MJ seul"><MjSeul /></Etat>
      </Rangee>
      <Rangee nom="Dés" regle="En volume, à la couleur du jet.">
        <Etat nom="à lancer"><DesLibres onLancer={rien} /></Etat>
        <Etat nom="un d20 par famille"><span style={{ display: 'flex', gap: 8 }}>{FAMILLES_TABLE.map((f) => <span key={f} className={`ts-fam-${f}`}><De faces={20} valeur={17} /></span>)}</span></Etat>
        <Etat nom="gardé, écarté"><span className="ts-fam-comp" style={{ display: 'flex', gap: 8 }}><De faces={6} valeur={5} /><De faces={6} valeur={2} ecarte /><De faces={20} valeur={3} ecarte /></span></Etat>
      </Rangee>
      <Rangee nom="Un jet" regle="Les dés, le total, ce qui était demandé. Jamais « réussi » ni « raté ».">
        <Etat nom="une compétence"><ul style={{ width: 300, margin: 0, padding: 0 }}><JetTable famille="comp" titre="Discrétion" des={[{ valeur: 4, faces: 6 }, { valeur: 5, faces: 6 }]} bonus={[]} total={11} dit="difficulté 10" /></ul></Etat>
        <Etat nom="un dé écarté, un détail"><ul style={{ width: 340, margin: 0, padding: 0 }}><JetTable famille="comp" titre="Réparer" detail="Mina Ostrow" des={[{ valeur: 6, faces: 6 }, { valeur: 5, faces: 6 }, { valeur: 1, faces: 6, garde: false }]} bonus={['Intelligence +1']} total={12} dit="difficulté 8" /></ul></Etat>
        <Etat nom="une attaque"><ul style={{ width: 260, margin: 0, padding: 0 }}><JetTable famille="combat" titre="Fusil du relais" des={[{ valeur: 14, faces: 20 }]} bonus={[]} total={18} dit="contre CA 15" /></ul></Etat>
      </Rangee>
    </PartiePlanche>
  );
}

export function Personnes() {
  return (
    <PartiePlanche titre="7. Les personnes et les blocs" texte="Un portrait n’est jamais rond. Le camp se lit à son cadre, le tour à l’anneau, ce que voient les joueurs au vert.">
      <Rangee nom="Portrait" regle="Quatre sur cinq. Sans image, ses initiales.">
        <Etat nom="40"><Portrait nom="Ilse Varn" src={PORTRAIT} taille="s" /></Etat>
        <Etat nom="72"><Portrait nom="Ilse Varn" src={PORTRAIT} /></Etat>
        <Etat nom="sans image"><Portrait nom="Rhea Maddox" /></Etat>
        <Etat nom="128"><Portrait nom="Ilse Varn" src={PORTRAIT} taille="l" /></Etat>
        <Etat nom="176"><Portrait nom="La Mante" taille="xl" /></Etat>
        <Etat nom="c’est son tour"><Portrait nom="Ilse Varn" src={PORTRAIT} tour /></Etat>
        <Etat nom="montré"><Portrait nom="Ilse Varn" src={PORTRAIT} montre /></Etat>
        <Etat nom="hors de combat"><Portrait nom="Ilse Varn" src={PORTRAIT} eteint /></Etat>
      </Rangee>
      <Rangee nom="Camp" regle="Le cadre : blanc, rouge, bleu clair, pointillés. Un allié et un neutre ont aussi leur mot.">
        {(['joueurs', 'ennemi', 'allie', 'neutre'] as const).map((c) => <Etat key={c} nom={{ joueurs: 'un joueur', ennemi: 'un ennemi', allie: 'un allié', neutre: 'sans camp' }[c]}><Camp camp={c}><Portrait nom="Noor Castellan" src={c === 'neutre' ? null : PORTRAIT} /></Camp></Etat>)}
        <Etat nom="à son tour"><Camp camp="ennemi"><Portrait nom="Rhea Maddox" tour /></Camp></Etat>
        <Etat nom="hors de combat"><Camp camp="ennemi"><Portrait nom="Rhea Maddox" src={PORTRAIT} eteint /></Camp></Etat>
      </Rangee>
      <Rangee nom="Bloc" regle="Posé sur le ciel, sa plaque à la couleur de ce dont il parle.">
        <Etat nom="une aide au bout"><div style={{ width: 300 }}><BlocTable famille="combat" titre="Armes" aide="à portée"><CaseTable famille="combat" nom="Fusil du relais" secondaire="1d10" valeur="+4" cote geste="lancer" onToucher={rien} /></BlocTable></div></Etat>
        <Etat nom="au MJ seul"><div style={{ width: 300 }}><BlocTable famille="ident" titre="Tactique" outils={<MjSeul />}>Ils décrochent vers la passerelle.</BlocTable></div></Etat>
        <Etat nom="une touche au bout"><div style={{ width: 300 }}><BlocTable famille="objet" titre="Butin" outils={<ToucheTable marge="etroite" icone={Check}>Pris</ToucheTable>}>Deux cellules d’énergie.</BlocTable></div></Etat>
      </Rangee>
      <Rangee nom="Vignette" regle="Une image à montrer. Cadre vert quand les joueurs la voient, ambre quand c’est une surprise.">
        <Etat nom="au repos"><div style={{ width: 220 }}><VignetteTable titre="Le champ d’épaves" src={VUE} onToucher={rien} /></div></Etat>
        <Etat nom="à l’écran"><div style={{ width: 220 }}><VignetteTable titre="Le champ d’épaves" src={VUE} montree onToucher={rien} /></div></Etat>
        <Etat nom="gardée"><div style={{ width: 220 }}><VignetteTable titre="Le champ d’épaves" src={VUE} surprise onToucher={rien} /></div></Etat>
        <Etat nom="désactivée"><div style={{ width: 220 }}><VignetteTable titre="Le champ d’épaves" src={VUE} disabled onToucher={rien} /></div></Etat>
      </Rangee>
    </PartiePlanche>
  );
}

/** These parts alone, on the sky: for a picture, before the board holds them. */
export function Primitives({ partie }: { partie?: number }) {
  return <RacineTable className="pl-page">{[TouchesSuite, Choix, Chiffres, Personnes].map((P, i) => (partie === undefined || partie === i + 1) && <P key={i} />)}</RacineTable>;
}
