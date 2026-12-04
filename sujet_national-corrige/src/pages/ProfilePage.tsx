import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TIMELINE_EVENTS, yearText } from '../game/data/timelineEvents';
import { POINTS, RANKS, useProgress } from '../game/state/progress';
import { eraOf, RARITY, rarityOf } from '../game/achievements/eras';

const minutesSince = (t: number) => Math.max(1, Math.round((Date.now() - t) / 60000));
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** /profile — the traveller's score, rank and discovery log, shown over the paused game. */
export function ProfilePage() {
    const p = useProgress();
    const navigate = useNavigate();
    const found = Object.keys(p.discovered).length;
    const completeCategories = p.categoryProgress.filter(c => c.found === c.total).length;
    const rankIndex = RANKS.findIndex(r => r.title === p.rank.title);
    const floor = RANKS[rankIndex].min;
    const toNext = p.rank.next ? Math.min(100, ((p.score - floor) / (p.rank.next.min - floor)) * 100) : 100;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') navigate('/'); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [navigate]);

    return (
        <div className="profile-page" role="dialog" aria-modal="true" aria-labelledby="profile-title">
            <div className="profile-inner">
                <header className="profile-head">
                    <Link to="/" className="profile-back">← BACK TO THE ARCHIVE</Link>
                    <span className="profile-route">/profile</span>
                </header>

                {!p.traveller ? (
                    <section className="profile-card profile-empty">
                        <h1 id="profile-title">No traveller yet</h1>
                        <p>Unlock your field pass and start exploring the museum to build your score.</p>
                        <Link className="primary-button" to="/"><span>Start the expedition</span><b aria-hidden="true">↗</b></Link>
                    </section>
                ) : (<>
                    <section className="profile-card profile-identity">
                        <div className="profile-avatar" aria-hidden="true">{p.traveller.charAt(0).toUpperCase()}</div>
                        <div className="profile-who">
                            <span className="profile-label">TRAVELLER</span>
                            <h1 id="profile-title">{p.traveller}</h1>
                            <p className="profile-rank">{p.rank.title}</p>
                            <p className="profile-sub">Expedition to {p.destination} · exploring for {minutesSince(p.startedAt)} min</p>
                        </div>
                        <div className="profile-score">
                            <span className="profile-label">TOTAL SCORE</span>
                            <strong>{p.score.toLocaleString()}</strong>
                            <div className="rank-bar"><i style={{ width: `${toNext}%` }} /></div>
                            <small>{p.rank.next ? `${(p.rank.next.min - p.score).toLocaleString()} pts to ${p.rank.next.title}` : 'Highest rank reached'}</small>
                        </div>
                    </section>

                    <section className="profile-stats">
                        <div className="profile-card"><span className="profile-label">DISCOVERED</span><strong>{found}<i>/{TIMELINE_EVENTS.length}</i></strong></div>
                        <div className="profile-card"><span className="profile-label">IN JOURNAL</span><strong>{p.journal.length}</strong></div>
                        <div className="profile-card"><span className="profile-label">CHALLENGES WON</span><strong>{Object.values(p.challenges).filter(c => c.won).length}<i>/{Object.keys(p.challenges).length}</i></strong></div>
                        <div className="profile-card"><span className="profile-label">WINGS COMPLETE</span><strong>{completeCategories}<i>/{p.categoryProgress.length}</i></strong></div>
                    </section>

                    <div className="profile-columns">
                        <section className="profile-card">
                            <h2>Fields of discovery</h2>
                            {p.categoryProgress.map(c => (
                                <div key={c.category} className={`cat-row${c.found === c.total ? ' is-done' : ''}`}>
                                    <div><span>{c.category}</span><b>{c.found}/{c.total}{c.found === c.total ? ` · +${POINTS.categoryComplete}` : ''}</b></div>
                                    <div className="cat-bar"><i style={{ width: `${(c.found / c.total) * 100}%` }} /></div>
                                </div>
                            ))}
                            <h2 className="points-title">How to earn points</h2>
                            <ul className="points-guide">
                                <li><b>+{POINTS.discovery}</b> discover an achievement</li>
                                <li><b>+{POINTS.journal}</b> add it to your journal</li>
                                <li><b>+100–200</b> win a chrono challenge</li>
                                <li><b>+{POINTS.categoryComplete}</b> complete a whole field</li>
                                <li><b>+{POINTS.allComplete}</b> discover all {TIMELINE_EVENTS.length}</li>
                            </ul>
                        </section>

                        <section className="profile-card">
                            <h2>Achievement log</h2>
                            <ol className="achievement-log">
                                {TIMELINE_EVENTS.map(e => {
                                    const at = p.discovered[e.id];
                                    return (
                                        <li key={e.id} className={`era-${eraOf(e).id} ${at ? 'is-found' : 'is-locked'}`}>
                                            <span className="log-year">{yearText(e)}</span>
                                            <div className="log-body">
                                                <strong>{at ? e.title : 'Undiscovered achievement'}</strong>
                                                <span className="log-rarity" title={`${RARITY[rarityOf(e)].label} · ${eraOf(e).name}`}>{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < RARITY[rarityOf(e)].pips ? 'on' : ''} />)}<em>{RARITY[rarityOf(e)].label} · {eraOf(e).name}</em></span>
                                                <small>{at ? `${e.category} · found at ${clock(at)}${p.journal.includes(e.id) ? ' · in journal' : ''}` : `${e.category} · walk the galleries to find it`}</small>
                                            </div>
                                            <span className="log-points">{at ? `+${POINTS.discovery}` : '🔒'}</span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    </div>
                </>)}
            </div>
        </div>
    );
}
