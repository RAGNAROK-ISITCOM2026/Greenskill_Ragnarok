import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from 'react';
import { IRefPhaserGame, PhaserGame } from './PhaserGame';
import type { CapsuleCabin } from './game/scenes/CapsuleCabin';
import { MuseumExperience } from './game/components/MuseumExperience';
import { NeonCity } from './game/components/NeonCity';
import { ChronoDial } from './game/components/ChronoDial';
import { Link, useLocation } from 'react-router-dom';
import { useProgress } from './game/state/progress';
import { TIMELINE_EVENTS } from './game/data/timelineEvents';

type Phase = 'briefing' | 'access' | 'capsule' | 'in-transit' | 'museum';
const ARCHIVE_TRANSMISSION = '“The past is not behind us. It is a place we can still visit — and the future is waiting to be written.”';

function App() {
    const phaserRef = useRef<IRefPhaserGame | null>(null);
    const [phase, setPhase] = useState<Phase>('briefing');
    const [name, setName] = useState('');
    const [phrase, setPhrase] = useState('');
    const progress = useProgress();
    const { traveller, destination, setTraveller, setDestination } = progress;
    // Any page (/profile, /timeline, /exhibit/…) pauses the museum underneath it.
    const onPage = useLocation().pathname !== '/';
    const [error, setError] = useState('');
    const [transmissionText, setTransmissionText] = useState('');
    // Briefly show journal entries that friends sent through the API.
    const [remote, setRemote] = useState(progress.remoteNote);
    useEffect(() => {
        if (!progress.remoteNote) return;
        setRemote(progress.remoteNote);
        const timer = window.setTimeout(() => setRemote(null), 5000);
        return () => window.clearTimeout(timer);
    }, [progress.remoteNote]);

    useEffect(() => {
        if (phase !== 'access') return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setTransmissionText(ARCHIVE_TRANSMISSION);
            return;
        }
        setTransmissionText('');
        let index = 0;
        const timer = window.setInterval(() => {
            index += 2;
            setTransmissionText(ARCHIVE_TRANSMISSION.slice(0, index));
            if (index >= ARCHIVE_TRANSMISSION.length) window.clearInterval(timer);
        }, 28);
        return () => window.clearInterval(timer);
    }, [phase]);

    const beginBriefing = () => {
        setPhase('access');
        window.setTimeout(() => document.getElementById('traveller-name')?.focus(), 120);
    };

    const submitAccess = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!name.trim() || !phrase.trim()) {
            setError('Both archive fields are required to continue.');
            return;
        }
        const identity = name.trim().replace(/\s+/g, ' ');
        // A different traveller starts with a fresh score.
        if (identity !== traveller) progress.reset();
        setTraveller(identity);
        setError('');
        setPhase('capsule');
        phaserRef.current?.scene?.scene.start('CapsuleCabin');
    };

    const launchCapsule = () => {
        const scene = phaserRef.current?.scene as CapsuleCabin | null;
        scene?.beginTravel(destination);
        setPhase('in-transit');
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.setTimeout(() => {
            phaserRef.current?.scene?.scene.stop();
            setPhase('museum');
        }, reducedMotion ? 120 : 1900);
    };

    const displayYear = phase === 'briefing' || phase === 'access' ? 2046 : phase === 'capsule' ? 2026 : destination;

    return (
        <main className={`mission-shell${phase === 'museum' ? ' is-exploring' : ' is-neon'}`}>
            <div className="game-art" aria-hidden="true"><PhaserGame ref={phaserRef} /></div>
            {(phase === 'briefing' || phase === 'access') && <NeonCity />}
            <div className="grain" aria-hidden="true" />
            <header className="topbar">
                <a className="wordmark" href="#top" aria-label="Chronicle Archive home">
                    <span className="wordmark-seal">C<span>·</span>A</span>
                    <span className="wordmark-copy">CHRONICLE ARCHIVE<small>INSTITUTE FOR LIVING HISTORY</small></span>
                </a>
                <div className="topbar-right">
                    <div className="topbar-status"><i /> ARCHIVE LINK STABLE <span>·</span> {displayYear}</div>
                    <Link className="profile-chip" to="/profile" aria-label="Open your profile"><span>{(traveller || '?').charAt(0).toUpperCase()}</span>{progress.score.toLocaleString()} PTS</Link>
                </div>
            </header>

            <div className="mission-content" id="top">
                {phase === 'briefing' && <section className="briefing panel neon-card" aria-labelledby="main-title">
                    <div className="eyebrow"><span className="eyebrow-line" /> FIELD ACCESS / 01</div>
                    <h1 id="main-title">History is<br /><em>still happening.</em></h1>
                    <p className="intro-copy">Somewhere between what was and what might be, the archive has gone quiet. We need a curious mind to find out why.</p>
                    <div className="mission-meta">
                        <div><span>ASSIGNMENT</span><strong>The Living Timeline</strong></div>
                        <div><span>WINDOW</span><strong>2006 <b>↔</b> 2046</strong></div>
                        <div><span>STATUS</span><strong className="status-open">Awaiting a traveller</strong></div>
                    </div>
                    <button className="primary-button" onClick={beginBriefing}><span>Read your briefing</span><b aria-hidden="true">↗</b></button>
                    <div className="micro-note"><span>⌁</span> A small step across time. Your story starts here.</div>
                </section>}

                {phase === 'access' && <section className="access-card panel neon-card" aria-labelledby="access-title">
                    <div className="eyebrow"><span className="eyebrow-line" /> FIELD BRIEFING / 02</div>
                    <div className="briefing-copy">
                        <p className="transmission-label"><span className="signal-dot" /> INCOMING TRANSMISSION <span>00:04</span></p>
                        <p className="transmission-text" aria-label={ARCHIVE_TRANSMISSION} aria-live="polite">{transmissionText}<span className="typing-cursor" aria-hidden="true">▍</span></p>
                        <p className="transmission-byline">— Curator’s note, recovered from 2046</p>
                    </div>
                    <div className="section-rule"><span>IDENTIFY YOURSELF</span><i /></div>
                    <h2 id="access-title">Who’s joining the expedition?</h2>
                    <p className="form-hint">Your name will travel with you through the archive.</p>
                    <form onSubmit={submitAccess}>
                        <label htmlFor="traveller-name">TRAVELLER NAME</label>
                        <input id="traveller-name" autoComplete="name" maxLength={32} placeholder="What should we call you?" value={name} onChange={e => setName(e.target.value)} />
                        <label htmlFor="access-phrase">ARCHIVE ACCESS PHRASE</label>
                        <input id="access-phrase" type="password" autoComplete="off" maxLength={64} placeholder="A phrase of your choosing" value={phrase} onChange={e => setPhrase(e.target.value)} />
                        {error && <p className="form-error" role="alert">{error}</p>}
                        <button className="primary-button form-submit" type="submit"><span>Unlock my field pass</span><b aria-hidden="true">↗</b></button>
                    </form>
                    <p className="privacy-note"><span>◈</span> Your details stay in this session. No account is created.</p>
                </section>}

                {phase === 'capsule' && <section className="capsule-console panel neon-card" aria-labelledby="capsule-title">
                    <div className="eyebrow"><span className="eyebrow-line" /> CHRONOCAPSULE / READY</div>
                    <div className="capsule-grid">
                        <div>
                            <p className="capsule-welcome">TRAVELLER IDENTIFIED <strong>{traveller}</strong></p>
                            <h2 id="capsule-title">Back in <em>2026.</em></h2>
                            <p className="capsule-copy">The future you glimpsed is already beginning to fade. Set a destination and bring its story back.</p>
                            <div className="coordinate-readout">
                                <span>CURRENT COORDINATE</span><strong>2026 <i>·</i> PARIS</strong><b>CAPSULE SYSTEMS NOMINAL</b>
                            </div>
                        </div>
                        <ChronoDial year={destination} />
                    </div>
                    <div className="destination-head"><label htmlFor="destination-year">SET DESTINATION YEAR</label><output htmlFor="destination-year">{destination}</output></div>
                    <input className="year-slider" id="destination-year" type="range" min="2006" max="2046" step="1" value={destination} style={{ '--range-progress': `${((destination - 2006) / 40) * 100}%` } as CSSProperties} onChange={event => setDestination(Number(event.target.value))} aria-label="Choose a destination year" />
                    <div className="year-marks"><button type="button" onClick={() => setDestination(2006)}>2006</button><button type="button" onClick={() => setDestination(2026)}>2026 · NOW</button><button type="button" onClick={() => setDestination(2046)}>2046</button></div>
                    <button className="primary-button capsule-launch" onClick={launchCapsule}><span>Engage time drive</span><b aria-hidden="true">↗</b></button>
                    <p className="capsule-footnote"><span>◈</span> YOUR FIELD NOTES WILL FOLLOW YOU</p>
                </section>}

                {phase === 'in-transit' && <section className="arrival-panel panel neon-card" aria-live="polite">
                    <div className="eyebrow"><span className="eyebrow-line" /> TEMPORAL TRANSIT</div>
                    <div className="transit-orbit" aria-hidden="true"><i /><i /><i /></div>
                    <p className="transmission-label"><span className="signal-dot" /> CAPSULE IN MOTION</p>
                    <h2>Holding course<br /><em>for {destination}.</em></h2>
                    <p className="capsule-copy">Keep your eyes on the horizon, {traveller}. The archive is coming into view.</p>
                    <div className="transit-progress"><i /></div>
                </section>}

            </div>

            {phase === 'museum' && <MuseumExperience paused={onPage} />}

            {remote && <div className="remote-toast" role="status" key={remote.at}><span>📡 SHARED JOURNAL</span><strong>{TIMELINE_EVENTS.find(e => e.id === remote.id)?.title}</strong><small>added by {remote.by} · +25 points</small></div>}

            <div className="side-index" aria-hidden="true"><span>COLLECTION 01</span><i /><span>THE HUMAN STORY</span></div>
            <footer className="bottom-bar"><span>AN INTERACTIVE JOURNEY THROUGH TIME</span><span>48°51′ N &nbsp; 2°21′ E</span><span>SCROLL TO EXPLORE <b>↓</b></span></footer>
        </main>
    );
}

export default App;
