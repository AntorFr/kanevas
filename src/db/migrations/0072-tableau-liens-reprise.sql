-- Migration 0072 (kanevas-tableau-liens-reprise, AD-tableau-liens-2, AD-51): the links written in tables saved
-- before AD-tableau-liens-1 have no `liens` row. The rows of every section whose text holds a `[[` and a `|` are
-- recomputed as a save would (services/liens.ts, `remplacerLiens`): `liens_du_texte`, registered by `openDb`,
-- reads the text; a target is a sheet of the section's universe, by id or by current key; an unknown key waits.
-- `liens` only: no text, version, date or history line moves.

DELETE FROM liens WHERE section_id IN (
  SELECT id FROM sections WHERE instr(contenu, '[[') > 0 AND instr(contenu, '|') > 0
);

INSERT INTO liens (section_id, cible_fiche_id, cible_cle, texte, dans_bloc_mj)
SELECT section_id, fiche_id, CASE WHEN fiche_id IS NULL THEN cle END, texte, mj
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
  )
 ORDER BY section_id, rang;
