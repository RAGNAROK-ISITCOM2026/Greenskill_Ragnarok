import { JourneyPrelude } from './scenes/JourneyPrelude';
import { CapsuleCabin } from './scenes/CapsuleCabin';
import { AUTO, Game, Scale } from 'phaser';

//  Find out more information about the Game Config at:
//  https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: 1600,
    height: 900,
    parent: 'game-container',
    backgroundColor: '#101619',
    scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
    scene: [JourneyPrelude, CapsuleCabin]
};

const StartGame = (parent: string) => {

    return new Game({ ...config, parent });

}

export default StartGame;
