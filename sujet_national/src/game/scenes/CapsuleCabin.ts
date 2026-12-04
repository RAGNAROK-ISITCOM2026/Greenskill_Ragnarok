import { BlendModes, Scene } from 'phaser';
import { EventBus } from '../EventBus';

type Streak = { angle: number; dist: number; speed: number; color: number; width: number };

const COLORS = [0x62e3ff, 0xffb347, 0xb98cff, 0xffd98a, 0xff7b3a];

/** Neon chronocapsule: a warp tunnel of light streaks over a glowing horizon grid. */
export class CapsuleCabin extends Scene {
    private streaks: Streak[] = [];
    private warp!: Phaser.GameObjects.Graphics;
    private grid!: Phaser.GameObjects.Graphics;
    private rings: Phaser.GameObjects.Arc[] = [];
    private warpFactor = 1;
    private gridOffset = 0;
    private reducedMotion = false;

    constructor() { super('CapsuleCabin'); }

    create() {
        const { width, height } = this.scale;
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.warpFactor = 1;
        this.streaks = [];
        this.rings = [];
        this.cameras.main.setBackgroundColor('#07061a');

        const sky = this.add.graphics();
        sky.fillGradientStyle(0x07061a, 0x07061a, 0x2a1450, 0x2a1450, 1, 1, 1, 1);
        sky.fillRect(0, 0, width, height * 0.62);
        sky.fillGradientStyle(0x2a1450, 0x2a1450, 0x0a0618, 0x0a0618, 1, 1, 1, 1);
        sky.fillRect(0, height * 0.62, width, height * 0.38);

        // Horizon glow behind the tunnel mouth.
        const cx = width / 2;
        const cy = height * 0.48;
        for (let i = 6; i > 0; i--) this.add.circle(cx, cy, 60 + i * 55, i % 2 ? 0xff7b3a : 0x7b4dff, 0.035);

        // Concentric portal rings that pulse outward.
        for (let i = 0; i < 4; i++) {
            const ring = this.add.circle(cx, cy, 90, 0x000000, 0).setStrokeStyle(2, i % 2 ? 0x62e3ff : 0xffb347, 0.5);
            this.rings.push(ring);
            if (!this.reducedMotion) {
                this.tweens.add({ targets: ring, scale: 6, alpha: 0, duration: 4800, delay: i * 1200, repeat: -1, ease: 'Quad.easeIn' });
            }
        }

        this.grid = this.add.graphics();
        this.warp = this.add.graphics().setBlendMode(BlendModes.ADD);

        for (let i = 0; i < 170; i++) this.streaks.push(this.spawn(true));

        EventBus.emit('current-scene-ready', this);
    }

    private spawn(anywhere = false): Streak {
        return {
            angle: Math.random() * Math.PI * 2,
            dist: anywhere ? 20 + Math.random() * 900 : 10 + Math.random() * 40,
            speed: 0.4 + Math.random() * 1.2,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            width: Math.random() > 0.85 ? 2.5 : 1.2
        };
    }

    update(_time: number, delta: number) {
        const { width, height } = this.scale;
        const cx = width / 2;
        const cy = height * 0.48;
        const dt = Math.min(delta, 50) / 16.67;
        const motion = this.reducedMotion ? 0.15 : 1;

        // Synthwave floor: perspective lines plus horizontal bands that scroll toward the viewer.
        const horizon = height * 0.62;
        this.gridOffset = (this.gridOffset + 0.012 * dt * this.warpFactor * motion) % 1;
        this.grid.clear();
        for (let i = -14; i <= 14; i++) {
            this.grid.lineStyle(1.5, 0xb98cff, 0.28);
            this.grid.lineBetween(cx + i * 18, horizon, cx + i * 150, height);
        }
        for (let k = 0; k < 12; k++) {
            const t = (k + this.gridOffset) / 12;
            const y = horizon + (height - horizon) * t * t;
            this.grid.lineStyle(1.5, 0xff7b3a, 0.12 + t * 0.4);
            this.grid.lineBetween(0, y, width, y);
        }
        this.grid.lineStyle(2, 0xffb347, 0.8);
        this.grid.lineBetween(0, horizon, width, horizon);

        // Warp streaks accelerate as they leave the centre.
        this.warp.clear();
        for (const s of this.streaks) {
            const step = s.speed * (1 + s.dist / 120) * dt * this.warpFactor * motion;
            s.dist += step;
            if (s.dist > 1100) Object.assign(s, this.spawn());
            const tail = Math.max(4, step * (this.warpFactor > 1 ? 9 : 5));
            const x1 = cx + Math.cos(s.angle) * s.dist;
            const y1 = cy + Math.sin(s.angle) * s.dist;
            const x0 = cx + Math.cos(s.angle) * (s.dist - tail);
            const y0 = cy + Math.sin(s.angle) * (s.dist - tail);
            this.warp.lineStyle(s.width, s.color, Math.min(0.9, s.dist / 320));
            this.warp.lineBetween(x0, y0, x1, y1);
        }
    }

    beginTravel(_year: number) {
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.cameras.main.flash(reducedMotion ? 80 : 500, 255, 190, 120);
        if (reducedMotion) return;
        this.tweens.addCounter({ from: 1, to: 14, duration: 1500, ease: 'Cubic.easeIn', onUpdate: tw => { this.warpFactor = tw.getValue() ?? 1; } });
        this.tweens.add({ targets: this.cameras.main, zoom: 1.12, duration: 1600, ease: 'Sine.easeIn' });
    }
}
