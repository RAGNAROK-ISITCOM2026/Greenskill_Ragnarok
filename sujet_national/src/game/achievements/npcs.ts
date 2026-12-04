import * as THREE from 'three';

/**
 * Museum visitors and a holographic guide. They walk simple patrol loops,
 * stop and turn toward the player when spoken to, and share hints.
 */
export type NpcInfo = { id: string; name: string; role: string; lines: string[] };

type NpcDef = NpcInfo & { path: [number, number][]; speed: number; look: { coat: number; skin: number; hair: number; holo?: boolean } };

const NPC_DEFS: NpcDef[] = [
    {
        id: 'ada', name: 'Ada', role: 'Holographic guide', speed: 0.9, look: { coat: 0x62e3ff, skin: 0x9ff0ff, hair: 0x62e3ff, holo: true },
        path: [[-1.6, 9], [-1.6, -3.6], [1.6, -3.6], [1.6, 9]],
        lines: [
            'Welcome to the Human Archive. Every display is waiting to be discovered: walk up and press F.',
            'Each era speaks its own language: stone, cathode rays, glass and light.',
            'Challenges appear when you least expect them. Answer well and your score jumps.',
            'The futures wing is beyond the second arch. Its last door leads somewhere no one has been.',
        ],
    },
    {
        id: 'yasmine', name: 'Yasmine', role: 'History student', speed: 0.75, look: { coat: 0xb85c3c, skin: 0xc68e6a, hair: 0x2a1a12 },
        path: [[-8, 9.5], [-8, -3.6], [-2.5, -3.6], [-2.5, 9.5]],
        lines: [
            'I am writing my thesis on 2012: the Higgs boson and CRISPR in the same year!',
            'The 2006 screen powers on just like my grandparents’ old monitor.',
            'Did you know the BICEP2 signal turned out to be space dust?',
        ],
    },
    {
        id: 'omar', name: 'Omar', role: 'Quantum engineer', speed: 0.85, look: { coat: 0x2f4a7a, skin: 0x8d5a3b, hair: 0x111111 },
        path: [[8, -6.6], [8, -12.3], [2.4, -12.3], [2.4, -6.6]],
        lines: [
            'Transformers in 2017… everything after that grew from one paper.',
            'Wait until you reach 2034. My whole field changed overnight.',
            'Someone outside keeps sending records to the journal with curl. Strange times.',
        ],
    },
    {
        id: 'lina', name: 'Lina', role: 'Archivist of the Resistance', speed: 0.7, look: { coat: 0x3d6b4f, skin: 0xe0b08a, hair: 0x6b3b1e },
        path: [[-2.2, -15.2], [-2.2, -25.4], [2.2, -25.4], [2.2, -15.2]],
        lines: [
            'In 2045 we refused to rent our intelligence. This archive is what we built instead.',
            'The holograms here are recordings from the years ahead. Treat them gently.',
            'The portal at the end… they say it opened in 2046. Nobody knows what is on the other side.',
        ],
    },
    {
        id: 'karim', name: 'Karim', role: 'Young visitor', speed: 1.1, look: { coat: 0xffb347, skin: 0xb77a55, hair: 0x1d120b },
        path: [[8.2, 9.5], [8.2, -3.6], [2.6, -3.6], [2.6, 9.5]],
        lines: [
            'The phone hologram spins! Have you seen the flying taxi in the last room?',
            'I found three exhibits already. Race you to the end!',
        ],
    },
];

export type Npc = NpcInfo & { position: THREE.Vector3 };

export type NpcCrowd = {
    npcs: Npc[];
    /** Moves everyone along; `player` makes nearby NPCs stop and face the player. */
    update: (dt: number, t: number, player: THREE.Vector3) => void;
    dispose: () => void;
};

export function buildNpcs(scene: THREE.Scene): NpcCrowd {
    const geos = {
        body: new THREE.CapsuleGeometry(0.2, 0.55, 4, 12),
        head: new THREE.SphereGeometry(0.13, 16, 12),
        hair: new THREE.SphereGeometry(0.135, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        leg: new THREE.BoxGeometry(0.1, 0.72, 0.12),
        arm: new THREE.BoxGeometry(0.08, 0.55, 0.08),
        shadow: new THREE.CircleGeometry(0.32, 20),
    };
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });
    const materials: THREE.Material[] = [shadowMat];
    const trousers = new THREE.MeshStandardMaterial({ color: 0x1d1a26, roughness: 0.8 }); materials.push(trousers);

    const walkers = NPC_DEFS.map(def => {
        const holo = def.look.holo;
        const mat = (color: number, rough = 0.7) => {
            const m = holo
                ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })
                : new THREE.MeshStandardMaterial({ color, roughness: rough });
            materials.push(m); return m;
        };
        const coat = mat(def.look.coat), skin = mat(def.look.skin, 0.6), hair = mat(def.look.hair, 0.9);
        const root = new THREE.Group(); scene.add(root);
        const body = new THREE.Mesh(geos.body, coat); body.position.y = 1.12; root.add(body);
        const head = new THREE.Mesh(geos.head, skin); head.position.y = 1.62; root.add(head);
        const hairCap = new THREE.Mesh(geos.hair, hair); hairCap.position.y = 1.64; root.add(hairCap);
        const legs = [-0.08, 0.08].map(x => {
            const pivot = new THREE.Group(); pivot.position.set(x, 0.78, 0); root.add(pivot);
            const leg = new THREE.Mesh(geos.leg, holo ? coat : trousers); leg.position.y = -0.38; pivot.add(leg); return pivot;
        });
        const arms = [-0.27, 0.27].map(x => {
            const pivot = new THREE.Group(); pivot.position.set(x, 1.38, 0); root.add(pivot);
            const arm = new THREE.Mesh(geos.arm, coat); arm.position.y = -0.27; pivot.add(arm); return pivot;
        });
        if (!holo) { const s = new THREE.Mesh(geos.shadow, shadowMat); s.rotation.x = -Math.PI / 2; s.position.y = 0.008; root.add(s); }
        else root.position.y = 0.08;
        const [sx, sz] = def.path[0];
        root.position.x = sx; root.position.z = sz;
        return { def, root, legs, arms, target: 1, phase: Math.random() * 6, talking: false };
    });

    const npcs: Npc[] = walkers.map(w => ({ id: w.def.id, name: w.def.name, role: w.def.role, lines: w.def.lines, position: w.root.position }));
    const tmp = new THREE.Vector3();

    return {
        npcs,
        update: (dt, t, player) => {
            for (const w of walkers) {
                const p = w.root.position;
                const near = Math.hypot(player.x - p.x, player.z - p.z) < 2.2;
                let moving = false;
                if (near) {
                    // Stop and turn toward the visitor.
                    const want = Math.atan2(player.x - p.x, player.z - p.z);
                    w.root.rotation.y += Math.atan2(Math.sin(want - w.root.rotation.y), Math.cos(want - w.root.rotation.y)) * Math.min(1, dt * 6);
                } else {
                    const [tx, tz] = w.def.path[w.target];
                    tmp.set(tx - p.x, 0, tz - p.z);
                    const d = tmp.length();
                    if (d < 0.1) w.target = (w.target + 1) % w.def.path.length;
                    else {
                        const step = Math.min(d, w.def.speed * dt);
                        p.x += (tmp.x / d) * step; p.z += (tmp.z / d) * step;
                        const want = Math.atan2(tmp.x, tmp.z);
                        w.root.rotation.y += Math.atan2(Math.sin(want - w.root.rotation.y), Math.cos(want - w.root.rotation.y)) * Math.min(1, dt * 5);
                        moving = true;
                    }
                }
                const swing = moving ? Math.sin(t * w.def.speed * 7 + w.phase) * 0.5 : 0;
                w.legs[0].rotation.x += (swing - w.legs[0].rotation.x) * Math.min(1, dt * 10);
                w.legs[1].rotation.x += (-swing - w.legs[1].rotation.x) * Math.min(1, dt * 10);
                w.arms[0].rotation.x += (-swing * 0.7 - w.arms[0].rotation.x) * Math.min(1, dt * 10);
                // A small wave while talking.
                const wave = near ? -2.4 + Math.sin(t * 6) * 0.3 : swing * 0.7;
                w.arms[1].rotation.x += (wave - w.arms[1].rotation.x) * Math.min(1, dt * 8);
                if (w.def.look.holo) w.root.position.y = 0.08 + Math.sin(t * 2 + w.phase) * 0.04;
            }
        },
        dispose: () => {
            walkers.forEach(w => scene.remove(w.root));
            Object.values(geos).forEach(g => g.dispose());
            materials.forEach(m => m.dispose());
        },
    };
}
