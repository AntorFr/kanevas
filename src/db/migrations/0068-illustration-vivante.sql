-- kanevas-fiche-image-astre (AD-image-astre-1): a sheet's illustration is a media file or the live image of a tool's
-- body, never both. `illustration_outil` names the tool, `illustration_ref` is read by it only; no foreign key, no index.
ALTER TABLE fiches ADD COLUMN illustration_outil TEXT CHECK (illustration_outil IS NULL OR length(illustration_outil) BETWEEN 1 AND 60);
ALTER TABLE fiches ADD COLUMN illustration_ref TEXT CHECK (
  (illustration_ref IS NULL) = (illustration_outil IS NULL)
  AND (illustration_outil IS NULL OR illustration_fichier_id IS NULL)
  AND (illustration_ref IS NULL OR length(illustration_ref) BETWEEN 1 AND 200));

DROP TRIGGER historique_fiches_au;
CREATE TRIGGER historique_fiches_au AFTER UPDATE OF titre, type, sous_type, parent_id, charge, cle, illustration_fichier_id, illustration_fichier, illustration_type, illustration_taille, illustration_outil, illustration_ref ON fiches
  WHEN COALESCE((SELECT origine FROM contexte_ecriture WHERE id = 1), 'inconnu') <> 'systeme' AND (OLD.titre IS NOT NEW.titre OR OLD.type IS NOT NEW.type OR OLD.sous_type IS NOT NEW.sous_type OR OLD.parent_id IS NOT NEW.parent_id OR OLD.charge IS NOT NEW.charge OR OLD.cle IS NOT NEW.cle OR OLD.illustration_fichier_id IS NOT NEW.illustration_fichier_id OR OLD.illustration_fichier IS NOT NEW.illustration_fichier OR OLD.illustration_type IS NOT NEW.illustration_type OR OLD.illustration_taille IS NOT NEW.illustration_taille OR OLD.illustration_outil IS NOT NEW.illustration_outil OR OLD.illustration_ref IS NOT NEW.illustration_ref)
  BEGIN
    INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant)
    SELECT f.univers_id, f.id, f.cle, f.titre, 'entete', NULL, 'modifiee', c.compte_id, c.jeton_id, COALESCE(c.origine, 'inconnu'), c.lot_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), json_object('titre', OLD.titre, 'type', OLD.type, 'sous_type', OLD.sous_type, 'parent_id', OLD.parent_id, 'charge', json(OLD.charge), 'cle', OLD.cle, 'cree_le', OLD.cree_le, 'illustration_fichier_id', OLD.illustration_fichier_id, 'illustration_outil', OLD.illustration_outil, 'illustration_ref', OLD.illustration_ref, 'alias', json((SELECT json_group_array(alias) FROM (SELECT alias FROM fiche_alias WHERE fiche_id = NEW.id ORDER BY alias))), 'etiquettes', json((SELECT json_group_array(nom) FROM (SELECT e.nom AS nom FROM fiche_etiquettes fe JOIN etiquettes e ON e.id = fe.etiquette_id WHERE fe.fiche_id = NEW.id ORDER BY e.nom))))
      FROM fiches f LEFT JOIN contexte_ecriture c ON c.id = 1
     WHERE f.id = NEW.id;
    UPDATE fiches SET modifie_le = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
  END;
