import * as THREE from 'three';

/**
 * Free-standing holograms of human achievements (a phone, an atom, a sky taxi…)
 * that float above projector pedestals in the middle of each gallery.
 * Everything is additive lines + faint fills: no lights, cheap to render.
 */
export type HoloKind = 'phone' | 'coin' | 'atom' | 'dna' | 'neural' | 'mirror' | 'skytaxi' | 'robot';

export type HoloModel = { group: THREE.Group; update: (t: number) => void; dispose: () => void };

type Parts = { root: THREE.Group; spinners: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] };

function holoKit(color: THREE.ColorRepresentation) {
    const c = new THREE.Color(color);
    const fill = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const solid = new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const line = new THREE.LineBasicMaterial({ color: c.clone().multiplyScalar(1.8), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    /** A translucent shape with glowing edges. */
    const shape = (geo: THREE.BufferGeometry, edges = true) => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(geo, fill));
        if (edges) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), line));
        return g;
    };
    const dot = (r: number) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), solid);
    const lineBetween = (pts: THREE.Vector3[]) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), line);
    return { fill, solid, line, shape, dot, lineBetween };
}

type Kit = ReturnType<typeof holoKit>;

const MODELS: Record<HoloKind, (k: Kit) => Parts> = {
    phone: k => {
        const root = new THREE.Group();
        root.add(k.shape(new THREE.BoxGeometry(0.46, 0.92, 0.05)));
        const screen = k.shape(new THREE.PlaneGeometry(0.38, 0.7), false); screen.position.z = 0.03; root.add(screen);
        const icons: THREE.Vector3[] = [];
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
            const x = -0.11 + c * 0.11, y = 0.26 - r * 0.12;
            icons.push(new THREE.Vector3(x - 0.035, y - 0.035, 0.035), new THREE.Vector3(x + 0.035, y - 0.035, 0.035), new THREE.Vector3(x + 0.035, y - 0.035, 0.035), new THREE.Vector3(x + 0.035, y + 0.035, 0.035), new THREE.Vector3(x + 0.035, y + 0.035, 0.035), new THREE.Vector3(x - 0.035, y + 0.035, 0.035), new THREE.Vector3(x - 0.035, y + 0.035, 0.035), new THREE.Vector3(x - 0.035, y - 0.035, 0.035));
        }
        root.add(k.lineBetween(icons));
        const button = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.035, 20), k.solid); button.position.set(0, -0.4, 0.03); root.add(button);
        root.rotation.x = -0.15;
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.6 }] };
    },
    coin: k => {
        const root = new THREE.Group();
        const coin = k.shape(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 40)); coin.rotation.x = Math.PI / 2; root.add(coin);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.008, 6, 48), k.solid); root.add(inner);
        // A stylised "B" made of two stacked arcs and a stem.
        const glyph = new THREE.Group();
        for (const y of [0.07, -0.07]) { const arc = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 24, Math.PI), k.solid); arc.rotation.z = -Math.PI / 2; arc.position.set(0.0, y, 0.04); glyph.add(arc); }
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.3, 0.01), k.solid); stem.position.set(-0.04, 0, 0.04); glyph.add(stem);
        root.add(glyph);
        // Blocks of the chain orbit the coin.
        const chain = new THREE.Group(); root.add(chain);
        for (let i = 0; i < 5; i++) { const b = k.shape(new THREE.BoxGeometry(0.1, 0.1, 0.1)); const a = (i / 5) * Math.PI * 2; b.position.set(Math.cos(a) * 0.62, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.62); chain.add(b); }
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.9 }, { obj: chain, axis: 'y', speed: -0.5 }] };
    },
    atom: k => {
        const root = new THREE.Group();
        root.add(k.dot(0.1));
        const orbits: THREE.Object3D[] = [];
        [0, Math.PI / 3, -Math.PI / 3].forEach(tilt => {
            const orbit = new THREE.Group(); orbit.rotation.z = tilt; orbit.rotation.x = 1.2; root.add(orbit);
            orbit.add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.006, 6, 80), k.solid));
            const e = k.dot(0.035); e.position.x = 0.45; orbit.add(e);
            orbits.push(orbit);
        });
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.35 }, ...orbits.map((o, i) => ({ obj: o, axis: 'y' as const, speed: 1.6 + i * 0.4 }))] };
    },
    dna: k => {
        const root = new THREE.Group();
        const a: THREE.Vector3[] = [], b: THREE.Vector3[] = [], rungs: THREE.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
            const t = i * 0.42, y = -0.6 + i * 0.05;
            const p = new THREE.Vector3(Math.cos(t) * 0.22, y, Math.sin(t) * 0.22), q = new THREE.Vector3(-p.x, y, -p.z);
            if (i > 0) { a.push(a.length ? a[a.length - 1].clone() : p, p); b.push(b.length ? b[b.length - 1].clone() : q, q); }
            else { a.push(p, p); b.push(q, q); }
            if (i % 2 === 0) { rungs.push(p, q); const s = k.dot(0.022); s.position.copy(p); root.add(s); const s2 = k.dot(0.022); s2.position.copy(q); root.add(s2); }
        }
        root.add(k.lineBetween(a), k.lineBetween(b), k.lineBetween(rungs));
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.7 }] };
    },
    neural: k => {
        const root = new THREE.Group();
        const layers = [3, 5, 5, 2].map((n, li) => Array.from({ length: n }, (_, i) => new THREE.Vector3(-0.5 + li * 0.33, (i - (n - 1) / 2) * 0.18, 0)));
        const links: THREE.Vector3[] = [];
        layers.forEach((layer, li) => { layer.forEach(p => { const d = k.dot(0.03); d.position.copy(p); root.add(d); if (layers[li + 1]) layers[li + 1].forEach(q => links.push(p, q)); }); });
        root.add(k.lineBetween(links));
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.5 }] };
    },
    mirror: k => {
        const root = new THREE.Group();
        const hex = new THREE.CylinderGeometry(0.095, 0.095, 0.015, 6); hex.rotateX(Math.PI / 2); hex.rotateZ(Math.PI / 6);
        const w = 0.19;
        for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
            const s = -q - r; if (Math.abs(s) > 2 || (q === 0 && r === 0)) continue;
            const seg = k.shape(hex); seg.position.set(w * (q + r / 2), w * 0.866 * r, 0); root.add(seg);
        }
        // Secondary mirror on three struts.
        const tip = new THREE.Vector3(0, 0, 0.55);
        root.add(k.lineBetween([new THREE.Vector3(0, 0.45, 0), tip, new THREE.Vector3(-0.4, -0.25, 0), tip, new THREE.Vector3(0.4, -0.25, 0), tip]));
        const sec = k.dot(0.04); sec.position.copy(tip); root.add(sec);
        root.rotation.x = -0.25;
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.4 }] };
    },
    skytaxi: k => {
        const root = new THREE.Group();
        const body = k.shape(new THREE.CapsuleGeometry(0.16, 0.5, 6, 16)); body.rotation.z = Math.PI / 2; root.add(body);
        const canopy = k.shape(new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)); canopy.position.set(0.12, 0.08, 0); root.add(canopy);
        const tail = k.shape(new THREE.BoxGeometry(0.04, 0.18, 0.12)); tail.position.set(-0.4, 0.14, 0); root.add(tail);
        const rotors: THREE.Object3D[] = [];
        for (const [x, z] of [[0.32, 0.36], [0.32, -0.36], [-0.3, 0.36], [-0.3, -0.36]]) {
            root.add(k.lineBetween([new THREE.Vector3(x * 0.4, 0.02, z * 0.3), new THREE.Vector3(x, 0.1, z)]));
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.006, 6, 40), k.solid); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.1, z); root.add(ring);
            const blade = new THREE.Group(); blade.position.set(x, 0.1, z);
            blade.add(k.lineBetween([new THREE.Vector3(-0.13, 0, 0), new THREE.Vector3(0.13, 0, 0), new THREE.Vector3(0, 0, -0.13), new THREE.Vector3(0, 0, 0.13)]));
            root.add(blade); rotors.push(blade);
        }
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.45 }, ...rotors.map(r => ({ obj: r, axis: 'y' as const, speed: 14 }))] };
    },
    robot: k => {
        const root = new THREE.Group();
        const part = (w: number, h: number, d: number, x: number, y: number) => { const p = k.shape(new THREE.BoxGeometry(w, h, d)); p.position.set(x, y, 0); root.add(p); return p; };
        part(0.26, 0.2, 0.22, 0, 0.5);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.01), k.solid); visor.position.set(0, 0.52, 0.115); root.add(visor);
        part(0.42, 0.46, 0.24, 0, 0.12);
        const armL = part(0.09, 0.42, 0.09, -0.28, 0.1), armR = part(0.09, 0.42, 0.09, 0.28, 0.1);
        part(0.12, 0.42, 0.12, -0.1, -0.38); part(0.12, 0.42, 0.12, 0.1, -0.38);
        const antenna = k.dot(0.025); antenna.position.set(0, 0.66, 0); root.add(antenna);
        root.add(k.lineBetween([new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0, 0.66, 0)]));
        root.scale.setScalar(0.95);
        return { root, spinners: [{ obj: root, axis: 'y', speed: 0.5 }, { obj: armL, axis: 'x', speed: 0 }, { obj: armR, axis: 'x', speed: 0 }] };
    },
};

function labelSprite(text: string, sub: string, color: string) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.font = '600 44px Orbitron, "DM Mono", monospace'; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14;
    ctx.fillText(text, 256, 56);
    ctx.font = '26px "DM Mono", monospace'; ctx.fillStyle = '#d8fbff'; ctx.shadowBlur = 6;
    ctx.fillText(sub, 256, 102);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.set(1.5, 0.375, 1);
    return sprite;
}

/** A projector pedestal with a floating hologram of `kind` and a caption. */
export function buildHoloModel(kind: HoloKind, caption: string, year: string, color: string, projectorMat: THREE.Material): HoloModel {
    const group = new THREE.Group();
    const k = holoKit(color);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.5, 40), projectorMat); base.position.y = 0.25; group.add(base);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), k.solid); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.505; group.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.014, 6, 64), k.solid); ring.rotation.x = Math.PI / 2; ring.position.y = 0.51; group.add(ring);
    const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.4, 1.3, 32, 1, true), beamMat); beam.position.y = 1.16; group.add(beam);

    const { root, spinners } = MODELS[kind](k);
    const holder = new THREE.Group(); holder.position.y = 1.55; holder.add(root); group.add(holder);
    const label = labelSprite(year, caption, color); label.position.y = 2.45; group.add(label);

    const count = 40;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { const a = Math.random() * Math.PI * 2, r = 0.2 + Math.random() * 0.5; pts[i * 3] = Math.cos(a) * r; pts[i * 3 + 1] = 0.55 + Math.random() * 1.6; pts[i * 3 + 2] = Math.sin(a) * r; }
    const particles = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color, size: 0.025, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(particles);

    const phase = Math.random() * 10;
    return {
        group,
        update: t => {
            holder.position.y = 1.55 + Math.sin(t * 1.2 + phase) * 0.06;
            for (const s of spinners) {
                if (s.speed) s.obj.rotation[s.axis] = t * s.speed + phase;
                else s.obj.rotation.x = Math.sin(t * 2 + phase) * 0.5 * (s.obj.position.x < 0 ? 1 : -1);
            }
            ring.rotation.z = t * 0.8;
            particles.rotation.y = t * 0.3;
            // Holographic flicker.
            const f = 0.85 + 0.15 * Math.sin(t * 23 + phase) * Math.sin(t * 7.3);
            k.line.opacity = 0.75 * f + 0.15; k.fill.opacity = 0.14 * f; beamMat.opacity = 0.08 + 0.03 * f;
        },
        dispose: () => {
            group.traverse(o => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Points) o.geometry.dispose(); });
            [k.fill, k.solid, k.line, beamMat, (particles.material as THREE.Material), label.material].forEach(m => m.dispose());
            label.material.map?.dispose();
        },
    };
}
