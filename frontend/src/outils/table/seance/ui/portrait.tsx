import type { CSSProperties } from 'react';

/** The first letters of a name, without its small words (« Gardes du relais » : GR): what a portrait shows when there is no picture. */
export function initiales(nom: string): string {
  const mots = nom.replace(/['’]/g, ' ').split(/[\s-]+/).filter(Boolean);
  const pleins = mots.filter((m) => !/^([ld]|les?|la|une?|du|des?|et|à|aux?)$/i.test(m));
  return (pleins.length ? pleins : mots).slice(0, 2).map((m) => m[0]!.toUpperCase()).join('') || '?';
}

const LARGEURS = { s: 40, m: 72, l: 128, xl: 176 } as const;

/**
 * A portrait, four by five, never round. `tour`: a ring, it is their turn (or the one we are looking at). `montre`: the players see it.
 * `eteint`: out of the fight. The frame that says the side is `Camp`, around it.
 */
export function Portrait({ nom, src, taille = 'm', tour, montre, eteint, cadrage, dit }: {
  nom: string;
  src?: string | null;
  /** 40, 72, 128, 176, or a width in pixels; `plein` fills the box it is put in, whatever its shape (a head of the order, a ship). */
  taille?: keyof typeof LARGEURS | number | 'plein';
  tour?: boolean;
  montre?: boolean;
  eteint?: boolean;
  /** Where the face is, from the top, in percent. */
  cadrage?: number;
  /** Accessible name, when the name is not written beside it. */
  dit?: string;
}) {
  const largeur = taille === 'plein' ? undefined : typeof taille === 'number' ? taille : LARGEURS[taille];
  const classes = ['ts-portrait', largeur === undefined ? 'ts-plein' : largeur >= 100 && 'ts-grand', tour && 'ts-tour', montre && 'ts-montre', eteint && 'ts-eteint'].filter(Boolean).join(' ');
  const style = { ...(largeur === undefined ? {} : { width: largeur }), ...(cadrage === undefined ? {} : { '--ts-cadrage': `${cadrage}%` }) } as CSSProperties;
  return (
    <span className={classes} {...(Object.keys(style).length ? { style } : {})} {...(dit ? { role: 'img', 'aria-label': dit } : {})}>
      {src ? <img src={src} alt="" /> : <span className="ts-initiales" aria-hidden="true">{initiales(nom)}</span>}
    </span>
  );
}
