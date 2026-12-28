import { ArrowLeft, EyeOff, LayoutGrid, Lightbulb, Siren } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { ActionPoste, ActionsPostes } from './action-poste';
import { ALire } from './a-lire';
import { Camp, type CampTable } from './camp';
import { CheminEtapes, ReperesEtape, type EtapeChemin } from './chemin-etapes';
import { CaseTable } from './chiffres';
import { FaconDeFaire } from './facon-de-faire';
import { JournalSeance, type EntreeJournal } from './journal-seance';
import { EncadreMj, MoitiesTable } from './moities';
import { OrdreCombat, OrdreMini, type SeparateurOrdre, type TeteOrdre } from './ordre-combat';
import { OrdreEgalites, type LigneEgalite } from './ordre-egalites';
import { Portrait } from './portrait';
import { EtatPlanche, PartiePlanche, RangeePlanche } from './planche';
import { LignePropre, PropreSeance, type ElementPropre } from './propre-seance';
import { RacineTable } from './racine';
import { RegieTable } from './regie';
import { ApercuEcran, RegieEcran } from './regie-ecran';
import { DernierJet, RegieJournal, type JetCourt } from './regie-journal';
import { RegieSons } from './regie-sons';
import { RegieSuite, RegieSuiteFaite, RegieTour } from './regie-tour';
import { RubanTable, type VisageRuban } from './ruban';
import { SelecteurScene } from './selecteur-scene';
import { ToucheTable } from './touche-table';
import './structure.css';
import './planche-structure.css';

// The part of the control board that shows the layout of the screens, and three screens put together at the size of the table
// (`EcranExemple`), to lay beside the validated design. The people and the places are those of the example session.

const rien = () => {};
/** The picture of someone, stretched to the box it is given; the name is written beside it, so the frame of the side has no word. */
const image = (nom: string, camp?: CampTable, eteint?: boolean) => {
  const portrait = <Portrait nom={nom} taille="plein" eteint={eteint} />;
  return camp ? <Camp camp={camp} mot={false}>{portrait}</Camp> : portrait;
};
const vie = (nom: string, valeur: number, etat?: 'zero' | 'parti') => <CaseTable seule famille="sante" nom={`${nom}, points de vie`} valeur={valeur} etat={etat} onToucher={rien} geste="régler" />;
const tete = (nom: string, camp: CampTable, points: number, ca: number, plus: Partial<TeteOrdre> = {}): TeteOrdre =>
  ({ cle: nom, nom, image: image(nom, camp, plus.hors), chiffre: vie(nom, points, points === 0 ? 'zero' : undefined), ligne: <>CA <b>{ca}</b></>, ...plus });
const coupure = (separateur: string, dit: string): SeparateurOrdre => ({ cle: dit, separateur, dit });

const PERSONNES: (TeteOrdre | SeparateurOrdre)[] = [
  tete('Ilse Varn', 'joueurs', 32, 17), tete('Dorian Hale', 'joueurs', 41, 16), tete('Gardes du relais', 'ennemi', 12, 14, { groupe: { debout: 2, effectif: 3 } }),
  tete('Rhea Maddox', 'ennemi', 24, 16, { marque: { icone: <EyeOff size={14} strokeWidth={2} />, dit: 'cachée aux joueurs' } }),
  tete('Mina Ostrow', 'joueurs', 28, 14), tete('Teo Brandt', 'joueurs', 19, 15), tete('Veilleurs', 'ennemi', 9, 13, { groupe: { debout: 3, effectif: 3 } }),
  tete('Docker', 'neutre', 6, 10), tete('Noor Castellan', 'joueurs', 22, 13), tete('Drone du quai', 'allie', 8, 15),
  coupure('R2', 'Round 2'), tete('Capitaine', 'ennemi', 0, 16, { hors: true }),
];
const VAISSEAUX: (TeteOrdre | SeparateurOrdre)[] = [
  tete('Le Colibri', 'joueurs', 20, 16), tete('La Mante', 'joueurs', 20, 14), tete('Le Butor', 'ennemi', 8, 16), tete('Le Butor 2', 'ennemi', 8, 16),
  tete('La tourelle du relais', 'ennemi', 0, 0, { chiffre: undefined, ligne: undefined, phrase: 'Encore 3 tours' }), tete('Le Busard', 'ennemi', 0, 0, { chiffre: undefined, ligne: undefined, phrase: 'Détruit', hors: true }),
];

const jet = (nom: string, bouton = 'Moral, 2d6 ≤ 9'): ReactNode => <EncadreMj action={<ToucheTable jet="attr" marge="serree">{bouton}</ToucheTable>}><b>{nom}</b> : première perte</EncadreMj>;
const ROUNDS: { titre: string; entrees: EntreeJournal[] }[] = [
  { titre: 'Round 2', entrees: [
    { cle: 'e5', acteur: { nom: 'Drone du quai', camp: 'allie' }, titre: 'tire, 14 ≥ 13', detail: 'Veilleurs n° 1 : −4, reste 5 sur 9', retour: 'Rend 4 points aux Veilleurs n° 1.' },
    { cle: 'e4', acteur: { nom: 'Docker', camp: 'neutre' }, titre: 'se met à l’abri' },
  ] },
  { titre: 'Round 1', entrees: [
    { cle: 'e3', acteur: { nom: 'Gardes du relais', camp: 'ennemi' }, titre: 'n° 3 à terre', suite: jet('Gardes du relais'), retour: 'Le garde n° 3 se relève.' },
    { cle: 'e2', acteur: { nom: 'Dorian Hale', camp: 'joueurs' }, titre: 'Fusil du relais, 17 ≥ 14', detail: '1d10 + 1 : 8', annulee: 'annulé, ne compte plus' },
    { cle: 'e1', titre: 'Initiative des adversaires', detail: 'Gardes du relais 6, Rhea Maddox 5, Veilleurs 3' },
  ] },
];
const JETS: JetCourt[] = [
  { cle: 'j1', nom: 'Mina Ostrow · Réparation', famille: 'comp', total: 9, detail: '2d6 +2, difficulté 8', verdict: 'réussi' },
  { cle: 'j2', nom: 'Teo Brandt · Dextérité', famille: 'attr', total: 6, detail: '2d6 +1' },
  { cle: 'j3', nom: 'Matraque, dégâts', famille: 'combat', total: 4, detail: '1d4 + 1' },
];
const ETAPES: EtapeChemin[] = [
  { cle: 'sas', nom: 'Le sas', etat: 'faite' }, { cle: 'grille', nom: 'La grille', etat: 'libre', precision: 'sans jet' }, { cle: 'relais', nom: 'Le relais', etat: 'a-venir' },
  { cle: 'reserve', nom: 'La réserve', etat: 'a-venir' }, { cle: 'balise', nom: 'La balise', etat: 'a-venir' },
];
const GENS: VisageRuban[][] = [
  ['Ilse Varn', 'Dorian Hale', 'Mina Ostrow', 'Teo Brandt', 'Noor Castellan'].map((nom) => ({ cle: nom, nom, image: image(nom, 'joueurs') })),
  ['Rhea Maddox', 'Tallow', 'Chef du quai', 'Veilleur', 'Docker', 'Pilote', 'Contremaître', 'Guetteuse', 'Mécanicien', 'Capitaine'].map((nom) => ({ cle: nom, nom, image: image(nom), montre: nom === 'Tallow' })),
];
const LECTURE = 'Le sas s’ouvre sur un quai presque vide. Un homme en combinaison grise vous attend, une tablette sous le bras.\n\n« Vous êtes en retard », dit-il sans lever les yeux.';

const elements = (n: number): ElementPropre[] => [
  { cle: 'mefiance', nom: 'Méfiance', famille: 'psy', precision: '1d6 dès 1', aide: 'Monte d’un cran à chaque question de trop.', onRegle: rien, jet: { nom: 'Lancer la méfiance', possible: n > 0, onLancer: rien }, forme: { type: 'jauge', valeur: n, max: 6, onFixer: rien, onSaisir: rien } },
  { cle: 'air', nom: 'Réserve d’air', famille: 'objet', precision: 'en tours', forme: { type: 'compteur', valeur: 6, max: 6, onFixer: rien, onSaisir: rien } },
  { cle: 'badge', nom: 'Badge d’accès', famille: 'comp', forme: { type: 'case', oui: true, onBasculer: rien } },
  { cle: 'arme', nom: 'Son arme', famille: 'ident', forme: { type: 'texte', texte: 'Pistolet court (+2, 1d6)' } },
];

const vue = (texte: string) => <span className="ps-vue">{texte}</span>;
const ecran = (etat: 'montre' | 'rien' | 'alerte' | 'debranche', phrase?: string, masque = false) => (
  <RegieEcran etat={etat} phrase={phrase} apercu={etat === 'debranche' ? undefined : vue(etat === 'rien' ? '' : 'Le quai 9')} onAgrandir={rien} onImages={rien} imagesOuvertes={false} masque={masque} onMasquer={rien} onRemettre={rien} />
);
const sons = (enCours: string[]) => (
  <RegieSons enCours={enCours} onVolume={rien} volumeOuvert={false} onToutCouper={rien} onSon={rien} onTous={rien} tousOuverts={false}
    favoris={[{ cle: 'sas', nom: 'Le sas s’ouvre', joue: false }, { cle: 'alarme', nom: 'L’alarme', joue: enCours.includes('L’alarme') }, { cle: 'quai', nom: 'Le bruit du quai', joue: false, ambiance: true }, { cle: 'tir', nom: 'Un tir', joue: false }]} />
);

function Egalites() {
  const [cles, setCles] = useState(['Ilse Varn', 'Dorian Hale', 'Rhea Maddox']);
  const lignes: LigneEgalite[] = cles.map((nom, i) => ({ cle: nom, nom, image: image(nom, nom === 'Rhea Maddox' ? 'ennemi' : 'joueurs'), detail: i === 0 ? 'relance 5' : i === 1 ? 'relance 3' : undefined }));
  return <OrdreEgalites titre="Égalité à 6, à départager" aide="Glisse pour changer l’ordre." lignes={lignes} relance={{ libelle: '1d8', onToucher: rien }} onOrdre={setCles} />;
}

const postes = (
  <ActionsPostes postes={[
    { cle: 'pilotage', titre: 'Passerelle', actions: <><ActionPoste nom="Virer de bord" prix="2 PC" jet="2d6 +4 ≥ 9" onToucher={rien} /><ActionPoste nom="Rompre" prix="4 PC" jet="2d6 +6, contre tous" choisie onToucher={rien} /><ActionPoste nom="Serrer" prix="3 PC" raison="Personne ne fuit" onToucher={rien} /></> },
    { cle: 'machines', titre: 'Ingénierie', actions: <><ActionPoste nom="Pousser les moteurs" prix="2 PC" jet="2d6 +4 ≥ 8" onToucher={rien} /><ActionPoste nom="Colmater" prix="3 PC" raison="Il manque 1 PC" onToucher={rien} /></> },
    { cle: 'sans', titre: 'Sans poste', actions: <><ActionPoste nom="Prêter main-forte" prix="+1 PC" jet="Un geste nouveau" onToucher={rien} /><ActionPoste nom="Passer" onToucher={rien} /></> },
  ]} />
);

const facons = (ouverte: boolean) => (
  <>
    <FaconDeFaire titre="Crocheter le verrou" detail="Un jet pour le groupe. Raté : la ronde arrive." moyen={{ type: 'jet', libelle: 'Réparation 8', onLancer: rien }} />
    <FaconDeFaire titre="Passer le badge" detail="La grille s’ouvre sans bruit." moyen={{ type: 'sans-jet', mots: 'ils l’ont' }} />
    <FaconDeFaire titre="Entrer avec la relève" detail="Il faut l’heure de la relève." moyen={{ type: 'fermee', ouverte, onBasculer: rien, reponse: <p>Le journal du relais la donne, ou le docker, si on lui parle.</p> }} />
    <FaconDeFaire titre="Forcer la grille" detail="Pas de jet, un cran de méfiance." />
  </>
);

// Four parts, one heading each: the board lists them one by one (`PARTIES`). Functions, not an array: this file and the board
// import each other, and only a function is there before its module has run.

export function PlancheColonne() {
  return (
    <PartiePlanche titre="8. La colonne de droite" texte="344 px, la même dans tous les onglets. Elle ne défile pas : chaque bloc garde sa place, les sons restent en bas.">
      <div className="ps-colonnes">
        <EtatPlanche nom="en combat"><RegieTable ecran={ecran('montre', 'Le quai 9 + l’initiative')} tour={<><RegieTour initiative={{ montree: true, onBasculer: rien }} alerte={{ sonne: false, onBasculer: rien }} /><RegieSuite rang="Ensuite · Scène 2" titre="Le relais Kestrel" details={['Image : surprise, à confirmer', 'Sons : Le bruit du quai']} principale={false} onEnchainer={rien} /></>} sons={sons(['Le bruit du quai', 'L’alarme'])} /></EtatPlanche>
        <EtatPlanche nom="l’alerte sonne, on vient d’enchaîner"><RegieTable ecran={ecran('alerte', 'L’alerte, par-dessus le quai')} tour={<><RegieTour alerte={{ sonne: true, onBasculer: rien }} /><RegieSuiteFaite rang="C’est parti · Scène 2" titre="Le relais Kestrel" onAnnuler={rien} /></>} journal={<RegieJournal jets={JETS} combien={2} />} sons={sons([])} /></EtatPlanche>
        <EtatPlanche nom="aucun écran branché"><RegieTable ecran={ecran('debranche', undefined, true)} tour={<RegieSuite rang="Prêt · Scène 3" titre="Le sillage" principale onEnchainer={rien} />} sons={sons([])} /></EtatPlanche>
      </div>
      <RangeePlanche nom="Mode joueur" regle="L’iPad est tourné vers la table : il ne reste que ce qu’ils voient déjà. Le reste n’est pas caché, il n’est pas dans la page.">
        <EtatPlanche nom="montré aux joueurs"><RegieTable modeJoueur apercu={<ApercuEcran etat="montre">{vue('Le quai 9')}</ApercuEcran>} onRevenir={rien} /></EtatPlanche>
        <EtatPlanche nom="rien à l’écran, l’initiative pas encore possible"><div className="ps-colonne">{ecran('rien')}<RegieTour initiative={{ montree: false, onBasculer: rien, raison: 'Pas encore commencé' }} alerte={{ sonne: false, onBasculer: rien }} /></div></EtatPlanche>
      </RangeePlanche>
      <RangeePlanche nom="Dernier jet" regle="Flotte en bas du centre quand aucun journal n’est à l’écran.">
        <div className="pl-centre ps-bas"><DernierJet jet={JETS[0]!} onFermer={rien} /></div>
      </RangeePlanche>
      <RangeePlanche nom="Scène en cours" regle="À gauche de la barre du haut. Ouvre la liste des scènes.">
        <EtatPlanche nom="au repos"><SelecteurScene sceau={1} statut="Scène 1 en cours" titre="Le quai 9" ouvert={false} onToucher={rien} /></EtatPlanche>
        <EtatPlanche nom="sa liste est ouverte"><SelecteurScene sceau={2} statut="Scène 2 en cours" titre="Le relais Kestrel" ouvert onToucher={rien} /></EtatPlanche>
        <EtatPlanche nom="sans numéro, titre trop long"><SelecteurScene statut="Épilogue" titre="Le long chemin du retour vers le relais Kestrel" ouvert={false} onToucher={rien} /></EtatPlanche>
      </RangeePlanche>
    </PartiePlanche>
  );
}

export function PlancheCombat() {
  const [menu, setMenu] = useState<string | null>('e3');
  return (
    <PartiePlanche titre="9. Le combat" texte="Toute la largeur pour l’ordre : qui joue, qui vient, ce qu’il leur reste. Toucher une tête la regarde ; seule la touche passe le tour.">
      <div className="ps-pile">
        <OrdreCombat titre="Embuscade au relais" round={1} aide="touche les PV pour les changer" onTous={rien} tetes={PERSONNES} tour="Dorian Hale" regardee="Mina Ostrow" onRegarder={rien} suivant={{ precision: 'Gardes du relais', onToucher: rien }} onAjouter={rien} onFinir={rien} />
        <OrdreCombat titre="Accrochage dans le sillage" format="vaisseaux" round={2} tetes={VAISSEAUX} tour="Le Colibri" onRegarder={rien} suivant={{ raison: 'Un tir à régler', onToucher: rien }} onAjouter={rien} onFinir={rien} />
        <OrdreMini round={1} nom="Dorian Hale" puis="les gardes" tour="Dorian Hale" tetes={PERSONNES.filter((t): t is TeteOrdre => 'nom' in t)} onRegarder={rien} />
        <OrdreMini format="vaisseaux" round={2} nom="Le Colibri" puis="La Mante" tour="Le Colibri" tetes={VAISSEAUX.filter((t): t is TeteOrdre => 'nom' in t)} onRegarder={rien} />
      </div>
      <RangeePlanche nom="Égalités" regle="Relancer, ou glisser une ligne. La flèche fait passer devant sans glisser.">
        <div className="ps-panneau"><Egalites /></div>
      </RangeePlanche>
      <RangeePlanche nom="Journal" regle="Ce qui attend d’abord, puis round par round. Chaque ligne se reprend seule ; annulée, elle reste, barrée.">
        <div className="ps-journal"><JournalSeance attente={[{ cle: 'a1', acteur: { nom: 'Ilse Varn', camp: 'joueurs' }, titre: 'Pistolet court, 15', detail: 'Sur qui ?', suite: <div className="ts-reperes"><ToucheTable marge="serree">Gardes n° 1</ToucheTable><ToucheTable marge="serree">Rhea Maddox</ToucheTable></div> }]} rounds={ROUNDS} menu={menu} onMenu={setMenu} onRetour={rien} annuler={{ onToucher: rien }} des={<span className="ts-petit">les dés libres (D2)</span>} /></div>
        <div className="ps-journal ps-court"><JournalSeance rounds={[]} menu={null} onMenu={rien} onRetour={rien} annuler={{ onToucher: rien, raison: 'Rien à reprendre' }} /></div>
      </RangeePlanche>
      <RangeePlanche nom="Action de poste" regle="Le nom, le prix, le jet. Impossible : elle reste à sa place, éteinte, et dit pourquoi.">
        <div className="ps-postes">{postes}</div>
      </RangeePlanche>
    </PartiePlanche>
  );
}

export function PlancheNotes() {
  return (
    <PartiePlanche titre="10. Les notes" texte="Ce qui se dit aux joueurs d’un côté, ce qui est au MJ de l’autre. Un obstacle : les façons de le passer, avec leur jet.">
      <div className="ps-pile">
        <CheminEtapes nom="Le chemin du relais" etapes={ETAPES} courante="relais" onChoisir={rien} />
        <MoitiesTable joueurs={<ALire place="moitie">{LECTURE}</ALire>} mj={<><EncadreMj icone={Siren}><b>Méfiance à 4</b> : la ronde passe deux fois plus souvent.</EncadreMj>{facons(true)}<EncadreMj forte icone={Siren}><b>Méfiance à 6</b> : la ronde donne l’alerte.</EncadreMj></>} />
      </div>
      <RangeePlanche nom="Mode joueur" regle="La moitié des joueurs seule, sans son titre."><div className="ps-panneau"><MoitiesTable modeJoueur joueurs={<ALire place="moitie" grand>Derrière la grille, des rangées de caisses scellées.</ALire>} mj={null} /></div></RangeePlanche>
      <RangeePlanche nom="À lire" regle="Le texte dit à voix haute, en Newsreader 26 px. Les paroles sont en italique."><ALire>{LECTURE}</ALire></RangeePlanche>
      <RangeePlanche nom="Repères" regle="Ce qu’ils ont trouvé, ou pas encore."><ReperesEtape onBasculer={rien} reperes={[{ cle: 'badge', nom: 'Badge d’accès', acquis: true }, { cle: 'journal', nom: 'Journal du relais', acquis: false }]} /></RangeePlanche>
    </PartiePlanche>
  );
}

export function PlancheFiches() {
  const [visage, setVisage] = useState('Mina Ostrow');
  return (
    <PartiePlanche titre="11. Les fiches" texte="Le ruban passe d’une personne à l’autre ; ce qui n’existe que pour cette séance a son bloc.">
      <div className="ps-pile">
        <RubanTable retour={{ icone: LayoutGrid, nom: 'Tous les personnages', onToucher: rien }} groupes={GENS} courant={visage} onChoisir={setVisage} />
        <RubanTable format="vaisseaux" nom="Passer à un autre vaisseau" retour={{ icone: ArrowLeft, nom: 'Revenir au combat', onToucher: rien }} groupes={[['Le Colibri', 'La Mante'].map((nom) => ({ cle: nom, nom, image: image(nom) })), [{ cle: 'Le Butor', nom: 'Le Butor', image: image('Le Butor') }]]} courant="La Mante" onChoisir={rien} />
        <PropreSeance seance="Le quai 9" elements={elements(2)} />
      </div>
      <RangeePlanche nom="Dans une carte de combat" regle="Serré : le nom et le réglage, sans jauge ni aide."><div className="ps-etroit">{elements(0).slice(0, 2).map((e) => <LignePropre key={e.cle} element={e} serree />)}</div></RangeePlanche>
      <RangeePlanche nom="Encadré du MJ" regle="Ce qu’il ne faut pas manquer. Rouge : la menace est là."><div className="ps-panneau ps-pile"><EncadreMj icone={Lightbulb}>Un détail à placer.</EncadreMj>{jet('Veilleurs')}<EncadreMj forte icone={Siren}><b>Rhea Maddox</b> : elle s’enfuit au prochain round.</EncadreMj></div></RangeePlanche>
    </PartiePlanche>
  );
}

/** The four parts alone, for a picture. */
export function Structure() {
  return <RacineTable className="pl-page"><PlancheColonne /><PlancheCombat /><PlancheNotes /><PlancheFiches /></RacineTable>;
}

/** Three screens put together at the size of the table, 1366 × 1024 under a bar of 65 px. The bar itself belongs to the shell. */
export function EcranExemple({ ecran: lequel = 'combat' }: { ecran?: 'combat' | 'vaisseaux' | 'notes' | 'fiche' }) {
  const [menu, setMenu] = useState<string | null>(null);
  const combat = lequel === 'combat' || lequel === 'vaisseaux';
  const journal = <JournalSeance rounds={ROUNDS} menu={menu} onMenu={setMenu} onRetour={rien} annuler={{ onToucher: rien }} />;
  return (
    <RacineTable className="ps-ecran">
      <div className="ps-barre"><SelecteurScene sceau={lequel === 'vaisseaux' ? 3 : 1} statut={`Scène ${lequel === 'vaisseaux' ? 3 : 1} en cours`} titre={lequel === 'vaisseaux' ? 'Le sillage' : 'Le quai 9'} ouvert={false} onToucher={rien} /></div>
      <div className="ps-centre">
        {lequel === 'combat' && <><OrdreCombat titre="Embuscade au relais" round={1} aide="touche les PV pour les changer" onTous={rien} tetes={PERSONNES} tour="Ilse Varn" onRegarder={rien} suivant={{ precision: 'Dorian Hale', onToucher: rien }} onAjouter={rien} onFinir={rien} /><div className="ps-deux"><div className="ps-vide">la carte de celui qui joue</div>{journal}</div></>}
        {lequel === 'vaisseaux' && <><OrdreCombat titre="Accrochage dans le sillage" format="vaisseaux" round={1} aide="touche les PV pour les changer" onTous={rien} tetes={VAISSEAUX} tour="Le Colibri" onRegarder={rien} suivant={{ precision: 'La Mante', onToucher: rien }} onAjouter={rien} onFinir={rien} /><div className="ps-deux ps-large"><div className="ps-carte">{postes}</div>{journal}</div></>}
        {lequel === 'notes' && <><CheminEtapes nom="Le chemin du relais" etapes={ETAPES} courante="relais" onChoisir={rien} /><MoitiesTable joueurs={<ALire place="moitie">{LECTURE}</ALire>} mj={<><EncadreMj icone={Siren}><b>Méfiance à 4</b> : la ronde passe deux fois plus souvent.</EncadreMj>{facons(false)}</>} /></>}
        {lequel === 'fiche' && <><RubanTable retour={{ icone: LayoutGrid, nom: 'Tous les personnages', onToucher: rien }} groupes={GENS} courant="Dorian Hale" onChoisir={rien} /><PropreSeance seance="Le quai 9" elements={elements(0).filter((e) => e.cle === 'mefiance' || e.cle === 'arme')} /></>}
      </div>
      <RegieTable
        ecran={ecran('montre', combat ? 'Le quai 9 + l’initiative' : 'Le quai 9')}
        tour={<>{combat && <RegieTour initiative={{ montree: true, onBasculer: rien }} alerte={{ sonne: false, onBasculer: rien }} />}<RegieSuite rang="Ensuite · Scène 2" titre="Le relais Kestrel" details={combat ? [] : ['Image : surprise, à confirmer', 'Sons : Le bruit du quai, L’alarme']} principale={!combat} onEnchainer={rien} /></>}
        sons={sons(['Le bruit du quai', 'L’alarme'])}
      />
    </RacineTable>
  );
}
