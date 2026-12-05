# Grid games

Hidden mini games on the portfolio timeline. A visitor types a 5-letter word anywhere on the page (`snake`, `dodge`) and the game takes over the grid.

Adding a game is one file: `src/games/<word>.astro`. `Layout.astro` mounts every `.astro` file in this folder. GridEcho echoes the letters of your word as they are typed, the keyboard nav pad turns off while your game runs, and only one game can run at a time. You do not touch any other file.

## What the engine already does

`src/utils/grid-arena.ts` handles everything around the game:

- the board, snapped to the page grid and resized with the window
- the intro (your word in the pixel font, a diagonal sweep, a jingle) and the outro
- the score card, the game over text, flash and shake, and the particles
- the keys `esc` (quit), `h` (hide the project cards) and `space` (skip the intro, replay after game over)

Your file only holds game state, rules and drawing.

## Quick start

Copy this into `src/games/chase.astro`, run `bun run dev`, click the page and type `chase`.

```astro
---
import GridGameShell from '../components/GridGameShell.astro'
---

<GridGameShell word="chase" />

<script>
  import { play } from '../utils/sound.ts'
  import { createArena, DIRS8, type Arena } from '../utils/grid-arena.ts'

  let arena: Arena | null = null
  let target = { x: 0, y: 0 }
  let left = 0
  let px = -1
  let py = -1

  function jump() {
    if (!arena) return
    target = { x: Math.floor(Math.random() * arena.cols), y: Math.floor(Math.random() * arena.rows) }
    left = Math.max(800, 3000 - arena.score * 100)
  }

  arena = createArena({
    word: 'chase',
    hintIdle: 'touch the square with the mouse · esc quits',
    hintDead: 'space to replay · esc to quit',
    reset: jump,
    wrap() {
      if (!arena) return
      target.x = Math.min(target.x, arena.cols - 1)
      target.y = Math.min(target.y, arena.rows - 1)
    },
    simulate(now, dtMs) {
      if (!arena) return
      left -= dtMs
      if (left <= 0) return arena.gameOver(now)
      if (px < 0) return
      const { sx, sy } = arena.toSub(px, py)
      if (Math.floor(sx / 5) !== target.x || Math.floor(sy / 5) !== target.y) return
      for (const [dx, dy] of DIRS8) arena.spawn(target.x, target.y, dx, dy, 2, 2, now)
      arena.setScore(arena.score + 1)
      play('splash', 1 + arena.score * 0.05)
      jump()
    },
    renderEntities({ ctx, cell, x0, y0 }, _now, revealU, hideU) {
      const u = (target.x + target.y) * 5
      if (u > revealU || u <= hideU) return
      ctx.fillRect(x0 + target.x * cell, y0 + target.y * cell, cell, cell)
    },
  })

  addEventListener('pointermove', (e) => {
    px = e.clientX
    py = e.clientY
  })
</script>
```

`snake.astro` (keyboard, fixed time step, touch swipes) and `dodge.astro` (pointer, sub-pixel collisions) are the two full examples.

## The word

- Exactly 5 letters, `a` to `z`. The intro title, the key buffer and GridEcho's levels are sized for 5.
- Unique: `createArena` throws if the word is malformed or already taken.
- The file name, the `word` prop of `GridGameShell` and the `word` option of `createArena` are the same string. The shell uses it for the DOM ids the engine looks up.

## Coordinates

The board is `cols × rows` cells. A cell is 70 CSS px, half a page grid cell, and splits into 5 × 5 sub-pixels.

| Unit      | Range                  | Use                                                  |
| :-------- | :--------------------- | :--------------------------------------------------- |
| cell      | `0..cols-1, 0..rows-1` | grid games (snake, the chase example)                |
| sub-pixel | `0..cols*5-1`          | finer motion and collisions (dodge)                  |
| device px | canvas pixels          | drawing only: `x0 + subX * sub`, `y0 + cellY * cell` |

`arena.toSub(clientX, clientY)` converts a pointer position to sub-pixels (`sx`, `sy`, can be negative or out of the board).

## `createArena(options)`

| Option                                       | Required | Called                                                                                                                                                               |
| :------------------------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `word`                                       | yes      | see above                                                                                                                                                            |
| `hintIdle`, `hintDead`                       | yes      | text under the score while playing, after game over                                                                                                                  |
| `reset()`                                    | yes      | on every start and replay, after the board is measured and the score is back to 0. Build the initial state here.                                                     |
| `simulate(now, dtMs)`                        | yes      | every frame from the moment the intro title starts clearing, never after game over. `dtMs` is capped at 100. For a fixed step, accumulate `dtMs` like `snake.astro`. |
| `renderEntities(board, now, revealU, hideU)` | yes      | every frame, including the intro and outro sweeps. Fill and stroke style are already `#000`.                                                                         |
| `wrap()`                                     | no       | every frame while active, after the board is measured. Clamp or wrap your entities here so a smaller window does not leave them off the board.                       |
| `onKey(key)`                                 | no       | on keydown while the game runs, with `e.key` lowercased (`arrowup`, `w`). Return `true` when you handle it, the engine then calls `preventDefault`.                  |
| `cleanup()`                                  | no       | after the outro, when the player quits. Drop large state here.                                                                                                       |

`board` is `{ ctx, cell, x0, y0, cols, rows, sub }`: the 2D context, the cell and sub-pixel sizes in device px, and the board origin.

`revealU` and `hideU` drive the diagonal sweep of the intro and outro. They are positions on the `sx + sy` diagonal, in sub-pixels. Skip any pixel where `sx + sy > revealU || sx + sy <= hideU`. During play they are `Infinity` and `-Infinity`, so the check costs nothing.

## The `Arena` object

| Member                             | What it does                                                                                       |
| :--------------------------------- | :------------------------------------------------------------------------------------------------- |
| `cols`, `rows`, `dpr`              | current board size and device pixel ratio                                                          |
| `score`, `setScore(n)`             | read and write the score shown on the card                                                         |
| `gameOver(now)`                    | ends the round: flash, shake, game over text, `close` sound                                        |
| `spawn(x, y, dx, dy, ox, oy, now)` | one particle from cell `x, y` at sub-pixel offset `ox, oy` (0 to 4), moving `dx, dy` (use `DIRS8`) |
| `toSub(clientX, clientY)`          | pointer position to sub-pixels                                                                     |
| `active`, `dead`                   | guards for your own listeners                                                                      |
| `restart()`, `skipIntro()`         | for inputs the engine does not handle, like a tap or a pointer move                                |
| `ui.card`, `ui.title`, `ui.sub`    | the score card elements, for a bump animation on score                                             |

## Your own listeners

The engine handles the keyboard. For pointer or touch input, add listeners on `window` in your script and return early unless `arena.active` is true. Another game may be running, and your listener stays attached all the time.

## Sound

`play(name, pitch, volume)` from `src/utils/sound.ts`. Names: `hover`, `open`, `close`, `nav`, `click`, `splash`, `ripple`. Pitch is clamped to 0.5 to 2, so raising it with the score is the usual feedback. Mute and the sound palette are handled for you. Try sounds on `/sfx`.

## Style rules

- Black on a transparent canvas, nothing else. The grid and the cards stay visible behind the game.
- Square pixels on the sub-pixel grid: `fillRect` and `strokeRect`, no anti-aliased shapes, no images, no text on the canvas.
- Motion in steps (blinks, jumps, `steps()` easing), like the rest of the site.
- One file, no new dependency.

## Pull request checklist

- [ ] `bun run dev`, type the word: the intro plays and the game starts.
- [ ] Score, game over, `space` to replay, `esc` to quit, and `esc` during the intro.
- [ ] Resize the window mid-game: nothing ends up off the board.
- [ ] Type another game's word while yours runs: nothing happens.
- [ ] `bunx prettier --write src/games` and `bun run build` pass.
- [ ] A short screen recording in the PR description.
