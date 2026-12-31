-- Migration 0072 (kanevas-tableau-liens-reprise, AD-tableau-liens-2, AD-51): the links written in tables saved
-- before AD-tableau-liens-1 have no `liens` row. Every section whose text holds a `[[` and a `|` is read as a save
-- would read it (services/liens.ts, `remplacerLiens`): `liens_du_texte`, registered by `openDb`, gives the links; a
-- target is a sheet of the section's universe, by id or by current key; an unknown key waits. Only a section where
-- a link is read AND whose rows differ is rewritten: rows already right stay, ids included.
-- `liens` only: no text, version, date or history line moves.

CREATE TEMP TABLE liens_repris AS
SELECT section_id, rang, fiche_id AS cible_fiche_id, CASE WHEN fiche_id IS NULL THEN cle END AS cible_cle,
       texte, mj AS dans_bloc_mj
  FROM (
    SELECT s.id AS section_id,
           j.key AS rang,
           j.value ->> 'cle' AS cle,
           j.value ->> 'texte' AS texte,
           j.value ->> 'mj' AS mj,
           CASE WHEN j.value ->> 'id' IS NOT NULL
                THEN (SELECT c.id FROM fiches c WHERE c.id = j.value ->> 'id' AND c.univers_id = f.univers_id)
                ELSE (SELECT c.id FROM fiches c WHERE c.univers_id = f.univers_id AND c.cle = j.value ->> 'cle')
           END AS fiche_id
      FROM sections s
      JOIN fiches f ON f.id = s.fiche_id
      JOIN json_each(liens_du_texte(s.contenu)) j
     WHERE instr(s.contenu, '[[') > 0 AND instr(s.contenu, '|') > 0
  );

-- The sections whose rows are not, one for one, those of their text (EXCEPT holds two NULLs equal).
CREATE TEMP TABLE sections_reprises AS
WITH voulues AS (
  SELECT section_id, cible_fiche_id, cible_cle, texte, dans_bloc_mj, COUNT(*) AS n
    FROM liens_repris GROUP BY 1, 2, 3, 4, 5
), presentes AS (
  SELECT section_id, cible_fiche_id, cible_cle, texte, dans_bloc_mj, COUNT(*) AS n
    FROM liens WHERE section_id IN (SELECT section_id FROM liens_repris) GROUP BY 1, 2, 3, 4, 5
)
SELECT section_id FROM (SELECT * FROM voulues EXCEPT SELECT * FROM presentes)
UNION
SELECT section_id FROM (SELECT * FROM presentes EXCEPT SELECT * FROM voulues);

DELETE FROM liens WHERE section_id IN (SELECT section_id FROM sections_reprises);

INSERT INTO liens (section_id, cible_fiche_id, cible_cle, texte, dans_bloc_mj)
SELECT section_id, cible_fiche_id, cible_cle, texte, dans_bloc_mj
  FROM liens_repris
 WHERE section_id IN (SELECT section_id FROM sections_reprises)
 ORDER BY section_id, rang;

DROP TABLE sections_reprises;
DROP TABLE liens_repris;
