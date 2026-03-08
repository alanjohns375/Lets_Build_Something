# Snake Game

Minimal classic Snake implementation (no external dependencies).

## Run

1. Start a static server from this folder.
   - Python: `python -m http.server 5173`
   - Node (if installed): `npx serve .`
2. Open `http://localhost:5173`.

## Controls

- Move: Arrow keys or `W/A/S/D`
- Pause/Resume: `Space` or `Pause` button
- Restart: `Restart` button
- Restart after game over: `Enter`

## Manual Verification Checklist

- Snake moves on a fixed grid tick and cannot reverse directly into itself.
- Crossing an edge wraps the snake to the opposite side.
- Food spawns on free cells only and score increments by 1 per food.
- Snake grows by one segment when eating food.
- Hitting the snake body triggers game-over overlay and stops progress.
- Pause/resume works from keyboard and button.
- Restart resets score, snake length, and game-over/paused state.
- On-screen direction buttons (`U/L/D/R`) steer correctly.

## Notes

- This repo did not include an existing test runner, so no automated tests were added.
- Core deterministic game logic is isolated in `snake-logic.js`.