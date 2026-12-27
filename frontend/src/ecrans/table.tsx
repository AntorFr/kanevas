import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import { useBasculeMode, useCharge, useTitreAriane } from '../cadre-contexte';
import type { Ecran } from '../registre';
import type { UniversListe } from '../types';
import { Chargement, ErreurChargement, PageIntrouvable, Pastille } from '../ui';
import './ecrans.css';
import { VueTable, type Table } from './table/vue';

/** E-35 Table: the GM plays the sounds of a sheet's sections at the click (B-136). The GM outside player mode only. */
function PageTable() {
  const { id, fid } = useParams();
  const [univers, rechargerUnivers] = useCharge<UniversListe>(`/api/univers/${id}`);
  const role = univers.etat === 'ok' ? univers.valeur.role : undefined;
  const mode = useBasculeMode(role === 'mj');
  const autorise = role === 'mj' && mode === 'mj';
  const base = `/api/univers/${id}/fiches/${fid}`;
  const [table, recharger] = useCharge<Table>(autorise ? `${base}/table` : null);
  const [fiche] = useCharge<{ titre: string }>(autorise ? base : null);
  const titre = fiche.etat === 'ok' ? fiche.valeur.titre : undefined;
  useTitreAriane(titre);

  if (univers.etat === 'erreur') {
    return univers.statut === 404 ? <PageIntrouvable /> : <ErreurChargement texte="Impossible de charger la table." onReessayer={rechargerUnivers} />;
  }
  if (univers.etat === 'chargement') return <Chargement texte="Chargement de la table…" />;
  if (!autorise) return <PageIntrouvable />;
  if (table.etat === 'erreur' && table.statut === 404) return <PageIntrouvable />;
  const uid = String(univers.valeur.id);
  const adresseFiche = `/univers/${id}/fiche/${fid}`;
  return (
    <div className="table-page">
      <Link className="lien-retour" to={adresseFiche}>
        <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" /> Retour à la fiche
      </Link>
      <div className="table-tete">
        <h1>{titre ?? 'Table'}</h1>
        <Pastille sens="neutre">Table</Pastille>
      </div>
      {table.etat === 'chargement' && <Chargement texte="Chargement de la table…" />}
      {table.etat === 'erreur' && <ErreurChargement texte="Impossible de charger la table." onReessayer={recharger} />}
      {table.etat === 'ok' && <VueTable universId={uid} adresseFiche={adresseFiche} table={table.valeur} />}
    </div>
  );
}

export default [{ chemin: '/univers/:id/fiches/:fid/table', composant: PageTable }] satisfies Ecran[];
