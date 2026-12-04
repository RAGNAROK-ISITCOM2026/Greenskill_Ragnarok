import { useEffect, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './routes.css';

/** Full-screen page shown over the (paused) game. Escape returns to the archive. */
export function RouteShell({ route, title, children }: { route: string; title: string; children: ReactNode }) {
    const navigate = useNavigate();
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') navigate('/'); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [navigate]);
    return (
        <div className="profile-page route-page" role="dialog" aria-modal="true" aria-label={title}>
            <div className="profile-inner">
                <header className="profile-head">
                    <Link to="/" className="profile-back">← BACK TO THE ARCHIVE</Link>
                    <nav className="route-nav" aria-label="Archive pages">
                        <Link to="/timeline">/timeline</Link><Link to="/journal">/journal</Link><Link to="/capsule/2046">/capsule/2046</Link><Link to="/profile">/profile</Link>
                    </nav>
                    <span className="profile-route">{route}</span>
                </header>
                {children}
            </div>
        </div>
    );
}

/** A tip showing how to reach this page with curl. */
export function CurlTip({ command }: { command: string }) {
    return <p className="curl-tip"><span>$</span> <code>{command.replace('<url>', window.location.origin)}</code></p>;
}
