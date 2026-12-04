// The archive's HTTP API, so other people can explore it with curl:
//
//   curl  <url>/timeline
//   curl  <url>/exhibit/higgs
//   curl  -d "id=higgs" <url>/journal        (add to the shared journal)
//   curl  <url>/journal
//   curl  <url>/capsule/2046
//
// Browsers asking for HTML on the same paths get the game instead (React Router
// renders /timeline, /exhibit/:id, /journal and /capsule/:year as pages).
// Every route is also available under /api/… for scripts.
//
// Plain Node (no dependencies): used by the Vite dev/preview server (vite/archiveApi.mjs)
// and by the production server (server/serve.mjs).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TIMELINE = JSON.parse(readFileSync(join(root, 'src/game/data/timeline.json'), 'utf8'));
const JOURNAL_FILE = join(root, 'server/data/journal.json');
const byId = new Map(TIMELINE.map(e => [e.id, e]));

const eraOf = year => (year <= 2005 ? 'Ancient Record' : year <= 2020 ? 'Early Digital Age' : year <= 2026 ? 'The Connected Present' : 'Future Projection');
const yearText = e => e.yearLabel ?? String(e.year);

let journal = [];
try { journal = JSON.parse(readFileSync(JOURNAL_FILE, 'utf8')); } catch { journal = []; }
const saveJournal = () => {
    try { mkdirSync(dirname(JOURNAL_FILE), { recursive: true }); writeFileSync(JOURNAL_FILE, JSON.stringify(journal, null, 2)); } catch { /* read-only disk: keep in memory */ }
};

const summary = e => ({ id: e.id, year: e.year, date: yearText(e), title: e.title, category: e.category, kind: e.kind, rarity: e.rarity ?? 'rare', era: eraOf(e.year), url: `/exhibit/${e.id}` });

const CATEGORIES = [...new Set(TIMELINE.map(e => e.category))];
const shuffled = items => items.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);
function quiz(year) {
    const pool = TIMELINE.filter(e => e.year === year);
    if (!pool.length) return null;
    const event = pool[Math.floor(Math.random() * pool.length)];
    const rival = shuffled(TIMELINE.filter(e => e.year !== event.year))[0];
    if (Math.random() < 0.5) {
        return { question: 'Which came first?', options: shuffled([event.title, rival.title]), reward: 100, hint: 'Answer it on /capsule/' + year + ' in the browser, or inside the museum.' };
    }
    return { question: `Which field of discovery does “${event.title}” belong to?`, options: shuffled([event.category, ...shuffled(CATEGORIES.filter(c => c !== event.category)).slice(0, 3)]), reward: 100, hint: 'Answer it on /capsule/' + year + ' in the browser, or inside the museum.' };
}

function send(res, status, body) {
    const text = JSON.stringify(body, null, 2) + '\n';
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    res.end(text);
}

function readBody(req) {
    return new Promise(resolve => {
        let data = '';
        req.on('data', chunk => { data += chunk; if (data.length > 1e5) req.destroy(); });
        req.on('end', () => {
            const type = String(req.headers['content-type'] || '');
            try {
                if (type.includes('application/json')) return resolve(JSON.parse(data || '{}'));
            } catch { return resolve({}); }
            resolve(Object.fromEntries(new URLSearchParams(data)));
        });
        req.on('error', () => resolve({}));
    });
}

const ROUTES = {
    'GET /timeline': 'Every achievement, 2006 → 2046',
    'GET /exhibit/:id': 'One achievement in full (e.g. /exhibit/higgs)',
    'GET /journal': 'The shared expedition journal',
    'POST /journal': 'Add to the journal: curl -d "id=higgs" <url>/journal  (optional: -d "by=your-name")',
    'GET /capsule/:year': 'Travel to a year (2006–2046): what happened, plus a random challenge',
};

/**
 * Connect-style middleware. Calls next() for anything that is not an API request,
 * including browsers navigating to the same paths (they get the game).
 */
export function archiveApi() {
    return async function handle(req, res, next) {
        const url = new URL(req.url || '/', 'http://archive.local');
        let path = url.pathname.replace(/\/+$/, '') || '/';
        const explicit = path === '/api' || path.startsWith('/api/');
        if (explicit) path = path.slice(4) || '/';
        const wantsHtml = String(req.headers.accept || '').includes('text/html');
        const method = req.method || 'GET';

        if (method === 'OPTIONS' && (explicit || path === '/journal')) {
            res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
            return res.end();
        }
        const isApiPath = path === '/' ? explicit : /^\/(timeline|exhibit\/[^/]+|journal|capsule\/[^/]+)$/.test(path);
        // Browser page loads fall through to the single-page app.
        if (!isApiPath || (!explicit && method === 'GET' && wantsHtml)) return next();

        if (path === '/' && method === 'GET') return send(res, 200, { name: 'The Human Archive API', routes: ROUTES });

        if (path === '/timeline' && method === 'GET') {
            return send(res, 200, { count: TIMELINE.length, span: '2006 → 2046', achievements: TIMELINE.map(summary) });
        }

        const exhibit = path.match(/^\/exhibit\/([^/]+)$/);
        if (exhibit && method === 'GET') {
            const id = decodeURIComponent(exhibit[1]).toLowerCase();
            const e = byId.get(id);
            if (!e) return send(res, 404, { error: `No achievement called "${id}".`, try: TIMELINE.slice(0, 6).map(x => x.id), all: '/timeline' });
            const i = TIMELINE.indexOf(e);
            return send(res, 200, {
                ...summary(e), description: e.description, significance: e.detail, source: e.source ?? null,
                previous: TIMELINE[i - 1]?.id ?? null, next: TIMELINE[i + 1]?.id ?? null,
                inJournal: journal.some(j => j.id === e.id),
            });
        }

        if (path === '/journal' && method === 'GET') {
            return send(res, 200, { count: journal.length, entries: journal.map(j => ({ ...j, title: byId.get(j.id)?.title, year: byId.get(j.id)?.year })) });
        }
        if (path === '/journal' && method === 'POST') {
            const body = await readBody(req);
            const id = String(body.id || '').trim().toLowerCase();
            const e = byId.get(id);
            if (!e) return send(res, 400, { error: id ? `Unknown achievement "${id}".` : 'Send an id, e.g. curl -d "id=higgs" <url>/journal', all: '/timeline' });
            const by = String(body.by || 'remote traveller').slice(0, 40);
            const existing = journal.find(j => j.id === id);
            if (existing) return send(res, 200, { ok: true, message: `“${e.title}” is already in the journal.`, entry: existing });
            const entry = { id, by, at: Date.now() };
            journal.push(entry); saveJournal();
            return send(res, 201, { ok: true, message: `“${e.title}” (${yearText(e)}) was added to the expedition journal.`, entry });
        }

        const capsule = path.match(/^\/capsule\/([^/]+)$/);
        if (capsule && method === 'GET') {
            const year = Number(capsule[1]);
            if (!Number.isInteger(year) || year < 2006 || year > 2046) return send(res, 400, { error: 'The capsule only travels between 2006 and 2046.' });
            const here = TIMELINE.filter(e => e.year === year);
            const nearest = here.length ? [] : [...TIMELINE].sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year)).slice(0, 2);
            return send(res, 200, {
                year, era: eraOf(year),
                status: here.length ? `Capsule landed in ${year}.` : `Nothing recorded in ${year}. Nearest records shown.`,
                achievements: here.map(summary), nearest: nearest.map(summary),
                challenge: quiz(here.length ? year : nearest[0]?.year),
                ...(year === 2046 ? { toBeContinued: 'A signal from another dimension has reached the archive. Chapter II · The Multiverse… to be continued.' } : {}),
            });
        }

        return send(res, 405, { error: `${method} is not supported on ${path}.`, routes: ROUTES });
    };
}
