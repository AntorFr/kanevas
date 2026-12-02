-- Migration 0059 (kanevas-vaisseaux-blindage-registre-migration, number taken at merge, AD-51, AD-blindage-1 (3)): the cost of the
-- reinforced armour (1 Power, 1 Mass, once per design) is now taken by the calculation, as the effect's own. The row of a
-- `blindage_renforce` modification carries 0 and 0, at the system and at the universe level; without this a stored row at 1 / 1
-- would pay twice. Other rows and the catalogue version are untouched (as W-5). Data only: no table, no column.
UPDATE swn_catalogue_modifications SET puissance = 0, masse = 0 WHERE effet = 'blindage_renforce';
