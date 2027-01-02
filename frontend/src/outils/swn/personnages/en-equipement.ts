import { createContext, type ReactNode } from 'react';

/**
 * The « Équipement » tab of who may equip: the tab only knows it is given something to show, so the reading (E-24, E-46, the
 * print) depends on none of the gestures; with no provider the equipment is read.
 */
export const ContexteEnEquipement = createContext<ReactNode>(null);
