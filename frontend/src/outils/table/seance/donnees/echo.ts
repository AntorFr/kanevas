// What a gesture of THIS page wrote, told to whoever must act on it once (`port.ts`, `ResultatCommandes`: « the device that
// sent the gesture plays once the orders of these entries »). The access itself plays nothing and replays no order when the
// journal is read again; reading the journal would play a one-shot sound on every device that looks at it.
//
// `accesAvecEcho` is laid once, where the game screen opens its access (`coquille/ecran.tsx`): every part of the screen then
// commands through the same object, and `ecouterGestes` hears each answer. An access without it is simply never heard.
import type { AccesSeance, ResultatCommandes } from './port';

type Oreille = (resultat: ResultatCommandes) => void;
const oreilles = new WeakMap<AccesSeance, Set<Oreille>>();

/** The same access, whose every written gesture is told to those who listen (`ecouterGestes`). A failed gesture tells nothing. */
export function accesAvecEcho(acces: AccesSeance): AccesSeance {
  const aLEcoute = new Set<Oreille>();
  const echo: AccesSeance = {
    ...acces,
    async commander(commandes, options) {
      const resultat = await acces.commander(commandes, options);
      for (const f of [...aLEcoute]) f(resultat);
      return resultat;
    },
  };
  oreilles.set(echo, aLEcoute);
  return echo;
}

/** Hears what each gesture sent through this access wrote. Returns the function that stops; on an access without echo it hears nothing. */
export function ecouterGestes(acces: AccesSeance, surGeste: Oreille): () => void {
  const aLEcoute = oreilles.get(acces);
  if (!aLEcoute) return () => {};
  const oreille: Oreille = (r) => surGeste(r);
  aLEcoute.add(oreille);
  return () => void aLEcoute.delete(oreille);
}
