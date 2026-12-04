# Chronicle Archive

An interactive museum expedition through real and imagined history, from 2006 to 2046. The opening experience introduces the mission, collects a traveller name and a local access phrase, then sends them straight into the time capsule. Paris 2026 is the starting coordinate; the traveller chooses a destination year before the animated jump.

## Start here

```sh
npm install
npm run dev-nolog
```

## Project map

| Path | What lives here |
| --- | --- |
| `src/App.tsx` | Mission briefing, access form, field pass, and traveller identity state |
| `src/PhaserGame.tsx` | React-to-Phaser lifecycle bridge |
| `src/game/main.ts` | Phaser game configuration and scene registration |
| `src/game/EventBus.ts` | Small event bridge for scene readiness |
| `src/game/scenes/` | Phaser scenes; `JourneyPrelude.ts` draws the mission backdrop and `CapsuleCabin.ts` builds the cockpit and travel animation |
| `src/game/components/MuseumExperience.tsx` | Three.js walkable museum, exhibit interactions, arrow-key movement, and live floor map |
| `src/game/data/timelineEvents.ts` | Sourced historical memories and clearly labeled imagined future milestones |
| `public/style.css` | Interface layout, type, responsive rules, and motion preferences |
| `public/assets/` | Static images, audio, and other game assets as the project grows |
| `index.html` | Browser metadata and React mount point |

React handles the mission, traveller access, destination-year selector, exhibit details, and field journal. Phaser draws the opening observatory and capsule. Three.js renders the walkable gallery with exhibit panels, vitrines, lighting, room dividers, and the mini-map. Use ↑/↓ to walk, ←/→ to turn, and F or Enter near an exhibit to inspect it. Shift moves faster; on small screens, use the on-screen arrows. Documented history entries link to sources, while future chapters are labeled as imagined. The access phrase is a prototype field and stays local; the traveller name is kept in `sessionStorage` for the tab session.

## Next useful folders

As the expedition grows, keep story data in `src/game/data/`, reusable interface pieces in `src/game/components/`, and Phaser scene-specific systems beside their scenes. Keep each journey chapter focused on one interaction.
