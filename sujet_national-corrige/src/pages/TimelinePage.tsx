import { Link } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { ERAS, eraOf, RARITY, rarityOf } from '../game/achievements/eras';
import { useProgress } from '../game/state/progress';
import { CurlTip, RouteShell } from './RouteShell';

/** /timeline — every achievement from 2006 to 2046, grouped by era. */
export function TimelinePage() {
    const { discovered } = useProgress();
    const found = Object.keys(discovered).length;
    return (
        <RouteShell route="/timeline" title="Timeline">
            <section className="profile-card route-hero">
                <span className="profile-label">THE LIVING TIMELINE</span>
                <h1>2006 → 2046</h1>
                <p>{found} of {TIMELINE_EVENTS.length} achievements recovered. Undiscovered records stay sealed until you find them in the museum.</p>
                <CurlTip command="curl <url>/timeline" />
            </section>
            {ERAS.filter(era => TIMELINE_EVENTS.some(e => eraOf(e).id === era.id)).map(era => (
                <section key={era.id} className={`profile-card timeline-era era-${era.id}`}>
                    <h2>{era.name}</h2>
                    <ol className="timeline-list">
                        {TIMELINE_EVENTS.filter(e => eraOf(e).id === era.id).map(e => {
                            const open = Boolean(discovered[e.id]);
                            const r = RARITY[rarityOf(e)];
                            return (
                                <li key={e.id} className={`era-${era.id} ${open ? 'is-found' : 'is-locked'}`}>
                                    <span className="timeline-year">{yearText(e)}</span>
                                    <Link to={`/exhibit/${e.id}`} className="timeline-title">{open ? e.title : 'Sealed record'}<small>{e.category}{e.kind === 'imagined' ? ' · imagined future' : ''}</small></Link>
                                    <span className="log-rarity" title={r.label}>{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < r.pips ? 'on' : ''} />)}</span>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            ))}
        </RouteShell>
    );
}
