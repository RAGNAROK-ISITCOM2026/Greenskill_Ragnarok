/** Holographic dial that shows the chosen destination year on a 270° arc. */
const MIN = 2006;
const MAX = 2046;
const NOW = 2026;
const R = 80;
const C = 2 * Math.PI * R;
const SWEEP = C * 0.75;

const point = (year: number, radius: number) => {
    const deg = 135 + ((year - MIN) / (MAX - MIN)) * 270;
    const rad = (deg * Math.PI) / 180;
    return { x: 110 + Math.cos(rad) * radius, y: 110 + Math.sin(rad) * radius };
};

export function ChronoDial({ year }: { year: number }) {
    const progress = (year - MIN) / (MAX - MIN);
    const delta = year - NOW;
    const era = delta < 0 ? 'THE RECENT PAST' : delta === 0 ? 'PRESENT DAY' : 'THE FUTURES WING';
    const shift = delta === 0 ? '± 0 YEARS' : `${delta > 0 ? '+' : '−'} ${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'YEAR' : 'YEARS'}`;
    const knob = point(year, R);
    const now = point(NOW, R + 14);

    return (
        <div className={`chrono-dial${delta > 0 ? ' is-future' : delta < 0 ? ' is-past' : ''}`} aria-hidden="true">
            <svg viewBox="0 0 220 220">
                <circle className="dial-spin" cx="110" cy="110" r="104" />
                <circle className="dial-spin dial-spin-rev" cx="110" cy="110" r="97" />
                {Array.from({ length: MAX - MIN + 1 }, (_, i) => {
                    const y = MIN + i;
                    const major = i % 10 === 0;
                    const a = point(y, major ? 89 : 91);
                    const b = point(y, 96);
                    return <line key={y} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`dial-tick${y <= year ? ' is-on' : ''}${major ? ' is-major' : ''}`} />;
                })}
                <circle className="dial-track" cx="110" cy="110" r={R} strokeDasharray={`${SWEEP} ${C}`} transform="rotate(135 110 110)" />
                <circle className="dial-progress" cx="110" cy="110" r={R} strokeDasharray={`${SWEEP * progress} ${C}`} transform="rotate(135 110 110)" />
                <circle className="dial-knob" cx={knob.x} cy={knob.y} r="6" />
                <text className="dial-now" x={now.x} y={now.y} textAnchor="middle" dominantBaseline="middle">NOW</text>
                <circle className="dial-core" cx="110" cy="110" r="58" />
            </svg>
            <div className="dial-readout">
                <span>DESTINATION</span>
                <strong>{year}</strong>
                <b>{shift}</b>
                <small>{era}</small>
            </div>
        </div>
    );
}
