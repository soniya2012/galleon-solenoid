# Galleon Solenoid

A 2D browser game built with plain HTML, CSS, and JavaScript using a `960x600` HTML5 `<canvas>` with zero external libraries.

## Current Phase
- **Title Only**: Renders the animated **GALLEON SOLENOID** title screen on a `960x600` canvas.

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
