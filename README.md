# Artemis Quiz (working title)

A mystery quiz for the classroom board. Teams choose rooms in a manor, solve the logic game inside, win points, and are knocked out when their lanterns run out.

## Run it

Open `index.html` in a browser. There is nothing to install or build.
Teams and scores are kept in that browser only.

Tests: `node test/run.js`

## Add a game

1. Create `js/games/my-game.js`:

   ```js
   Artemis.register({
     id: 'my-game',            // letters, digits, hyphens; not home, teams, rooms or results
     title: 'My Game',
     blurb: 'One line for the door.',
     mount(el, api) {
       // Draw the game inside el.
     },
   });
   ```

2. Add its `<script>` line to `index.html`, above `app.js`.

It takes the next locked door. `mount` is given:

- `api.teams()`: the teams still in play (`id`, `name`, `colour`, `points`, `lives`)
- `api.finish([{ id, points: 100 }, { id, lives: -1 }])`: score the round, once, as a single undo step
- `api.replay()`: start the game again

Use `Artemis.esc()` on team names before putting them in HTML.

## Not built yet

Joining from student laptops. That needs a shared server, as scores now live in one browser.
