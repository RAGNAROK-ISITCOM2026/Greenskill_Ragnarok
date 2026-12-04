import * as THREE from 'three';
import type { TimelineEvent } from '../data/timelineEvents';
import { eraOf, type Era, type EraId } from './eras';
import { paint, PLACARD_FONTS, PLACARD_H, PLACARD_W } from './placards';

/**
 * In-world achievement displays. Each era gets its own physical object
 * (stone stele, CRT monitor, glass panel, hologram projector) and its own
 * reveal effect, all driven by one small shader so the GPU compiles it once.
 */

const vertex = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const fragment = /* glsl */`
uniform sampler2D uDormant;
uniform sampler2D uRevealed;
uniform float uReveal;
uniform float uTime;
uniform int uMode;
uniform vec3 uGlow;
uniform float uBrightness;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
    vec2 uv = vUv;
    float mask; float edge;
    if (uMode == 0) {
        // Ancient: the inscription surfaces from darkness through a dusty dissolve.
        float n = noise(uv * 7.0) * 0.7 + noise(uv * 23.0) * 0.3;
        float t = uReveal * 1.35 - 0.2;
        mask = smoothstep(n - 0.08, n + 0.08, t);
        edge = smoothstep(0.1, 0.0, abs(n - t)) * (1.0 - step(0.999, uReveal));
    } else if (uMode == 1) {
        // Early digital: CRT power-on, a bright line that opens vertically.
        float band = abs(uv.y - 0.5) * 2.0;
        float open = smoothstep(0.0, 1.0, uReveal);
        mask = step(band, open);
        edge = smoothstep(0.04, 0.0, abs(band - open)) * (1.0 - step(0.999, uReveal));
    } else if (uMode == 2) {
        // Present: a diagonal light sweep decrypts the glass.
        float d = (uv.x + (1.0 - uv.y)) * 0.5;
        float t = uReveal * 1.2 - 0.1;
        mask = smoothstep(d - 0.04, d + 0.04, t);
        edge = smoothstep(0.05, 0.0, abs(d - t)) * (1.0 - step(0.999, uReveal));
    } else {
        // Future: materialises bottom-up with horizontal glitch slices.
        float slice = floor(uv.y * 48.0);
        float glitch = (hash(vec2(slice, floor(uTime * 18.0))) - 0.5) * 0.035 * (1.0 - uReveal * 0.85);
        uv.x += glitch * step(0.82, hash(vec2(slice, floor(uTime * 7.0))));
        float t = uReveal * 1.15;
        mask = smoothstep(uv.y - 0.06, uv.y + 0.02, t);
        edge = smoothstep(0.05, 0.0, abs(uv.y - t + 0.02)) * (1.0 - step(0.999, uReveal));
    }
    vec4 a = texture2D(uDormant, uv);
    vec4 b = texture2D(uRevealed, uv);
    vec4 col = mix(a, b, mask);

    if (uMode == 0) {
        col.rgb *= mix(0.8, 1.0, smoothstep(0.0, 0.6, uReveal));
    } else if (uMode == 1) {
        col.rgb *= 0.93 + 0.07 * sin(uv.y * 900.0 + uTime * 8.0);
        col.rgb *= 0.97 + 0.03 * sin(uTime * 55.0);
    } else if (uMode == 2) {
        float sheen = exp(-pow((uv.x + uv.y * 0.35 - fract(uTime * 0.07) * 2.4 + 0.4) * 7.0, 2.0)) * 0.12;
        col.rgb += sheen * col.a;
    } else {
        float scan = 0.78 + 0.22 * sin((uv.y + uTime * 0.12) * 260.0);
        float band = smoothstep(0.0, 0.03, abs(fract(uv.y - uTime * 0.18) - 0.5));
        float flicker = 0.93 + 0.07 * hash(vec2(floor(uTime * 24.0), 3.0));
        col.rgb *= scan * flicker * mix(1.6, 1.0, band);
        col.a *= scan * flicker;
    }
    col.rgb += uGlow * edge * 1.6;
    col.a = max(col.a, edge);
    gl_FragColor = vec4(col.rgb * uBrightness, col.a);
}
`;

export type DisplayKit = {
    time: { value: number };
    anisotropy: number;
    steel: THREE.Material;
    /** Shared materials per era, created once. */
    shared: Record<string, THREE.Material>;
    poolTexture: THREE.Texture;
};

export function createDisplayKit(anisotropy: number, steel: THREE.Material): DisplayKit {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(0.45, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    const poolTexture = new THREE.CanvasTexture(c);

    const beam = document.createElement('canvas'); beam.width = 64; beam.height = 256;
    const bctx = beam.getContext('2d')!;
    const bg = bctx.createLinearGradient(0, 256, 0, 0);
    bg.addColorStop(0, 'rgba(255,255,255,0.75)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
    bctx.fillStyle = bg; bctx.fillRect(0, 0, 64, 256);
    const beamTexture = new THREE.CanvasTexture(beam);

    return {
        time: { value: 0 }, anisotropy, steel, poolTexture,
        shared: {
            stone: new THREE.MeshStandardMaterial({ color: 0x5a5148, roughness: 0.95, metalness: 0 }),
            bronze: new THREE.MeshStandardMaterial({ color: 0xa47a3f, roughness: 0.38, metalness: 1 }),
            bezel: new THREE.MeshStandardMaterial({ color: 0x23232a, roughness: 0.55, metalness: 0.4 }),
            bezelTrim: new THREE.MeshStandardMaterial({ color: 0x8f8a9c, roughness: 0.3, metalness: 0.95 }),
            glassBack: new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false }),
            projector: new THREE.MeshStandardMaterial({ color: 0x1b1830, roughness: 0.3, metalness: 0.9 }),
            beam: new THREE.MeshBasicMaterial({ map: beamTexture, color: 0x62e3ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
            holoRing: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x62e3ff).multiplyScalar(2.2) }),
        },
    };
}

export interface AchievementDisplay {
    id: string;
    era: Era;
    group: THREE.Group;
    update: (t: number, dt: number) => void;
    setRevealed: (revealed: boolean, animate: boolean) => void;
    dispose: () => void;
}

const glowColor = (era: Era) => new THREE.Color(era.palette.glow);

function placardMaterial(event: TimelineEvent, era: Era, kit: DisplayKit) {
    const make = (state: 'dormant' | 'revealed') => {
        const c = document.createElement('canvas'); c.width = PLACARD_W; c.height = PLACARD_H;
        paint(c, state, event, era);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = kit.anisotropy;
        return { c, t };
    };
    const dormant = make('dormant');
    const revealed = make('revealed');
    // Web fonts may finish loading after the museum opens: repaint once they are ready.
    Promise.all(PLACARD_FONTS.map(f => document.fonts.load(f).catch(() => null))).then(() => {
        paint(dormant.c, 'dormant', event, era); dormant.t.needsUpdate = true;
        paint(revealed.c, 'revealed', event, era); revealed.t.needsUpdate = true;
    });
    const transparent = era.id === 'modern' || era.id === 'future';
    const material = new THREE.ShaderMaterial({
        vertexShader: vertex, fragmentShader: fragment,
        uniforms: {
            uDormant: { value: dormant.t }, uRevealed: { value: revealed.t }, uReveal: { value: 0 }, uTime: kit.time,
            uMode: { value: era.shaderMode }, uGlow: { value: glowColor(era) },
            uBrightness: { value: era.id === 'ancient' ? 0.95 : era.id === 'digital' ? 1.05 : era.id === 'modern' ? 1.0 : 1.25 },
        },
        transparent, depthWrite: !transparent, side: era.id === 'future' ? THREE.DoubleSide : THREE.FrontSide,
        blending: era.id === 'future' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    return { material, textures: [dormant.t, revealed.t] };
}

function lightPool(kit: DisplayKit, color: string, w: number, h: number) {
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: kit.poolTexture, color: new THREE.Color(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
}

type Builder = (g: THREE.Group, panel: THREE.Mesh, kit: DisplayKit, era: Era) => { animate?: (t: number, dt: number, reveal: number) => void };

/** Engraved stone stele with a bronze frame and drifting dust. */
const buildAncient: Builder = (g, panel, kit, era) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.15, 0.28), kit.shared.stone); slab.position.z = -0.15; g.add(slab);
    for (const [x, y, w, h] of [[0, 0.88, 2.82, 0.07], [0, -0.88, 2.82, 0.07], [-1.38, 0, 0.07, 1.82], [1.38, 0, 0.07, 1.82]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), kit.shared.bronze); bar.position.set(x, y, 0.02); g.add(bar);
    }
    panel.position.z = 0.012;
    const wash = lightPool(kit, era.palette.pool, 3.8, 3.6); wash.position.z = -0.09; g.add(wash);
    const dust = new THREE.Points(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 40 * 3 }, (_, i) => (i % 3 === 0 ? (Math.random() - 0.5) * 3 : i % 3 === 1 ? (Math.random() - 0.5) * 2.2 : 0.1 + Math.random() * 0.6)), 3)),
        new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.025, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    g.add(dust);
    return { animate: (t) => { dust.position.y = Math.sin(t * 0.4) * 0.08; dust.rotation.z = Math.sin(t * 0.13) * 0.05; } };
};

/** Chunky early-2000s monitor bezel with a power LED. */
const buildDigital: Builder = (g, panel, kit, era) => {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(2.98, 1.98, 0.32), kit.shared.bezel); shell.position.z = -0.17; g.add(shell);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.08), kit.shared.bezel); back.position.z = -0.37; g.add(back);
    for (const [x, y, w, h] of [[0, 0.92, 2.96, 0.04], [0, -0.92, 2.96, 0.04]]) { const trim = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), kit.shared.bezelTrim); trim.position.set(x, y, 0.0); g.add(trim); }
    panel.position.z = 0.002;
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x331111 });
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), ledMat); led.position.set(1.32, -0.95, 0.002); g.add(led);
    const wash = lightPool(kit, era.palette.pool, 3.4, 2.8); wash.position.z = -0.39; (wash.material as THREE.MeshBasicMaterial).opacity = 0.3; g.add(wash);
    const on = new THREE.Color(0x5dff9e).multiplyScalar(2.5), standby = new THREE.Color(0xff5a3a).multiplyScalar(1.5);
    return { animate: (t, _dt, reveal) => { ledMat.color.copy(reveal > 0.5 ? on : standby); if (reveal <= 0.5) ledMat.color.multiplyScalar(0.6 + 0.4 * Math.sin(t * 3)); } };
};

/** Glass panel floating on steel standoffs with a cool light wash. */
const buildModern: Builder = (g, panel, kit, era) => {
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.72, 0.04), kit.shared.glassBack); back.position.z = -0.06; g.add(back);
    for (const x of [-1.25, 1.25]) for (const y of [-0.75, 0.75]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 16), kit.steel); pin.rotation.x = Math.PI / 2; pin.position.set(x, y, -0.18); g.add(pin);
    }
    panel.position.z = 0.0;
    const wash = lightPool(kit, era.palette.pool, 3.6, 3.0); wash.position.z = -0.27; (wash.material as THREE.MeshBasicMaterial).opacity = 0.35; g.add(wash);
    return {};
};

/** Floor projector casting a floating, bobbing hologram with orbiting particles. */
const buildFuture: Builder = (g, panel, kit, era) => {
    const holo = new THREE.Group(); g.add(holo); holo.add(panel);
    const projector = new THREE.Group(); projector.position.y = -2.25 + 0.06; g.add(projector);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.12, 48), kit.shared.projector); projector.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 8, 64), kit.shared.holoRing); ring.rotation.x = Math.PI / 2; ring.position.y = 0.07; projector.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.4, 1.6, 48, 1, true), kit.shared.beam); beam.position.y = 0.86; projector.add(beam);
    const pool = lightPool(kit, era.palette.pool, 2.6, 2.6); pool.rotation.x = -Math.PI / 2; pool.position.y = -0.055; projector.add(pool);
    const count = 70;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { pts[i * 3] = (Math.random() - 0.5) * 2.8; pts[i * 3 + 1] = (Math.random() - 0.5) * 2.0; pts[i * 3 + 2] = (Math.random() - 0.5) * 0.6; }
    const particles = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: 0x9ff0ff, size: 0.03, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    holo.add(particles);
    return {
        animate: (t, _dt, reveal) => {
            holo.position.y = Math.sin(t * 1.3) * 0.06;
            holo.rotation.y = Math.sin(t * 0.5) * 0.06;
            particles.rotation.y = t * 0.15;
            (particles.material as THREE.PointsMaterial).opacity = 0.25 + reveal * 0.6;
            (beam.material as THREE.MeshBasicMaterial).opacity = 0.18 + reveal * 0.22 + Math.sin(t * 9) * 0.02;
            ring.rotation.z = t * 0.8;
        },
    };
};

const BUILDERS: Record<EraId, Builder> = { ancient: buildAncient, digital: buildDigital, modern: buildModern, future: buildFuture };

/**
 * Where a display actually stands on the floor plan for a wall placement [x, z, rotationY]:
 * holograms float in front of the wall, CRTs and glass stand out from it, stone hangs on it.
 */
export function displayAnchor(event: TimelineEvent, [x, z, rot]: [number, number, number]): [number, number] {
    const id = eraOf(event).id;
    const offset = id === 'future' ? 1.1 : id === 'modern' ? 0.18 : id === 'digital' ? 0.3 : 0;
    return [x + Math.sin(rot) * offset, z + Math.cos(rot) * offset];
}

/** Builds one achievement display at a wall placement [x, z, rotationY]. */
export function buildAchievementDisplay(event: TimelineEvent, placement: [number, number, number], kit: DisplayKit): AchievementDisplay {
    const era = eraOf(event);
    const rot = placement[2];
    const group = new THREE.Group();
    const [ax, az] = displayAnchor(event, placement);
    group.position.set(ax, 2.25, az);
    group.rotation.y = rot;
    const { material, textures } = placardMaterial(event, era, kit);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.625), material);
    group.add(panel);
    const { animate } = BUILDERS[era.id](group, panel, kit, era);
    // A floor light pool grounds every display.
    if (era.id !== 'future') {
        const floorPool = lightPool(kit, era.palette.pool, 3.0, 2.0); floorPool.rotation.x = -Math.PI / 2;
        floorPool.position.set(0, -2.242, 0.9); (floorPool.material as THREE.MeshBasicMaterial).opacity = 0.35; group.add(floorPool);
    }

    const uniform = material.uniforms.uReveal;
    let target = 0; let speed = 0;
    return {
        id: event.id, era, group,
        update: (t, dt) => {
            if (uniform.value !== target) {
                uniform.value = speed ? Math.min(1, Math.max(0, uniform.value + Math.sign(target - uniform.value) * dt * speed)) : target;
                if (Math.abs(uniform.value - target) < 0.001) uniform.value = target;
            }
            animate?.(t, dt, uniform.value);
        },
        setRevealed: (revealed, animated) => {
            target = revealed ? 1 : 0;
            speed = animated ? 1 / era.revealSeconds : 0;
            if (!animated) uniform.value = target;
        },
        dispose: () => { textures.forEach(t => t.dispose()); material.dispose(); },
    };
}
