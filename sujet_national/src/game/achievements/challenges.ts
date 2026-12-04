import { CATEGORIES, TIMELINE_EVENTS, yearText, type Category, type TimelineEvent } from '../data/timelineEvents';

/**
 * Random "chrono challenges" that pop up after some discoveries.
 * Which achievements carry a challenge is decided per expedition (seeded by its start time),
 * so every run is different but reloading the page does not reroll it.
 */
export type QuizChallenge = {
    id: string; kind: 'year' | 'first' | 'field'; eventId: string;
    prompt: string; options: string[]; answer: string; points: number;
};
export type HuntChallenge = {
    id: string; kind: 'hunt'; eventId: string;
    prompt: string; category: Category; seconds: number; points: number;
};
export type Challenge = QuizChallenge | HuntChallenge;
export type ChallengeResult = { won: boolean; points: number; at: number };

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const shuffle = <T,>(items: T[], r: () => number) => { const a = [...items]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Never challenge the finale: 2046 ends the chapter instead. */
const FINALE_ID = 'another-dimension';

function quiz(event: TimelineEvent, r: () => number): QuizChallenge {
    const others = TIMELINE_EVENTS.filter(e => e.id !== event.id);
    const pick = Math.floor(r() * 3);
    if (pick === 0) {
        const answer = yearText(event);
        const decoys = shuffle([...new Set(others.map(yearText))].filter(y => y !== answer), r).slice(0, 3);
        return { id: `${event.id}:year`, kind: 'year', eventId: event.id, prompt: `In which year does “${event.title}” belong?`, options: shuffle([answer, ...decoys], r), answer, points: 150 };
    }
    if (pick === 1) {
        const rival = shuffle(others.filter(e => e.year !== event.year), r)[0];
        const answer = event.year < rival.year ? event.title : rival.title;
        return { id: `${event.id}:first`, kind: 'first', eventId: event.id, prompt: 'Which came first?', options: shuffle([event.title, rival.title], r), answer, points: 100 };
    }
    const decoys = shuffle(CATEGORIES.filter(c => c !== event.category), r).slice(0, 3);
    return { id: `${event.id}:field`, kind: 'field', eventId: event.id, prompt: `Which field of discovery does “${event.title}” belong to?`, options: shuffle([event.category, ...decoys], r), answer: event.category, points: 100 };
}

/**
 * Rolls the challenge (if any) that follows the discovery of `event`.
 * `discovered` must already include `event`.
 */
export function rollChallenge(event: TimelineEvent, seed: number, discovered: Record<string, number>, done: Record<string, ChallengeResult>): Challenge | null {
    if (event.id === FINALE_ID) return null;
    const r = rng(seed ^ hash(event.id));
    const doneCount = Object.keys(done).length;
    const found = Object.keys(discovered).length;
    // Roughly 40% of discoveries, and always one by the third discovery.
    const lucky = r() < 0.4 || (doneCount === 0 && found >= 3);
    if (!lucky) return null;
    // A third of challenges are timed hunts, when there is something left to hunt.
    if (r() < 0.33) {
        const open = TIMELINE_EVENTS.filter(e => !discovered[e.id] && e.id !== FINALE_ID);
        if (open.length) {
            const category = shuffle(open, r)[0].category;
            const id = `${event.id}:hunt`;
            if (!done[id]) return { id, kind: 'hunt', eventId: event.id, category, seconds: 90, points: 200, prompt: `Temporal rift! Discover any ${category.toLowerCase()} achievement within 90 seconds.` };
        }
    }
    const q = quiz(event, r);
    return done[q.id] ? null : q;
}

/** A one-off random question about any year, used by the /capsule/:year route. */
export function capsuleQuestion(year: number, seed = Date.now()): QuizChallenge | null {
    const pool = TIMELINE_EVENTS.filter(e => e.year === year);
    const event = pool.length ? pool[Math.floor(rng(seed)() * pool.length)] : null;
    if (!event) return null;
    // The capsule already names the year, so ask something else.
    for (let i = 1; i < 12; i++) { const q = quiz(event, rng(seed + i)); if (q.kind !== 'year') return q; }
    return null;
}
