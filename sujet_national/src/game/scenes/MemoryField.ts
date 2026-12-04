import { Scene } from 'phaser';
import { EventBus } from '../EventBus';

/** First-person view of the archive: memory signals hang in the room above the field tablet. */
export class MemoryField extends Scene {
    private motes: Phaser.GameObjects.Arc[] = [];

    constructor() { super('MemoryField'); }

    create() {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('#101619');

        const atmosphere = this.add.graphics();
        atmosphere.fillGradientStyle(0x172326, 0x172326, 0x111719, 0x101619, 0.96, 0.75, 0.85, 1);
        atmosphere.fillRect(0, 0, width, height);

        // The museum hall recedes to a vanishing point, placing the visitor inside the scene.
        const hall = this.add.graphics();
        hall.lineStyle(2, 0xa9966f, 0.12);
        hall.strokeEllipse(width * 0.5, height * 0.43, width * 0.78, height * 0.58);
        hall.lineStyle(1, 0xd2c199, 0.1);
        hall.strokeEllipse(width * 0.5, height * 0.43, width * 0.65, height * 0.47);
        hall.lineStyle(1, 0xb9b09b, 0.08);
        for (let i = -6; i <= 6; i++) {
            const x = width * 0.5 + i * 27;
            hall.lineBetween(width * 0.5, height * 0.53, x * 1.75 - width * 0.375, height * 0.82);
        }
        for (let i = 0; i < 5; i++) {
            const y = height * (0.56 + i * 0.052);
            hall.lineBetween(width * (0.5 - i * 0.12), y, width * (0.5 + i * 0.12), y);
        }

        // Memory orbs are layered behind the interactive React echo markers.
        for (let i = 0; i < 30; i++) {
            const x = 80 + ((i * 173) % (width - 160));
            const y = 80 + ((i * 89) % (height * 0.48));
            const mote = this.add.circle(x, y, i % 5 === 0 ? 2 : 1, i % 3 === 0 ? 0xe0c68f : 0xc6d0c1, 0.22);
            this.motes.push(mote);
            this.tweens.add({ targets: mote, y: y - 12, alpha: 0.55, duration: 2300 + (i % 6) * 310, yoyo: true, repeat: -1, delay: i * 42, ease: 'Sine.easeInOut' });
        }

        // Forearms enter from the lower corners. The live tablet UI sits inside this frame.
        const arms = this.add.graphics();
        arms.lineStyle(112, 0x303a3b, 0.98);
        arms.lineBetween(0, height, width * 0.205, height * 0.8);
        arms.lineBetween(width, height, width * 0.795, height * 0.8);
        arms.lineStyle(2, 0xbaa67e, 0.34);
        arms.lineBetween(18, height * 0.95, width * 0.19, height * 0.805);
        arms.lineBetween(width - 18, height * 0.95, width * 0.81, height * 0.805);

        const tablet = this.add.graphics();
        tablet.fillStyle(0x0b1012, 0.98);
        tablet.fillRoundedRect(width * 0.155, height * 0.565, width * 0.69, height * 0.39, 34);
        tablet.lineStyle(3, 0x756b56, 0.95);
        tablet.strokeRoundedRect(width * 0.155, height * 0.565, width * 0.69, height * 0.39, 34);
        tablet.lineStyle(1, 0xd0b780, 0.3);
        tablet.strokeRoundedRect(width * 0.166, height * 0.58, width * 0.668, height * 0.354, 26);
        tablet.fillStyle(0x161f21, 0.85);
        tablet.fillRoundedRect(width * 0.176, height * 0.59, width * 0.648, height * 0.33, 19);

        const grips = this.add.graphics();
        grips.fillStyle(0x877968, 0.97);
        grips.fillEllipse(width * 0.164, height * 0.78, 72, 52);
        grips.fillEllipse(width * 0.836, height * 0.78, 72, 52);
        grips.lineStyle(1, 0xe1c98f, 0.35);
        grips.strokeEllipse(width * 0.164, height * 0.78, 72, 52);
        grips.strokeEllipse(width * 0.836, height * 0.78, 72, 52);

        EventBus.emit('current-scene-ready', this);
    }
}
