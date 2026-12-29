/** « du Colibri », « de La Mante », « des Vigies », « d’Ilse » : a name after « de », its article contracted. */
export const deNom = (nom: string): string => {
  if (/^Le /.test(nom)) return `du ${nom.slice(3)}`;
  if (/^Les /.test(nom)) return `des ${nom.slice(4)}`;
  return /^[aeiouàâéèêëîïôöùûü]/i.test(nom) ? `d’${nom}` : `de ${nom}`;
};
