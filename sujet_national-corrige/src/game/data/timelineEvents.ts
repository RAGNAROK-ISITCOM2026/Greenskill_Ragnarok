import timeline from './timeline.json';

export type Category = 'TECHNOLOGY & AI' | 'MEDICINE & BIOTECH' | 'SPACE & ASTRONOMY' | 'PHYSICS' | 'FUTURES';

export interface TimelineEvent {
    id: string;
    year: number;
    /** Shown instead of `year` when an achievement spans several years. */
    yearLabel?: string;
    title: string;
    category: Category;
    description: string;
    detail: string;
    kind: 'documented' | 'imagined';
    /** How important the achievement is; drives its rarity badge. Defaults to 'rare'. */
    rarity?: 'common' | 'rare' | 'epic' | 'legendary';
    source?: string;
}

export const CATEGORIES: Category[] = ['TECHNOLOGY & AI', 'MEDICINE & BIOTECH', 'SPACE & ASTRONOMY', 'PHYSICS', 'FUTURES'];

/**
 * Major technological and scientific achievements 2006–2026, then the imagined
 * chapters 2026–2046. Order = walking order in the museum.
 * The data lives in timeline.json so the curl API (server/api.mjs) serves the same list.
 */
export const TIMELINE_EVENTS = timeline as TimelineEvent[];

export const yearText = (event: TimelineEvent) => event.yearLabel ?? String(event.year);
