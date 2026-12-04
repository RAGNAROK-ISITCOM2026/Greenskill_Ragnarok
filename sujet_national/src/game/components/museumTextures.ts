import * as THREE from 'three';

/**
 * Procedural, photo-like textures for the museum: no image files needed.
 * Every generator draws into a canvas; seeded randomness keeps the look stable between visits.
 */

let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const canvas = (size: number) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    return { c, ctx: c.getContext('2d')! };
};

/** Soft multi-octave value noise painted as grey levels, blended onto ctx. */
function noise(ctx: CanvasRenderingContext2D, size: number, octaves: [cells: number, alpha: number][], mode: GlobalCompositeOperation = 'overlay') {
    for (const [cells, alpha] of octaves) {
        const { c: small, ctx: sctx } = canvas(cells);
        const img = sctx.createImageData(cells, cells);
        for (let i = 0; i < img.data.length; i += 4) {
            const v = Math.floor(rand() * 255);
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
        }
        sctx.putImageData(img, 0, 0);
        ctx.save();
        ctx.globalAlpha = alpha; ctx.globalCompositeOperation = mode; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(small, 0, 0, size, size);
        ctx.restore();
    }
}

function grain(ctx: CanvasRenderingContext2D, size: number, amount: number, height = size) {
    const img = ctx.getImageData(0, 0, size, height);
    for (let i = 0; i < img.data.length; i += 4) {
        const n = (rand() - 0.5) * amount;
        img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
}

function toTexture(c: HTMLCanvasElement, repeat: [number, number], color = true, anisotropy = 8) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = anisotropy;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/** Polished dark marble tiles (2 × 2 per texture) with veins, tile-to-tile variation and grout. */
export function marbleFloor(repeat: [number, number], anisotropy: number) {
    const S = 1024, T = S / 2, G = 5;
    const { c, ctx } = canvas(S);
    const { c: rough, ctx: rctx } = canvas(S);
    rctx.fillStyle = '#ffffff'; rctx.fillRect(0, 0, S, S);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
        const x0 = tx * T, y0 = ty * T;
        const shade = 22 + Math.floor(rand() * 8);
        ctx.fillStyle = `rgb(${shade + 4},${shade},${shade + 14})`;
        ctx.fillRect(x0, y0, T, T);
        ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, T, T); ctx.clip();
        // Clouded body of the stone.
        for (let k = 0; k < 40; k++) {
            const gx = x0 + rand() * T, gy = y0 + rand() * T, r = 40 + rand() * 140;
            const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
            const light = rand() > 0.5;
            g.addColorStop(0, light ? 'rgba(120,100,160,0.10)' : 'rgba(0,0,0,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(x0, y0, T, T);
        }
        // Veins: wandering, branching strokes with a soft halo.
        const veins = 3 + Math.floor(rand() * 3);
        for (let v = 0; v < veins; v++) {
            let px = x0 + rand() * T, py = y0 - 20, angle = Math.PI / 2 + (rand() - 0.5) * 1.2;
            const pts: [number, number][] = [[px, py]];
            while (py < y0 + T + 20 && px > x0 - 40 && px < x0 + T + 40) {
                angle += (rand() - 0.5) * 0.5; px += Math.cos(angle) * 12; py += Math.sin(angle) * 12; pts.push([px, py]);
            }
            for (const [w, a] of [[6, 0.05], [2.2, 0.22], [0.8, 0.55]] as const) {
                ctx.strokeStyle = `rgba(214,200,240,${a})`; ctx.lineWidth = w; ctx.lineJoin = 'round';
                ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
            }
        }
        ctx.restore();
        // Polished tiles are smooth, with a faint swirl of wear.
        rctx.fillStyle = 'rgb(38,38,38)'; rctx.fillRect(x0 + G, y0 + G, T - 2 * G, T - 2 * G);
    }
    noise(ctx, S, [[16, 0.25], [64, 0.15], [256, 0.08]]);
    noise(rctx, S, [[8, 0.18], [64, 0.1]], 'lighter');
    grain(ctx, S, 10);
    // Grout lines.
    ctx.fillStyle = '#07060c';
    for (const p of [0, T]) { ctx.fillRect(p - G / 2, 0, G, S); ctx.fillRect(0, p - G / 2, S, G); }
    ctx.fillRect(S - G / 2, 0, G, S); ctx.fillRect(0, S - G / 2, S, G);
    const bump = toTexture(rough, repeat, false, anisotropy);
    return { map: toTexture(c, repeat, true, anisotropy), roughnessMap: bump, bumpMap: bump };
}

/** Smooth trowelled plaster with subtle tonal variation. */
export function plasterWall(repeat: [number, number], anisotropy: number, base = '#2b2445') {
    const S = 512;
    const { c, ctx } = canvas(S);
    ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
    noise(ctx, S, [[6, 0.35], [24, 0.25], [96, 0.18], [256, 0.1]]);
    grain(ctx, S, 14);
    const { c: b, ctx: bctx } = canvas(S);
    bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, S, S);
    noise(bctx, S, [[48, 0.6], [200, 0.5]], 'source-over');
    return { map: toTexture(c, repeat, true, anisotropy), bumpMap: toTexture(b, repeat, false, anisotropy) };
}

/** Book-matched walnut veneer: flowing grain, pores and a soft satin finish. */
export function walnutPanel(repeat: [number, number], anisotropy: number) {
    const W = 512, H = 1024;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    const grd = ctx.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, '#3a2418'); grd.addColorStop(0.5, '#4d3020'); grd.addColorStop(1, '#3a2418');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 140; i++) {
        const x = rand() * W, amp = 6 + rand() * 22, freq = 0.004 + rand() * 0.01, phase = rand() * 6;
        ctx.strokeStyle = rand() > 0.5 ? `rgba(20,10,5,${0.15 + rand() * 0.3})` : `rgba(150,95,60,${0.05 + rand() * 0.12})`;
        ctx.lineWidth = 0.6 + rand() * 2.4;
        ctx.beginPath();
        for (let y = 0; y <= H; y += 8) {
            const xx = x + Math.sin(y * freq + phase) * amp + Math.sin(y * freq * 3.1) * amp * 0.25;
            if (y) ctx.lineTo(xx, y); else ctx.moveTo(xx, y);
        }
        ctx.stroke();
    }
    for (let i = 0; i < 2500; i++) { ctx.fillStyle = 'rgba(15,8,4,0.35)'; ctx.fillRect(rand() * W, rand() * H, 1, 2 + rand() * 4); }
    grain(ctx, W, 8, H);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = anisotropy;
    return { map: t, bumpMap: t };
}

/** Brushed stainless steel: fine directional scratches, used for plinths and frames. */
export function brushedMetal(repeat: [number, number], anisotropy: number) {
    const S = 512;
    const { c, ctx } = canvas(S);
    ctx.fillStyle = '#8a8698'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 2400; i++) {
        const y = rand() * S, v = Math.floor(100 + rand() * 120);
        ctx.strokeStyle = `rgba(${v},${v},${v + 10},${0.08 + rand() * 0.2})`; ctx.lineWidth = rand() * 1.2;
        const x = rand() * S, len = 60 + rand() * 400;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rand() - 0.5) * 2); ctx.stroke();
    }
    noise(ctx, S, [[8, 0.2]]);
    const t = toTexture(c, repeat, true, anisotropy);
    return { map: t, roughnessMap: toTexture(c, repeat, false, anisotropy) };
}

/** Dark acoustic ceiling tiles with micro-perforations. */
export function acousticCeiling(repeat: [number, number], anisotropy: number) {
    const S = 512;
    const { c, ctx } = canvas(S);
    ctx.fillStyle = '#17122a'; ctx.fillRect(0, 0, S, S);
    noise(ctx, S, [[12, 0.25], [64, 0.15]]);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    for (let y = 8; y < S; y += 16) for (let x = 8; x < S; x += 16) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0b0818'; ctx.fillRect(0, 0, S, 4); ctx.fillRect(0, 0, 4, S);
    return { map: toTexture(c, repeat, true, anisotropy) };
}
