# Galleon Solenoid

A 2D browser game built with plain HTML, CSS, and JavaScript using a `960x600` HTML5 `<canvas>` with zero external libraries.

## Current Phase
- **Canvas Shapes**: Sunken deck planks/beam, brass-and-iron levers (`1`–`6`), copper-wound solenoids, and animated pin-locks rendered with pure 2D canvas shapes.
- **Controls & Input**: Keys `1`–`6` and scaled canvas lever clicks, `P` pause/resume, `R` reset, and automatic input reset on window `blur`.
- **Loop & States**: Fixed-cap `requestAnimationFrame` delta-time loop (`MAX_DT = 0.033s`) with states `MENU`, `PLAYING`, `PAUSED`, `WIN`, and `LOSE`.

## Project Structure
- `index.html` — Page shell hosting the `960x600` canvas and script imports.
- `style.css` — Layout and styling for the centered game canvas.
- `js/config.js` — Global constants, dimensions, palette, and phase definitions.
- `js/input.js` — Keyboard input listener scaffold.
- `js/entities.js` — Base `Entity` class and `Galleon` entity.
- `js/levels.js` — Definitions for all 5 planned levels.
- `js/game.js` — Core game loop, update logic, and 2D canvas renderer.
- `js/main.js` — Entry point initializing the game on `DOMContentLoaded`.
- `RULES.md` — Project rules and constraints.

## Running
Open `index.html` in any modern web browser.
