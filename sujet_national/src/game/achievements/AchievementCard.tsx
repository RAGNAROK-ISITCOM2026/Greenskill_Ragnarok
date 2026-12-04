import { useEffect } from 'react';
import { yearText, type TimelineEvent } from '../data/timelineEvents';
import { eraOf, eraRange, RARITY, rarityOf, type EraId } from './eras';
import { playUnlock } from './sound';
import './achievements.css';

type Props = {
    event: TimelineEvent;
    /** "unlock" plays the era's reveal animation and sound; "view" opens quietly. */
    mode: 'unlock' | 'view';
    pointsGained?: number;
    inJournal: boolean;
    onJournal: () => void;
    onClose: () => void;
};

const UNLOCK_HEADLINE: Record<EraId, string> = {
    ancient: 'Artifact unearthed',
    digital: 'Record decoded',
    modern: 'Record decrypted',
    future: 'Transmission materialised',
};

/** Purely decorative layers that give each era its atmosphere. */
function EraEffects({ era }: { era: EraId }) {
    if (era === 'ancient') return <div className="ach-fx" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} className="ach-dust" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.6}s` }} />)}</div>;
    if (era === 'digital') return <div className="ach-fx" aria-hidden="true"><i className="ach-scanbar" /></div>;
    if (era === 'modern') return <div className="ach-fx" aria-hidden="true"><i className="ach-sheen" /></div>;
    return <div className="ach-fx" aria-hidden="true"><i className="ach-scanbar" />{Array.from({ length: 16 }, (_, i) => <i key={i} className="ach-particle" style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 8) * 0.45}s`, animationDuration: `${3 + (i % 4)}s` }} />)}</div>;
}

export function AchievementCard({ event, mode, pointsGained = 0, inJournal, onJournal, onClose }: Props) {
    const era = eraOf(event);
    const rarity = rarityOf(event);
    const r = RARITY[rarity];
    const unlocking = mode === 'unlock';

    useEffect(() => { if (unlocking) playUnlock(era.id); }, [unlocking, era.id]);

    return (
        <div className={`ach-stage era-${era.id}${unlocking ? ' is-unlocking' : ''}`}>
            <article className={`ach-card era-${era.id} rarity-${rarity}${unlocking ? ' is-unlocking' : ''}`} role="dialog" aria-modal="true" aria-labelledby="ach-title">
                <EraEffects era={era.id} />
                <div className="ach-body">
                    <button className="ach-close" onClick={onClose} aria-label="Close achievement">×</button>
                    {unlocking && <p className="ach-headline"><span>{UNLOCK_HEADLINE[era.id]}</span>{pointsGained > 0 && <b>+{pointsGained}</b>}</p>}
                    <p className="ach-era">{era.name} <i>·</i> {eraRange(era)} <i>·</i> {era.material}</p>
                    <div className="ach-heading">
                        <span className="ach-date">{yearText(event)}</span>
                        <h2 id="ach-title" className="ach-title">{event.title}</h2>
                    </div>
                    <div className="ach-rarity" aria-label={`Rarity: ${r.label}`}>
                        <span className="ach-pips" aria-hidden="true">{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < r.pips ? 'on' : ''} />)}</span>
                        <b>{r.label}</b><small>{r.note}</small>
                    </div>
                    <p className="ach-desc">{event.description}</p>
                    <section className="ach-significance">
                        <h3>Historical significance</h3>
                        <p>{event.detail}</p>
                    </section>
                    <footer className="ach-footer">
                        <span className="ach-category">{event.category} · {event.kind === 'imagined' ? 'Imagined future' : 'Documented history'}</span>
                        {event.source && <a href={event.source} target="_blank" rel="noreferrer">Read the source ↗</a>}
                        <button className="ach-journal" disabled={inJournal} onClick={onJournal}>{inJournal ? '✓ In your journal' : '＋ Add to journal · +25'}</button>
                    </footer>
                    <small className="ach-help">ESC to return to the gallery</small>
                </div>
            </article>
            {era.id === 'future' && <div className="ach-projector" aria-hidden="true"><i /></div>}
        </div>
    );
}
