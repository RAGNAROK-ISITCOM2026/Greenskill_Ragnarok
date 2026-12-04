import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, TIMELINE_EVENTS, type Category } from '../data/timelineEvents';
import type { ChallengeResult } from '../achievements/challenges';

/** Points awarded by the archive. */
export const POINTS = { discovery: 100, journal: 25, categoryComplete: 250, allComplete: 1000 } as const;

export const RANKS = [
    { min: 0, title: 'Cadet Traveller' },
    { min: 600, title: 'Field Archivist' },
    { min: 1600, title: 'Time Cartographer' },
    { min: 3000, title: 'Chrono Curator' },
    { min: 4800, title: 'Keeper of the Archive' },
    { min: 6500, title: 'Walker Between Worlds' },
];

type Progress = {
    traveller: string;
    destination: number;
    /** Exhibit id → time it was first discovered (ms). */
    discovered: Record<string, number>;
    journal: string[];
    startedAt: number;
    /** Challenge id → outcome. */
    challenges: Record<string, ChallengeResult>;
};

type ProgressApi = Progress & {
    score: number;
    rank: { title: string; next?: { title: string; min: number } };
    categoryProgress: { category: Category; found: number; total: number }[];
    setTraveller: (name: string) => void;
    setDestination: (year: number) => void;
    /** Marks an exhibit as discovered. Returns the points gained (0 if already known). */
    discover: (id: string) => number;
    addToJournal: (id: string) => void;
    recordChallenge: (id: string, won: boolean, points: number) => void;
    /** Latest journal entry that arrived from someone else (e.g. a friend using curl). */
    remoteNote: { id: string; by: string; at: number } | null;
    reset: () => void;
};

const KEY = 'chronicle-progress';
const empty = (): Progress => ({ traveller: '', destination: 2046, discovered: {}, journal: [], startedAt: Date.now(), challenges: {} });

const load = (): Progress => {
    try {
        const raw = sessionStorage.getItem(KEY);
        if (raw) return { ...empty(), ...JSON.parse(raw) };
    } catch { /* storage unavailable: start fresh */ }
    return empty();
};

const categoryOf = (id: string) => TIMELINE_EVENTS.find(e => e.id === id)?.category;
const totalIn = (category: Category) => TIMELINE_EVENTS.filter(e => e.category === category).length;

export function computeScore(discovered: Record<string, number>, journal: string[], challenges: Record<string, ChallengeResult> = {}) {
    const ids = Object.keys(discovered);
    let score = ids.length * POINTS.discovery + journal.length * POINTS.journal;
    for (const c of Object.values(challenges)) if (c.won) score += c.points;
    for (const category of CATEGORIES) {
        if (ids.filter(id => categoryOf(id) === category).length === totalIn(category)) score += POINTS.categoryComplete;
    }
    if (ids.length === TIMELINE_EVENTS.length) score += POINTS.allComplete;
    return score;
}

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<Progress>(load);

    useEffect(() => {
        try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
    }, [state]);

    // A ref lets discover() report the points synchronously, before React re-renders.
    const latest = useRef(state);
    latest.current = state;

    // The journal is shared with the server (server/api.mjs), so friends can add to it with
    // curl -d "id=higgs" <url>/journal. Poll for their entries; quietly skip if there is no API.
    const [remoteNote, setRemoteNote] = useState<ProgressApi['remoteNote']>(null);
    useEffect(() => {
        let alive = true;
        const poll = async () => {
            try {
                const res = await fetch('/api/journal', { headers: { Accept: 'application/json' } });
                if (!res.ok) return;
                const data = await res.json() as { entries?: { id: string; by: string; at: number }[] };
                const s = latest.current;
                const fresh = (data.entries ?? []).filter(e => e.at >= s.startedAt && !s.journal.includes(e.id) && TIMELINE_EVENTS.some(t => t.id === e.id));
                if (!alive || !s.traveller || !fresh.length) return;
                setState(cur => ({ ...cur, journal: [...cur.journal, ...fresh.map(e => e.id).filter(id => !cur.journal.includes(id))] }));
                setRemoteNote(fresh[fresh.length - 1]);
            } catch { /* static hosting: no API */ }
        };
        const timer = window.setInterval(poll, 5000); void poll();
        return () => { alive = false; window.clearInterval(timer); };
    }, []);

    const discover = useCallback((id: string) => {
        const current = latest.current;
        if (current.discovered[id]) return 0;
        const updated = { ...current, discovered: { ...current.discovered, [id]: Date.now() } };
        latest.current = updated;
        setState(s => (s.discovered[id] ? s : { ...s, discovered: { ...s.discovered, [id]: updated.discovered[id] } }));
        return computeScore(updated.discovered, current.journal, current.challenges) - computeScore(current.discovered, current.journal, current.challenges);
    }, []);

    const api = useMemo<ProgressApi>(() => {
        const score = computeScore(state.discovered, state.journal, state.challenges);
        const index = RANKS.reduce((best, r, i) => (score >= r.min ? i : best), 0);
        return {
            ...state,
            score,
            rank: { title: RANKS[index].title, next: RANKS[index + 1] },
            categoryProgress: CATEGORIES.map(category => ({
                category,
                total: totalIn(category),
                found: Object.keys(state.discovered).filter(id => categoryOf(id) === category).length,
            })),
            setTraveller: traveller => setState(s => ({ ...s, traveller })),
            setDestination: destination => setState(s => ({ ...s, destination })),
            discover,
            addToJournal: id => {
                setState(s => (s.journal.includes(id) ? s : { ...s, journal: [...s.journal, id] }));
                void fetch('/api/journal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, by: state.traveller || 'traveller' }) }).catch(() => undefined);
            },
            remoteNote,
            recordChallenge: (id, won, points) => setState(s => (s.challenges[id] ? s : { ...s, challenges: { ...s.challenges, [id]: { won, points, at: Date.now() } } })),
            reset: () => setState(empty()),
        };
    }, [state, discover, remoteNote]);

    return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
    const ctx = useContext(ProgressContext);
    if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
    return ctx;
}
