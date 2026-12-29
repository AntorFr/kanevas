/**
 * The name of a file as a title, for a picture or a sound nothing else names: « relais-kestrel.png » reads « Relais kestrel ».
 * A name with spaces was written by somebody: it only loses its extension.
 */
export function titreDeFichier(nom: string): string {
  const sans = nom.replace(/\.(png|jpe?g|webp|gif|avif|svg|mp3|ogg|opus|wav|m4a|flac)$/i, '').trim();
  if (sans === '') return nom;
  if (/\s/.test(sans)) return sans;
  const mots = sans.replace(/[-_]+/g, ' ').trim();
  return mots === '' ? sans : mots.charAt(0).toUpperCase() + mots.slice(1);
}
