import { Link, useNavigate, useParams } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { AchievementCard } from '../game/achievements/AchievementCard';
import { eraOf } from '../game/achievements/eras';
import { useProgress } from '../game/state/progress';
import { CurlTip, RouteShell } from './RouteShell';

const wingOf = (index: number) => (index < 8 ? 'the Digital Dawn gallery (first room)' : index < 16 ? 'the Intelligence Age gallery (second room)' : 'the Futures wing (last room)');

/** /exhibit/:id — one achievement. Discovered ones open their era card; others stay sealed. */
export function ExhibitPage() {
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const { discovered, journal, addToJournal } = useProgress();
    const index = TIMELINE_EVENTS.findIndex(e => e.id === id.toLowerCase());
    const event = TIMELINE_EVENTS[index];

    if (event && discovered[event.id]) {
        return (
            <div className="route-card-stage">
                <AchievementCard event={event} mode="view" inJournal={journal.includes(event.id)} onJournal={() => addToJournal(event.id)} onClose={() => navigate('/')} />
                <div className="route-card-links">
                    {TIMELINE_EVENTS[index - 1] && <Link to={`/exhibit/${TIMELINE_EVENTS[index - 1].id}`}>← {yearText(TIMELINE_EVENTS[index - 1])}</Link>}
                    <Link to="/timeline">Timeline</Link>
                    {TIMELINE_EVENTS[index + 1] && <Link to={`/exhibit/${TIMELINE_EVENTS[index + 1].id}`}>{yearText(TIMELINE_EVENTS[index + 1])} →</Link>}
                </div>
            </div>
        );
    }

    return (
        <RouteShell route={`/exhibit/${id}`} title="Exhibit">
            <section className="profile-card route-hero">
                {event ? <>
                    <span className="profile-label">SEALED RECORD · {eraOf(event).name.toUpperCase()}</span>
                    <h1>{yearText(event)} · ???</h1>
                    <p>This {event.category.toLowerCase()} achievement has not been discovered yet. You will find it in {wingOf(index)}.</p>
                    <CurlTip command={`curl <url>/exhibit/${event.id}`} />
                </> : <>
                    <span className="profile-label">NOT IN THE ARCHIVE</span>
                    <h1>No exhibit called “{id}”</h1>
                    <p>Try <Link to="/exhibit/higgs">/exhibit/higgs</Link> or browse the <Link to="/timeline">timeline</Link>.</p>
                </>}
            </section>
        </RouteShell>
    );
}
