/** Addresses and API of the global sound library (E-33, AD-sons-globale-1): no universe in them. */
export const ID_GLOBAL = 'globale';
export const apiGlobale = '/api/sons';
export const adresseGlobale = (cle: string) => `/sons/${encodeURIComponent(cle)}`;
export const fichierGlobal = (cle: string) => `${apiGlobale}/${encodeURIComponent(cle)}/fichier`;
