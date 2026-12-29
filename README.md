# Galleon Solenoid

A 2D browser game built with plain HTML, CSS, and vanilla JavaScript on a `960x600` HTML5 `<canvas>` with zero external libraries.

## How to Run
Open `index.html` directly in any modern web browser. No build step or server is required.

## Controls
- **`ENTER`**: Start the selected level from `MENU`, or restart from `WIN` / `LOSE`.
- **`1`–`6` or Click Levers**: Pulse the solenoid (triggers magnetic pulse with `0.3s` cooldown). On `MENU`, `1`–`5` selects and starts any unlocked level.
- **`P`**: Pause / Resume game.
- **`R`**: Reset the current level (water, levers, locks, lives, ballast, timer, and hints).
- **`M`**: Mute / Unmute Web Audio beeps.
- **`H` / `ESC`**: Toggle the How to Play screen on `MENU`.

## Levels (5 Total)
1. **Harbor Ignition** — `3` levers, `1` lock, still ballast, guided hint.
2. **Copper Reef** — `4` levers, `2` locks (two lanes), rising water (`8s`), tighter timing (`220ms`).
3. **Magnetic Squall** — `5` levers, `5` locks ordered `[1, 3, 5, 2, 4]`, sliding ballast.
4. **Ironclad Strait** — `6` levers, `3` locks, one-use water **PUMP** on lever `4`.
5. **Solenoid Spire** — `6` levers, `4` locks (split lanes), faster rhythm, moving ballast, rising water, and one-use **PUMP** on lever `4`.

## Features & Rules
- 2D `<canvas>` only (`960x600`), plain JS, no libraries.
- Single `requestAnimationFrame` delta-time loop capped at `0.033s`.
- States: `MENU`, `PLAYING`, `PAUSED`, `WIN`, `LOSE`.
- Scaled canvas pointer mapping and automatic input reset on window `blur`.
- Rising water every interval with warning; floods lowest levers (flooding a locked lever triggers `LOSE`).
- Sliding ballast on visible iron rail tracks; pulsing a blocked plunger costs `1` of `3` lives.
- Per-level unlock order and best scores persisted via `localStorage` inside `try/catch`.
- Web Audio synthesized beeps (no audio files) unlocked after the first user gesture.
- Electric arcs, rising bubbles, dual-layer water wave, and smooth lock opening animations.

## Project Structure
- `index.html` — Page shell hosting the `960x600` canvas and script imports.
- `style.css` — Layout and styling for the centered canvas.
- `js/config.js` — Global constants, dimensions, palette, timing, and state definitions.
- `js/input.js` — Keyboard, scaled pointer click, and window `blur` reset handler.
- `js/entities.js` — Base `Entity` class and animated `Galleon`.
- `js/levels.js` — All 5 level configurations (levers, locks, timing, water, ballast, pump, hints).
- `js/game.js` — Core single-loop game engine, physics/logic, Web Audio, persistence, HUD, and 2D renderer.
- `js/main.js` — Entry point initializing and cleaning up the game.
- `RULES.md` — Project rules and constraints.
