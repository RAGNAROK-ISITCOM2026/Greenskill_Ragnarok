import { useMemo } from 'react';

/** Procedural neon skyline drawn behind the traveller access screen. */
const W = 1600;
const H = 900;

type Tower = { x: number; w: number; h: number; windows: { x: number; y: number; c: string }[]; trim?: boolean };

const rng = (n: number) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
};

function buildLayer(seed: number, count: number, minH: number, maxH: number, minW: number, maxW: number, litChance: number, palette: string[]): Tower[] {
    const towers: Tower[] = [];
    let x = -20;
    let i = 0;
    while (x < W + 20 && i < count) {
        const w = minW + rng(seed + i * 3) * (maxW - minW);
        const h = minH + rng(seed + i * 7 + 1) * (maxH - minH);
        const windows: Tower['windows'] = [];
        const cols = Math.max(2, Math.floor((w - 8) / 9));
        const rows = Math.floor((h - 16) / 12);
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const k = seed * 13 + i * 997 + r * 31 + c;
                if (rng(k) < litChance) windows.push({ x: x + 5 + c * 9, y: H - h + 10 + r * 12, c: palette[Math.floor(rng(k + 5) * palette.length)] });
            }
        }
        towers.push({ x, w, h, windows, trim: rng(seed + i * 11) > 0.6 });
        x += w + 2 + rng(seed + i * 5) * 14;
        i++;
    }
    return towers;
}

export function NeonCity() {
    const { stars, far, mid, near } = useMemo(() => ({
        stars: Array.from({ length: 90 }, (_, i) => ({ x: rng(i + 1) * W, y: rng(i + 50) * H * 0.45, r: rng(i + 90) > 0.9 ? 1.4 : 0.7, d: (rng(i + 130) * 4).toFixed(2) })),
        far: buildLayer(3, 60, 180, 420, 40, 90, 0.12, ['#8f7bd8', '#6c5cc4']),
        mid: buildLayer(17, 40, 240, 560, 55, 120, 0.22, ['#ffb347', '#ffcf7a', '#62e3ff', '#ff8a3d']),
        near: buildLayer(41, 22, 120, 330, 90, 170, 0.3, ['#ffb347', '#ffd98a', '#ff7b3a'])
    }), []);

    return (
        <div className="neon-city" aria-hidden="true">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
                <defs>
                    <linearGradient id="nc-sky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#07061a" />
                        <stop offset=".45" stopColor="#1d1245" />
                        <stop offset=".78" stopColor="#4a2568" />
                        <stop offset="1" stopColor="#c4603f" />
                    </linearGradient>
                    <radialGradient id="nc-moon" cx=".5" cy=".5" r=".5">
                        <stop offset="0" stopColor="#fff4dc" />
                        <stop offset=".35" stopColor="#ffe2a8" stopOpacity=".55" />
                        <stop offset="1" stopColor="#ffb75e" stopOpacity="0" />
                    </radialGradient>
                </defs>

                <rect width={W} height={H} fill="url(#nc-sky)" />
                <circle cx="1330" cy="120" r="120" fill="url(#nc-moon)" />
                <circle cx="1330" cy="120" r="26" fill="#fff6e4" />
            </svg>

            {/* Animated parts live in their own light layers so the heavy skyline never repaints. */}
            <svg className="nc-live" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
                {stars.map((s, i) => <circle key={i} className="nc-star" cx={s.x} cy={s.y} r={s.r} fill="#f3e8ff" style={{ animationDelay: `${s.d}s` }} />)}
            </svg>

            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
                <defs>
                    <radialGradient id="nc-haze" cx=".62" cy="1" r=".7">
                        <stop offset="0" stopColor="#ff9a4a" stopOpacity=".55" />
                        <stop offset="1" stopColor="#ff9a4a" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="nc-spire" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor="#120c2c" />
                        <stop offset=".5" stopColor="#2b1d52" />
                        <stop offset="1" stopColor="#120c2c" />
                    </linearGradient>
                    <filter id="nc-glow" x="-50%" y="-50%" width="200%" height="200%">
                        <feGaussianBlur stdDeviation="4" result="b" />
                        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
                    </filter>
                </defs>
                <rect width={W} height={H} fill="url(#nc-haze)" />

                <g opacity=".75">
                    {far.map((t, i) => <rect key={i} x={t.x} y={H - t.h - 120} width={t.w} height={t.h + 120} fill="#2a1f58" />)}
                    {far.flatMap((t, i) => t.windows.map((w, j) => <rect key={`${i}-${j}`} x={w.x} y={w.y - 120} width="3" height="4" fill={w.c} opacity=".6" />))}
                </g>

                {/* Central spire, the city's tallest landmark. */}
                <g>
                    <polygon points="1010,900 1010,240 1040,170 1050,60 1060,170 1090,240 1090,900" fill="url(#nc-spire)" />
                    <line x1="1050" y1="60" x2="1050" y2="10" stroke="#ffd27a" strokeWidth="2" filter="url(#nc-glow)" />
                    <circle cx="1050" cy="10" r="4" fill="#ff7b3a" filter="url(#nc-glow)" />
                    {[0, 1, 2, 3, 4, 5, 6, 7].map(k => <rect key={k} x="1022" y={260 + k * 70} width="56" height="3" fill="#ffb347" opacity=".85" filter="url(#nc-glow)" />)}
                    <rect x="1048" y="200" width="4" height="700" fill="#ffd98a" opacity=".55" filter="url(#nc-glow)" />
                </g>

                <g>
                    {mid.map((t, i) => <rect key={i} x={t.x} y={H - t.h} width={t.w} height={t.h} fill="#18102f" />)}
                    {mid.filter(t => t.trim).map((t, i) => <rect key={`t${i}`} x={t.x} y={H - t.h} width={t.w} height="2" fill="#ff9a4a" filter="url(#nc-glow)" />)}
                    {mid.flatMap((t, i) => t.windows.map((w, j) => <rect key={`${i}-${j}`} x={w.x} y={w.y} width="4" height="5" fill={w.c} opacity=".85" />))}
                </g>

                {/* Elevated maglev line with a passing train. */}
                <path d="M -40 640 C 400 600, 900 690, 1660 610" stroke="#0c0820" strokeWidth="16" fill="none" />
                <path d="M -40 640 C 400 600, 900 690, 1660 610" stroke="#ff9a4a" strokeWidth="2" fill="none" filter="url(#nc-glow)" />
            </svg>

            <svg className="nc-live" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
                <g className="nc-train">
                    <rect x="-78" y="-18" width="156" height="20" rx="10" fill="#ff9a4a" opacity=".3" />
                    <rect x="-70" y="-12" width="140" height="8" rx="4" fill="#ffd98a" />
                    <animateMotion dur="9s" repeatCount="indefinite" rotate="auto" path="M -120 640 C 400 600, 900 690, 1740 610" />
                </g>
            </svg>

            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
                <g>
                    {near.map((t, i) => <rect key={i} x={t.x} y={H - t.h} width={t.w} height={t.h} fill="#0b0719" />)}
                    {near.filter(t => t.trim).map((t, i) => <rect key={`n${i}`} x={t.x + t.w - 3} y={H - t.h} width="2" height={t.h} fill="#ff7b3a" opacity=".8" filter="url(#nc-glow)" />)}
                    {near.flatMap((t, i) => t.windows.map((w, j) => <rect key={`${i}-${j}`} x={w.x} y={w.y} width="5" height="6" fill={w.c} opacity=".9" />))}
                </g>

                {/* The traveller, looking out over the city from a ledge. */}
                <g className="nc-traveller">
                    <polygon points="0,900 0,790 260,780 300,900" fill="#06040f" />
                    <rect x="0" y="782" width="262" height="2" fill="#ff9a4a" opacity=".7" filter="url(#nc-glow)" />
                    <g transform="translate(150 700)" fill="#06040f">
                        <circle cx="0" cy="0" r="11" />
                        <path d="M -14 14 Q 0 8 14 14 L 18 52 L 10 52 L 9 84 L 2 84 L 0 56 L -2 84 L -9 84 L -10 52 L -18 52 Z" />
                    </g>
                    <path d="M 141 708 L 162 706" stroke="#62e3ff" strokeWidth="2" filter="url(#nc-glow)" />
                </g>
            </svg>
            <div className="neon-city-vignette" />
        </div>
    );
}
