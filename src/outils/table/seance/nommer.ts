/**
 * The apostrophe a key or the name of a file cannot hold: « l alarme » reads « l’alarme ». Only where the letter alone can be
 * nothing else: before a vowel or an h, and never the letters a plan or a deck is named with (« pont c est »).
 */
const elider = (mots: string): string => mots.replace(/(^|\s)(l|d|j|n|s|qu|jusqu|lorsqu|puisqu|aujourd) (?=[aeiouyhàâæéèêëîïôœùûü])/gi, '$1$2’');
const enTitre = (s: string): string => { const mots = elider(s.replace(/[-_]+/g, ' ').trim()); return mots.charAt(0).toUpperCase() + mots.slice(1); };

const sansExtension = (nom: string): string => nom.replace(/\.(png|jpe?g|webp|gif|avif|svg|mp3|ogg|opus|wav|m4a|flac)$/i, '').trim();

/** A key made readable, for what the preparation names by its key alone: `ambiance-du-quai`, « Ambiance du quai ». */
export const nomDeCle = (cle: string): string => { const nom = sansExtension(cle); return enTitre(nom.slice(nom.lastIndexOf('.') + 1)) || cle; };

/**
 * The name of a file as a title, for a picture or a sound nothing else names: « relais-kestrel.png » reads « Relais kestrel ».
 * A name with spaces was written by somebody: it only loses its extension.
 */
export function titreDeFichier(nom: string): string {
  const sans = sansExtension(nom);
  if (sans === '') return nom;
  if (/\s/.test(sans)) return sans;
  return enTitre(sans) || sans;
}

/** « du Colibri », « de La Mante », « des Vigies », « d’Ilse » : a name after « de », its article contracted. */
export const deNom = (nom: string): string => {
  if (/^Le /.test(nom)) return `du ${nom.slice(3)}`;
  if (/^Les /.test(nom)) return `des ${nom.slice(4)}`;
  return /^[aeiouàâéèêëîïôöùûü]/i.test(nom) ? `d’${nom}` : `de ${nom}`;
};
/** « au Colibri », « à La Mante », « aux Vigies » : a name after « à ». */
export const aNom = (nom: string): string => (/^Le /.test(nom) ? `au ${nom.slice(3)}` : /^Les /.test(nom) ? `aux ${nom.slice(4)}` : `à ${nom}`);
