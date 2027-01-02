/**
 * The one comparison of account names (AD-connexion-9): two logins, pseudos or mails are the same name when this gives
 * the same text. Compatibility forms (NFKC), invisible characters removed, runs of spaces reduced to one, ends trimmed,
 * lowercase. Accents count. Never store the result nor index on it.
 */
export function plierNom(texte: string): string {
  // Invisible characters go before NFKC (they would keep a letter and its accent apart) and after (it can produce some).
  const invisibles = /\p{Default_Ignorable_Code_Point}/gu;
  return texte.replace(invisibles, '').normalize('NFKC').replace(invisibles, '').replace(/\s+/gu, ' ').trim().toLowerCase();
}
