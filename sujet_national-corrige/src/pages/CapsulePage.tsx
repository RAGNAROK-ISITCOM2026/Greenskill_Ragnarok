import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { capsuleQuestion } from '../game/achievements/challenges';
import { eraOf } from '../game/achievements/eras';
import { useProgress } from '../game/state/progress';
import { CurlTip, RouteShell } from './RouteShell';

/** /capsule/:year — tune the capsule to a year: what happened there, and a quick challenge. */
export function CapsulePage() {
    const { year: raw = '' } = useParams();
    const year = Number(raw);
    const { discovered, challenges, recordChallenge, setDestination, destination } = useProgress();
    const valid = Number.isInteger(year) && year >= 2006 && year <= 2046;
    const here = TIMELINE_EVENTS.filter(e => e.year === year);
    const nearest = here.length ? here : [...TIMELINE_EVENTS].sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year)).slice(0, 2);
    const question = useMemo(() => (valid ? capsuleQuestion(nearest[0]?.year ?? year) : null), [valid, year]); // eslint-disable-line react-hooks/exhaustive-deps
    const qid = `capsule:${year}`;
    const [picked, setPicked] = useState<string | null>(null);
    const done = challenges[qid];

    if (!valid) return <RouteShell route={`/capsule/${raw}`} title="Capsule"><section className="profile-card route-hero"><span className="profile-label">OUT OF RANGE</span><h1>The capsule only travels between 2006 and 2046.</h1><p>Try <Link to="/capsule/2012">/capsule/2012</Link> or <Link to="/capsule/2046">/capsule/2046</Link>.</p></section></RouteShell>;

    const era = eraOf({ ...TIMELINE_EVENTS[0], year });
    return (
        <RouteShell route={`/capsule/${year}`} title={`Capsule ${year}`}>
            <section className={`profile-card route-hero capsule-hero era-${era.id}`}>
                <span className="profile-label">CHRONOCAPSULE · {era.name.toUpperCase()}</span>
                <h1>{year}</h1>
                <p>{here.length ? `${here.length} record${here.length > 1 ? 's' : ''} found in ${year}.` : `Nothing was recorded in ${year}. The nearest records:`}</p>
                <div className="capsule-actions">
                    <button className="primary-button" disabled={destination === year} onClick={() => setDestination(year)}><span>{destination === year ? `Destination set to ${year}` : `Set destination to ${year}`}</span><b aria-hidden="true">↗</b></button>
                </div>
                <CurlTip command={`curl <url>/capsule/${year}`} />
            </section>
            <div className="profile-columns">
                <section className="profile-card">
                    <h2>Records</h2>
                    <ol className="achievement-log">
                        {nearest.map(e => <li key={e.id} className={discovered[e.id] ? 'is-found' : 'is-locked'}><span className="log-year">{yearText(e)}</span><div className="log-body"><Link to={`/exhibit/${e.id}`}><strong>{discovered[e.id] ? e.title : 'Sealed record'}</strong></Link><small>{e.category}</small></div><span className="log-points">{discovered[e.id] ? '✓' : '🔒'}</span></li>)}
                    </ol>
                </section>
                {question && <section className="profile-card capsule-quiz">
                    <h2>Capsule challenge · +{question.points}</h2>
                    {done ? <p className="route-empty">{done.won ? `Solved: +${done.points} points.` : 'Not quite this time. Try another capsule year.'}</p> : <>
                        <p>{question.prompt}</p>
                        <div className="challenge-options">
                            {question.options.map(o => <button key={o} disabled={!!picked} className={picked ? (o === question.answer ? 'is-right' : o === picked ? 'is-wrong' : '') : ''}
                                onClick={() => { setPicked(o); recordChallenge(qid, o === question.answer, question.points); }}>{o}</button>)}
                        </div>
                    </>}
                </section>}
            </div>
            {year === 2046 && <section className="profile-card capsule-tbc">
                <p className="finale-year">SIGNAL FROM ANOTHER DIMENSION</p>
                <h2>The archive’s portal points beyond our universe.</h2>
                <p className="tbc">TO BE CONTINUED</p>
                <small>Chapter II · The Multiverse</small>
            </section>}
        </RouteShell>
    );
}
