# Artemis Quiz (working title)

A mystery quiz for the classroom board. Teams choose rooms in a manor, solve the logic game inside, win points, and are knocked out when their lanterns run out.

## Run it

Open `index.html` in a browser. There is nothing to install or build.
Teams and scores are kept in that browser only.

Tests: `node test/run.js`

## Number Towers

Sixteen blocks stand in four towers: 2, 3, 5 and 7, each as a plain number (purple), an addition (red), a subtraction (green) and a multiplication (yellow).

A tower is worked from top to bottom: 7, then +3, then ×2 makes 20. It is valid only with a purple number on top and no other purple in it; any other tower is N/A.

One move lifts any number of blocks off the top of a tower and puts them on another, which reverses their order. Teams bid how many moves they need to make the goal on any one tower. The lowest bid goes first (the earlier one, if tied).

The question also gives the height of the tower in the game's own solution. That is a hint, not a rule: the goal counts at any height.

The host can turn on **Tower values** to show each tower's current value. It is off to begin with.

- Goal made: 100 points, plus 50 for using the fewest possible moves. The board stays as they left it.
- Goal missed: lose a lantern, the board goes back, and the next lowest bid tries.

Before each question, `js/games/number-towers-solver.js` makes a pool of up to 16 goals, up to four each needing 3, 4, 5 and 6 moves, and one is picked at random. It checks everything within 5 moves of the current board, so the fewest moves is exact; a 6-move goal is one that check missed and a further random search reached. On the boards tested, every goal from 1 to 100 can be made in 5 moves or fewer, so 5-move goals go up to 200 and 6-move goals up to 300. The blocks and limits are at the top of `js/games/number-towers.js`.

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
