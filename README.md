# Artemis Quiz (working title)

A mystery quiz for the classroom board. Teams choose rooms in a manor, solve the logic game inside, win points, and are knocked out when their lanterns run out.

## Run it

Open `index.html` in a browser. There is nothing to install or build.
Teams and scores are kept in that browser only.

Tests: `node test/run.js`

## Number Towers

Eight blocks stand in four towers. A tower is worked from top to bottom: 7, then +3, then ×2 makes 20. It has a total only if it starts with a plain number and holds no other.

One move lifts any number of blocks off the top of a tower and puts them on another, which reverses their order. Teams bid how many moves they need to make the goal on any one tower. The lowest bid goes first (the earlier one, if tied).

- Goal made: 100 points, plus 50 for using the fewest possible moves. The board stays as they left it.
- Goal missed: lose a lantern, the board goes back, and the next lowest bid tries.

Before each question, `js/games/number-towers-solver.js` searches every board reachable from the current one, so the fewest moves for each goal is exact. Goals need 2 to 7 moves. The blocks and limits are at the top of `js/games/number-towers.js`. Eight blocks give 381,360 boards; nine give 3.4 million, which is too slow to search between questions.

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
- `api.score([{ id, points: 100 }, { id, lives: -1 }])`: score a round, as a single undo step
- `api.replay()`: start the game again

Use `Artemis.esc()` on team names before putting them in HTML.

## Not built yet

Joining from student laptops. That needs a shared server, as scores now live in one browser.
