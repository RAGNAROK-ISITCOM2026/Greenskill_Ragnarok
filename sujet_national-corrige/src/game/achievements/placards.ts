import { yearText, type TimelineEvent } from '../data/timelineEvents';
import { RARITY, rarityOf, type Era, type EraId } from './eras';

/**
 * Canvas painters for the in-world achievement displays. Each era paints two
 * states on a 1280 × 800 canvas: "dormant" (not yet discovered) and "revealed".
 * Add a painter here when you add a new era style.
 */
export const PLACARD_W = 1280;
export const PLACARD_H = 800;

type Ctx = CanvasRenderingContext2D;
type Painter = (ctx: Ctx, event: TimelineEvent, era: Era) => void;

/** Fonts the painters use; displays repaint once these have loaded. */
export const PLACARD_FONTS = ['700 40px Cinzel', 'italic 40px "EB Garamond"', '40px "EB Garamond"', '40px VT323', '700 40px Orbitron', '40px "DM Sans"', '600 40px "DM Sans"', '40px "DM Mono"'];

let seed = 11;
const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function wrap(ctx: Ctx, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines = 99) {
    const words = text.split(' '); let line = '', lines = 0;
    for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > maxWidth && line) {
            if (++lines >= maxLines) { ctx.fillText(`${line}…`, x, y); return y; }
            ctx.fillText(line, x, y); y += lineHeight; line = word;
        } else line = next;
    }
    ctx.fillText(line, x, y);
    return y;
}

function speckle(ctx: Ctx, amount: number, x = 0, y = 0, w = PLACARD_W, h = PLACARD_H) {
    const img = ctx.getImageData(x, y, w, h);
    for (let i = 0; i < img.data.length; i += 4) { const n = (rand() - 0.5) * amount; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    ctx.putImageData(img, x, y);
}

const pips = (event: TimelineEvent, on: string, off: string) => {
    const n = RARITY[rarityOf(event)].pips;
    return Array.from({ length: 4 }, (_, i) => (i < n ? on : off)).join(' ');
};

const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (n: number) => { let out = ''; for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v; } return out || String(n); };

// ── Ancient: aged parchment, carved bronze border, inscription typography ─────────
function parchment(ctx: Ctx, faded: number) {
    ctx.fillStyle = '#d8c194'; ctx.fillRect(0, 0, PLACARD_W, PLACARD_H);
    for (let i = 0; i < 90; i++) {
        const x = rand() * PLACARD_W, y = rand() * PLACARD_H, r = 30 + rand() * 160;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rand() > 0.5 ? 'rgba(120,80,30,0.10)' : 'rgba(255,245,220,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, PLACARD_W, PLACARD_H);
    }
    for (let i = 0; i < 600; i++) { ctx.strokeStyle = `rgba(90,60,25,${rand() * 0.08})`; ctx.lineWidth = 1; const x = rand() * PLACARD_W, y = rand() * PLACARD_H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 40, y + (rand() - 0.5) * 6); ctx.stroke(); }
    const burn = ctx.createRadialGradient(PLACARD_W / 2, PLACARD_H / 2, PLACARD_H * 0.35, PLACARD_W / 2, PLACARD_H / 2, PLACARD_W * 0.62);
    burn.addColorStop(0, 'rgba(0,0,0,0)'); burn.addColorStop(0.75, 'rgba(92,52,14,0.45)'); burn.addColorStop(1, 'rgba(40,20,5,0.95)');
    ctx.fillStyle = burn; ctx.fillRect(0, 0, PLACARD_W, PLACARD_H);
    speckle(ctx, 16);
    if (faded) { ctx.fillStyle = `rgba(20,12,4,${faded})`; ctx.fillRect(0, 0, PLACARD_W, PLACARD_H); }
}

function carvedFrame(ctx: Ctx, color: string) {
    ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.strokeRect(46, 46, PLACARD_W - 92, PLACARD_H - 92);
    ctx.lineWidth = 2; ctx.strokeRect(62, 62, PLACARD_W - 124, PLACARD_H - 124);
    for (const [x, y] of [[62, 62], [PLACARD_W - 62, 62], [62, PLACARD_H - 62], [PLACARD_W - 62, PLACARD_H - 62]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = color; ctx.fillRect(-12, -12, 24, 24); ctx.restore();
    }
}

function sunGlyph(ctx: Ctx, x: number, y: number, r: number, color: string) {
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15); ctx.lineTo(x + Math.cos(a) * r * (i % 2 ? 1.35 : 1.55), y + Math.sin(a) * r * (i % 2 ? 1.35 : 1.55)); ctx.stroke(); }
}

const ancientRevealed: Painter = (ctx, e, era) => {
    parchment(ctx, 0);
    carvedFrame(ctx, era.palette.accent);
    ctx.textAlign = 'center';
    ctx.fillStyle = era.palette.accent; ctx.font = '700 26px Cinzel, Georgia, serif';
    ctx.fillText(`ANNO ${roman(Math.abs(e.year))}${e.year < 0 ? ' A.C.N.' : ''}  ·  ${e.category}`, PLACARD_W / 2, 140);
    // Engraved title: a light offset under dark ink reads as cut into the surface.
    ctx.font = '700 58px Cinzel, Georgia, serif';
    ctx.fillStyle = 'rgba(255,240,210,0.55)'; wrap(ctx, e.title.toUpperCase(), PLACARD_W / 2 + 2, 232, 1000, 70, 2);
    ctx.fillStyle = era.palette.ink; const y = wrap(ctx, e.title.toUpperCase(), PLACARD_W / 2, 230, 1000, 70, 2);
    ctx.font = 'italic 36px "EB Garamond", Georgia, serif'; ctx.fillStyle = era.palette.muted;
    const y2 = wrap(ctx, e.description, PLACARD_W / 2, y + 72, 960, 46, 2);
    ctx.font = '30px "EB Garamond", Georgia, serif'; ctx.fillStyle = era.palette.ink;
    wrap(ctx, e.detail, PLACARD_W / 2, y2 + 62, 960, 40, 5);
    ctx.font = '700 22px Cinzel, Georgia, serif'; ctx.fillStyle = era.palette.accent;
    ctx.fillText(`${RARITY[rarityOf(e)].label.toUpperCase()}   ${pips(e, '◆', '◇')}`, PLACARD_W / 2, PLACARD_H - 100);
    ctx.textAlign = 'left';
};

const ancientDormant: Painter = (ctx, e, era) => {
    parchment(ctx, 0.3);
    carvedFrame(ctx, '#5a3b18');
    sunGlyph(ctx, PLACARD_W / 2, 330, 90, '#6d4a20');
    ctx.textAlign = 'center'; ctx.fillStyle = '#7a5428'; ctx.font = '700 64px Cinzel, Georgia, serif';
    ctx.fillText(yearText(e), PLACARD_W / 2, 560);
    ctx.font = 'italic 32px "EB Garamond", Georgia, serif'; ctx.fillStyle = '#6b4c28';
    ctx.fillText('An inscription waits beneath the dust', PLACARD_W / 2, 620);
    ctx.font = '700 20px Cinzel, Georgia, serif'; ctx.fillStyle = era.palette.accent; ctx.fillText('PRESS  F  TO  UNEARTH', PLACARD_W / 2, 690);
    ctx.textAlign = 'left';
};

// ── Early digital: phosphor CRT terminal with pixel grid ─────────────────────────
function crtBase(ctx: Ctx, tint: string) {
    ctx.fillStyle = '#030a06'; ctx.fillRect(0, 0, PLACARD_W, PLACARD_H);
    const glow = ctx.createRadialGradient(PLACARD_W / 2, PLACARD_H / 2, 50, PLACARD_W / 2, PLACARD_H / 2, PLACARD_W * 0.65);
    glow.addColorStop(0, tint); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, PLACARD_W, PLACARD_H);
}
function crtOverlay(ctx: Ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let y = 0; y < PLACARD_H; y += 4) ctx.fillRect(0, y, PLACARD_W, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < PLACARD_W; x += 4) ctx.fillRect(x, 0, 1, PLACARD_H);
    const v = ctx.createRadialGradient(PLACARD_W / 2, PLACARD_H / 2, PLACARD_H * 0.45, PLACARD_W / 2, PLACARD_H / 2, PLACARD_W * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, PLACARD_W, PLACARD_H);
}

const digitalRevealed: Painter = (ctx, e, era) => {
    crtBase(ctx, 'rgba(40,140,80,0.22)');
    const p = era.palette;
    ctx.shadowColor = p.glow; ctx.shadowBlur = 14;
    ctx.fillStyle = p.muted; ctx.font = '34px VT323, "DM Mono", monospace';
    ctx.fillText(`C:\\ARCHIVE\\${e.year}\\${e.id.toUpperCase().replace(/-/g, '_')}.REC`, 70, 92);
    ctx.fillText(`[${RARITY[rarityOf(e)].label.toUpperCase()}] ${pips(e, '█', '░')}`, 900, 92);
    ctx.fillStyle = p.accent; ctx.fillRect(70, 110, PLACARD_W - 140, 3);
    ctx.fillStyle = p.accent; ctx.font = '112px VT323, "DM Mono", monospace'; ctx.fillText(yearText(e), 70, 220);
    ctx.fillStyle = p.muted; ctx.font = '34px VT323, "DM Mono", monospace'; ctx.fillText(`> ${e.category}`, 70, 262);
    ctx.fillStyle = p.ink; ctx.font = '64px VT323, "DM Mono", monospace';
    let y = wrap(ctx, e.title.toUpperCase(), 70, 340, 1140, 58, 2);
    ctx.fillStyle = p.accent; ctx.font = '40px VT323, "DM Mono", monospace';
    y = wrap(ctx, `> ${e.description}`, 70, y + 58, 1140, 40, 2);
    ctx.fillStyle = p.ink; ctx.font = '34px VT323, "DM Mono", monospace';
    wrap(ctx, e.detail, 70, y + 52, 1140, 34, 5);
    ctx.fillStyle = p.muted; ctx.font = '30px VT323, "DM Mono", monospace';
    ctx.fillText('DATA INTEGRITY [██████████░] 98%      READY_', 70, PLACARD_H - 50);
    ctx.shadowBlur = 0;
    crtOverlay(ctx);
};

const digitalDormant: Painter = (ctx, e, era) => {
    crtBase(ctx, 'rgba(30,90,60,0.18)');
    // Static noise.
    const img = ctx.getImageData(0, 0, PLACARD_W, PLACARD_H);
    for (let i = 0; i < img.data.length; i += 4) { const n = rand() * 70; img.data[i] += n * 0.5; img.data[i + 1] += n; img.data[i + 2] += n * 0.7; }
    ctx.putImageData(img, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(250, 250, 780, 300);
    ctx.strokeStyle = era.palette.muted; ctx.lineWidth = 3; ctx.strokeRect(250, 250, 780, 300);
    ctx.shadowColor = era.palette.glow; ctx.shadowBlur = 12; ctx.textAlign = 'center';
    ctx.fillStyle = era.palette.ink; ctx.font = '96px VT323, "DM Mono", monospace'; ctx.fillText('NO SIGNAL', PLACARD_W / 2, 375);
    ctx.fillStyle = era.palette.accent; ctx.font = '44px VT323, "DM Mono", monospace'; ctx.fillText(`RECORD ${yearText(e)} · ENCRYPTED`, PLACARD_W / 2, 440);
    ctx.fillStyle = era.palette.muted; ctx.font = '36px VT323, "DM Mono", monospace'; ctx.fillText('PRESS [F] TO DECODE', PLACARD_W / 2, 500);
    ctx.shadowBlur = 0; ctx.textAlign = 'left';
    crtOverlay(ctx);
};

// ── Connected present: frosted glass panel, clean type, thin light edge ─────────
function glass(ctx: Ctx, alpha: number) {
    ctx.clearRect(0, 0, PLACARD_W, PLACARD_H);
    const g = ctx.createLinearGradient(0, 0, PLACARD_W, PLACARD_H);
    g.addColorStop(0, `rgba(48,56,92,${alpha})`); g.addColorStop(1, `rgba(16,18,36,${alpha + 0.1})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(8, 8, PLACARD_W - 16, PLACARD_H - 16, 36); ctx.fill();
    ctx.strokeStyle = 'rgba(220,240,255,0.55)'; ctx.lineWidth = 3; ctx.stroke();
    const top = ctx.createLinearGradient(0, 0, PLACARD_W, 0);
    top.addColorStop(0, 'rgba(143,216,255,0)'); top.addColorStop(0.5, 'rgba(200,236,255,0.9)'); top.addColorStop(1, 'rgba(185,140,255,0)');
    ctx.fillStyle = top; ctx.fillRect(140, 8, PLACARD_W - 280, 4);
}

const modernRevealed: Painter = (ctx, e, era) => {
    glass(ctx, 0.62);
    const p = era.palette;
    ctx.fillStyle = p.accent; ctx.font = '600 24px "DM Mono", monospace';
    ctx.fillText(`${e.category}   ·   ${RARITY[rarityOf(e)].label.toUpperCase()} ${pips(e, '●', '○')}`, 80, 104);
    ctx.fillStyle = p.ink; ctx.font = '600 120px "DM Sans", Arial, sans-serif'; ctx.fillText(yearText(e), 76, 236);
    ctx.font = '600 52px "DM Sans", Arial, sans-serif';
    let y = wrap(ctx, e.title, 80, 316, 1110, 60, 2);
    ctx.fillStyle = p.accent; ctx.font = '34px "DM Sans", Arial, sans-serif';
    y = wrap(ctx, e.description, 80, y + 60, 1110, 44, 2);
    ctx.fillStyle = p.muted; ctx.font = '29px "DM Sans", Arial, sans-serif';
    wrap(ctx, e.detail, 80, y + 54, 1110, 40, 5);
};

const modernDormant: Painter = (ctx, e, era) => {
    glass(ctx, 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(244,247,255,0.85)'; ctx.font = '600 150px "DM Sans", Arial, sans-serif'; ctx.fillText(yearText(e), PLACARD_W / 2, 400);
    ctx.fillStyle = era.palette.accent; ctx.font = '600 26px "DM Mono", monospace'; ctx.fillText('ENCRYPTED RECORD', PLACARD_W / 2, 480);
    ctx.fillStyle = era.palette.muted; ctx.font = '30px "DM Sans", Arial, sans-serif'; ctx.fillText('Step closer and press F to decrypt', PLACARD_W / 2, 540);
    ctx.textAlign = 'left';
};

// ── Future projection: transparent hologram, neon outlines, reticle ─────────────
function reticle(ctx: Ctx, x: number, y: number, r: number, color: string, progress: number) {
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, r + 14, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const r2 = i % 5 ? r + 28 : r + 38; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 24), y + Math.sin(a) * (r + 24)); ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); ctx.stroke(); }
}
function hexGrid(ctx: Ctx, alpha: number) {
    ctx.strokeStyle = `rgba(98,227,255,${alpha})`; ctx.lineWidth = 1;
    const s = 34;
    for (let y = 0; y < PLACARD_H + s; y += s * 1.5) for (let x = 0; x < PLACARD_W + s; x += s * Math.sqrt(3)) {
        const ox = (Math.round(y / (s * 1.5)) % 2) * s * Math.sqrt(3) / 2;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; const px = x + ox + Math.cos(a) * s * 0.55, py = y + Math.sin(a) * s * 0.55; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        ctx.closePath(); ctx.stroke();
    }
}

const futureRevealed: Painter = (ctx, e, era) => {
    ctx.clearRect(0, 0, PLACARD_W, PLACARD_H);
    const p = era.palette;
    hexGrid(ctx, 0.07);
    ctx.shadowColor = p.glow; ctx.shadowBlur = 18;
    ctx.strokeStyle = p.accent; ctx.lineWidth = 3;
    // Cut-corner outline.
    ctx.beginPath(); ctx.moveTo(60, 20); ctx.lineTo(PLACARD_W - 20, 20); ctx.lineTo(PLACARD_W - 20, PLACARD_H - 60); ctx.lineTo(PLACARD_W - 60, PLACARD_H - 20); ctx.lineTo(20, PLACARD_H - 20); ctx.lineTo(20, 60); ctx.closePath(); ctx.stroke();
    reticle(ctx, 210, 260, 120, p.accent, (e.year - 2006) / 40);
    ctx.textAlign = 'center'; ctx.fillStyle = p.ink; ctx.font = '700 64px Orbitron, sans-serif'; ctx.fillText(yearText(e), 210, 284);
    ctx.font = '700 20px Orbitron, sans-serif'; ctx.fillStyle = p.accent; ctx.fillText(pips(e, '◆', '◇'), 210, 470); ctx.fillText(RARITY[rarityOf(e)].label.toUpperCase(), 210, 504);
    ctx.textAlign = 'left';
    ctx.fillStyle = p.accent; ctx.font = '600 24px "DM Mono", monospace'; ctx.fillText(`TRANSMISSION · ${e.category} · IMAGINED`, 420, 110);
    ctx.fillStyle = p.ink; ctx.font = '700 52px Orbitron, sans-serif';
    let y = wrap(ctx, e.title.toUpperCase(), 420, 190, 800, 62, 3);
    ctx.fillStyle = p.accent; ctx.font = '34px "DM Sans", Arial, sans-serif';
    y = wrap(ctx, e.description, 420, y + 62, 800, 44, 2);
    ctx.shadowBlur = 6; ctx.fillStyle = p.ink; ctx.font = '28px "DM Sans", Arial, sans-serif';
    wrap(ctx, e.detail, 420, y + 52, 800, 38, 5);
    ctx.shadowBlur = 0;
};

const futureDormant: Painter = (ctx, e, era) => {
    ctx.clearRect(0, 0, PLACARD_W, PLACARD_H);
    hexGrid(ctx, 0.05);
    ctx.shadowColor = era.palette.glow; ctx.shadowBlur = 16;
    reticle(ctx, PLACARD_W / 2, 330, 150, 'rgba(98,227,255,0.6)', 0.15);
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(216,251,255,0.8)'; ctx.font = '700 72px Orbitron, sans-serif'; ctx.fillText(yearText(e), PLACARD_W / 2, 356);
    ctx.fillStyle = era.palette.accent; ctx.font = '700 28px Orbitron, sans-serif'; ctx.fillText('SIGNAL FROM THE FUTURE', PLACARD_W / 2, 620);
    ctx.font = '26px "DM Mono", monospace'; ctx.fillStyle = 'rgba(216,251,255,0.7)'; ctx.fillText('PRESS F TO MATERIALISE', PLACARD_W / 2, 670);
    ctx.shadowBlur = 0; ctx.textAlign = 'left';
};

export const PAINTERS: Record<EraId, { dormant: Painter; revealed: Painter }> = {
    ancient: { dormant: ancientDormant, revealed: ancientRevealed },
    digital: { dormant: digitalDormant, revealed: digitalRevealed },
    modern: { dormant: modernDormant, revealed: modernRevealed },
    future: { dormant: futureDormant, revealed: futureRevealed },
};

export function paint(canvas: HTMLCanvasElement, state: 'dormant' | 'revealed', event: TimelineEvent, era: Era) {
    seed = 11 + event.year;
    const ctx = canvas.getContext('2d')!;
    ctx.save(); ctx.clearRect(0, 0, PLACARD_W, PLACARD_H);
    PAINTERS[era.id][state](ctx, event, era);
    ctx.restore();
}
