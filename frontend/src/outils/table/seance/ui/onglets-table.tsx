import { Onglets } from '../../../../ui/onglets';

/**
 * Tabs: a light line under the one we are on. The behaviour is `Onglets` of `ui/` (one tab stop, the arrows; `idPanneau` and `idOnglet`
 * name the panels). They take the height of their bar: 56 px by default, `--ts-onglets-haut` for another.
 */
export function OngletsTable<T extends string>({ nom, onglets, actif, onChange, prefixe }: {
  nom: string;
  onglets: readonly { id: T; libelle: string }[];
  actif: T;
  onChange: (id: T) => void;
  prefixe?: string;
}) {
  return <div className="ts-onglets"><Onglets etiquette={nom} onglets={onglets} actif={actif} onChange={onChange} prefixe={prefixe} /></div>;
}
