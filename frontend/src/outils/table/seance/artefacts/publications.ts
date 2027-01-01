// What a field of a display may follow in the episodes of the session (session model § 7.7 « Brancher »): the data their modules
// PUBLISH, by name and schema. The names come from the rules of the tools, which the page otherwise loads only to play without a
// connection: here they are asked for when the GM sets a display that has a field to plug, and never before.
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { OUTILS_SEANCE, type OutilSeance } from '../modules';

/** A datum a session module publishes: the module, its name, and its shape as JSON Schema, the language of a manifest. */
export interface Publiee { module: string; donnee: string; schema: Record<string, unknown> }

/** Every datum the modules of these tools publish. A tool without rules on the page publishes nothing here. */
export async function lirePublications(outils: readonly Pick<OutilSeance, 'regles'>[] = OUTILS_SEANCE): Promise<Publiee[]> {
  const regles = await Promise.all(outils.map((o) => o.regles?.()));
  return regles.flatMap((r) => r?.modules() ?? []).flatMap((m) => Object.entries(m.publie ?? {}).map(([donnee, d]) => ({
    module: m.cle, donnee, schema: z.toJSONSchema(d.schema, { unrepresentable: 'any' }) as Record<string, unknown>,
  })));
}

const objet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Whether a published datum has the shape a field takes. It sorts what is OFFERED: the core judges each value against the field, and
 * one that does not fit leaves the last value written. So what this cannot tell is offered.
 */
export function convient(champ: unknown, publie: unknown): boolean {
  if (!objet(champ) || !objet(publie)) return true;
  const valeurs = champ.enum;
  if (Array.isArray(valeurs) && !(Array.isArray(publie.enum) && publie.enum.every((v) => valeurs.includes(v)))) return false;
  if (typeof champ.type !== 'string' || typeof publie.type !== 'string') return true;
  if (champ.type !== publie.type && !(champ.type === 'number' && publie.type === 'integer')) return false;
  if (champ.type === 'array') return convient(champ.items, publie.items);
  if (champ.type !== 'object') return true;
  const [pris, donnes] = [objet(champ.properties) ? champ.properties : {}, objet(publie.properties) ? publie.properties : {}];
  const surs = Array.isArray(publie.required) ? publie.required : [];
  return (!Array.isArray(champ.required) || champ.required.every((c) => surs.includes(c)))
    && Object.entries(donnes).every(([c, s]) => (Object.hasOwn(pris, c) ? convient(pris[c], s) : champ.additionalProperties !== false));
}

let lues: Promise<Publiee[]> | null = null;
const RIEN: readonly Publiee[] = [];
/** The published data, once they are `utiles`; none until they are read, and none when they cannot be: the counters stay. */
export function usePublications(utiles: boolean): readonly Publiee[] {
  const [publiees, setPubliees] = useState(RIEN);
  useEffect(() => {
    if (!utiles) return;
    let la = true;
    lues ??= lirePublications();
    lues.then((p) => { if (la) setPubliees(p); }, () => { lues = null; });
    return () => { la = false; };
  }, [utiles]);
  return publiees;
}
