import { Scene } from 'phaser';
import { EventBus } from '../EventBus';

/** Decorative, procedural observatory surrounding the React mission interface. */
export class JourneyPrelude extends Scene {
    private motes: Phaser.GameObjects.Arc[] = [];
    private departureStarted = false;

    constructor() { super('JourneyPrelude'); }

    create() {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('#101619');
        const art = this.add.graphics();
        // Quiet horizon glow and a fine engraved grid establish the archive room.
        art.fillGradientStyle(0x243438, 0x243438, 0x101619, 0x101619, 0.32, 0.32, 0, 0);
        art.fillRect(width * 0.48, 0, width * 0.52, height);
        art.lineStyle(1, 0x9d8e70, 0.07);
        for (let x = 0; x < width; x += 48) art.lineBetween(x, 0, x, height);
        for (let y = 0; y < height; y += 48) art.lineBetween(0, y, width, y);

        // The time aperture sits on the open side of the composition, behind the copy.
        const cx = width * 0.78;
        const cy = height * 0.51;
        const rings = this.add.graphics();
        [216, 174, 132, 88].forEach((r, i) => {
            rings.lineStyle(i === 0 ? 1 : 2, i === 0 ? 0xc9a970 : 0xd7c6a0, i === 0 ? 0.25 : 0.12 - i * 0.018);
            rings.strokeCircle(cx, cy, r);
        });
        rings.lineStyle(1, 0xdfc98e, 0.3);
        rings.beginPath(); rings.arc(cx, cy, 198, -2.15, 0.75, false); rings.strokePath();
        rings.beginPath(); rings.arc(cx, cy, 152, 0.95, 3.55, false); rings.strokePath();
        const core = this.add.circle(cx, cy, 63, 0x8c7860, 0.06);
        core.setStrokeStyle(1, 0xe2c88c, 0.26);
        this.tweens.add({ targets: core, scale: 1.18, alpha: 0.45, duration: 3800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        const ticks = this.add.graphics().setAlpha(0.28);
        for (let i = 0; i < 72; i++) {
            const a = (i / 72) * Math.PI * 2;
            const inner = i % 6 === 0 ? 211 : 215;
            ticks.lineStyle(1, 0xe0c896, i % 6 === 0 ? 0.65 : 0.3);
            ticks.lineBetween(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner, cx + Math.cos(a) * 219, cy + Math.sin(a) * 219);
        }

        const rng = (n: number) => {
            const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
            return v - Math.floor(v);
        };
        for (let i = 0; i < 52; i++) {
            const x = rng(i + 1) * width;
            const y = rng(i + 100) * height;
            const mote = this.add.circle(x, y, rng(i + 200) > 0.88 ? 1.5 : 0.8, 0xf0ddb2, 0.2 + rng(i + 300) * 0.35);
            this.motes.push(mote);
            this.tweens.add({ targets: mote, y: y - 18 - rng(i + 400) * 50, alpha: 0.08, duration: 3500 + rng(i + 500) * 5000, yoyo: true, repeat: -1, delay: rng(i + 600) * 3000, ease: 'Sine.easeInOut' });
        }

        // A subtle timeline trace ties the ring to the history range.
        const line = this.add.graphics().setAlpha(0.5);
        line.lineStyle(1, 0xc8aa72, 0.35);
        line.lineBetween(width * 0.59, height * 0.84, width * 0.95, height * 0.84);
        [0, 0.48, 1].forEach((t, i) => {
            const x = width * (0.59 + t * 0.36);
            line.lineStyle(1, i === 1 ? 0xe2c98c : 0xc8aa72, 0.55);
            line.lineBetween(x, height * 0.84 - (i === 1 ? 8 : 4), x, height * 0.84 + (i === 1 ? 8 : 4));
        });

        EventBus.emit('current-scene-ready', this);
    }

    beginDeparture() {
        if (this.departureStarted) return;
        this.departureStarted = true;
        this.cameras.main.flash(1000, 219, 197, 147);
        this.tweens.add({ targets: this.motes, alpha: 0, duration: 1100 });
        this.tweens.add({ targets: this.cameras.main, zoom: 1.12, duration: 1800, ease: 'Sine.easeInOut' });
    }
}
