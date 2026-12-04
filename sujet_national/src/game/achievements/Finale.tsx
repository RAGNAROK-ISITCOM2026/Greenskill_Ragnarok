import { useEffect } from 'react';
import { Link } from 'react-router-dom';

/** 2046: the archive reaches another dimension. The story pauses here… to be continued. */
export function Finale({ found, total, onClose }: { found: number; total: number; onClose: () => void }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="finale" role="dialog" aria-modal="true" aria-labelledby="finale-title">
            <div className="finale-universes" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => <i key={i} style={{ animationDelay: `${i * -2.3}s`, left: `${12 + ((i * 37) % 76)}%`, top: `${14 + ((i * 53) % 66)}%` }} />)}
            </div>
            <div className="finale-rift" aria-hidden="true"><i /><i /><i /></div>
            <div className="finale-copy">
                <p className="finale-year">2046 · SIGNAL FROM BEYOND</p>
                <h1 id="finale-title">Another universe<br /><em>is listening.</em></h1>
                <p>The archive has found a door it cannot open alone. Somewhere beside our timeline, another history is being written, maybe by another you.</p>
                <p className="finale-stats">{found} / {total} achievements recovered</p>
                <p className="finale-tbc">TO BE CONTINUED</p>
                <p className="finale-next">Chapter II · The Multiverse</p>
                <div className="finale-actions">
                    <button onClick={onClose}>Return to the archive</button>
                    <Link to="/timeline" onClick={onClose}>View the timeline ↗</Link>
                </div>
            </div>
        </div>
    );
}
