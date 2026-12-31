-- Migration 0073 (kanevas-personnage-import-portrait, number taken at merge, AD-51; AD-import-portrait-1): what the last import
-- laid down as a character's portrait and linked sheet, to tell a choice of the screen from the script's own. Never written by
-- a screen gesture. Null on every existing row; the history's triggers do not watch these columns.

ALTER TABLE swn_personnages ADD COLUMN portrait_import INTEGER REFERENCES fichiers (id) ON DELETE SET NULL;
ALTER TABLE swn_personnages ADD COLUMN fiche_import INTEGER REFERENCES fiches (id) ON DELETE SET NULL;
