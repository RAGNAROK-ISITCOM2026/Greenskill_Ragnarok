import type { TimelineEvent } from '../data/timelineEvents';

/**
 * Historical eras drive how an achievement looks, reveals itself and sounds.
 * To add a period (e.g. an "industrial" era for 1800–2005), add an entry here with
 * its year range and pick one of the existing render styles, or add a new one.
 */
export type EraId = 'ancient' | 'digital' | 'modern' | 'future';

export interface Era {
    id: EraId;
    name: string;
    /** Inclusive year range. */
    from: number;
    to: number;
    /** Short line shown on cards, e.g. "Preserved artifact". */
    material: string;
    /** Seconds the in-world reveal animation takes. */
    revealSeconds: number;
    /** Index used by the 3D reveal shader (keep in sync with displays.ts). */
    shaderMode: 0 | 1 | 2 | 3;
    /** Canvas colours for the in-world displays. */
    palette: { ink: string; accent: string; muted: string; glow: string; pool: string };
}

export const ERAS: Era[] = [
    {
        id: 'ancient', name: 'Ancient Record', from: -100000, to: 2005, material: 'Preserved artifact',
        revealSeconds: 2.4, shaderMode: 0,
        palette: { ink: '#3a2613', accent: '#8a5a22', muted: '#6f5638', glow: '#ffcf8a', pool: '#ffc98a' },
    },
    {
        id: 'digital', name: 'Early Digital Age', from: 2006, to: 2020, material: 'Archived terminal record',
        revealSeconds: 1.1, shaderMode: 1,
        palette: { ink: '#9dffc4', accent: '#ffcf5a', muted: '#4f9a72', glow: '#5dff9e', pool: '#7dffb0' },
    },
    {
        id: 'modern', name: 'The Connected Present', from: 2021, to: 2026, material: 'Glass data panel',
        revealSeconds: 1.4, shaderMode: 2,
        palette: { ink: '#f4f7ff', accent: '#8fd8ff', muted: '#9aa6c8', glow: '#bfe6ff', pool: '#cfe8ff' },
    },
    {
        id: 'future', name: 'Future Projection', from: 2027, to: 100000, material: 'Holographic transmission',
        revealSeconds: 1.8, shaderMode: 3,
        palette: { ink: '#d8fbff', accent: '#62e3ff', muted: '#5fa9c4', glow: '#62e3ff', pool: '#62e3ff' },
    },
];

export function eraOf(event: Pick<TimelineEvent, 'year'>): Era {
    return ERAS.find(e => event.year >= e.from && event.year <= e.to) ?? ERAS[ERAS.length - 1];
}

export const eraRange = (era: Era) =>
    era.from < -1000 ? `Before ${era.to + 1}` : era.to > 9999 ? `${era.from} and beyond` : `${era.from}–${era.to}`;

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export const RARITY: Record<Rarity, { label: string; pips: number; note: string }> = {
    common: { label: 'Common', pips: 1, note: 'A notable step' },
    rare: { label: 'Rare', pips: 2, note: 'A significant advance' },
    epic: { label: 'Epic', pips: 3, note: 'Changed its field' },
    legendary: { label: 'Legendary', pips: 4, note: 'Changed how humanity lives' },
};

export const rarityOf = (event: TimelineEvent): Rarity => event.rarity ?? 'rare';
