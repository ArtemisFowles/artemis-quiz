// node test/run.js
const assert = require('assert');
const { createState } = require('../js/state.js');
const { makePuzzle, solutions } = require('../js/games/lineup.js');
const { move } = require('../js/games/number-towers.js');

const before = [['x', 'A', 'B', 'C'], [], [], ['y']];
assert.deepStrictEqual(move(before, 0, 3, 3), [['x'], [], [], ['y', 'C', 'B', 'A']], 'lifted blocks land in reverse');
assert.deepStrictEqual(move(before, 0, 4, 1)[1], ['C', 'B', 'A', 'x'], 'a whole tower can move to an empty one');
assert.strictEqual(move(before, 0, 2, 0), before, 'blocks cannot go back on the same tower');
assert.strictEqual(before[0].length, 4, 'the original is left alone, for undo');

const mem = {}, storage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
const s = createState(storage);
s.addTeam(); s.addTeam();
const [a, b] = s.teams().map(t => t.id);
s.apply([{ id: a, points: 100 }, { id: b, lives: -1 }]);
s.apply([{ id: b, lives: -5 }]);
assert.deepStrictEqual(s.active().map(t => t.id), [a], 'a team with no lanterns is knocked out');
assert.strictEqual(createState(storage).teams()[0].points, 100, 'scores survive a reload');
s.undo();
assert.strictEqual(s.teams()[1].lives, 2, 'undo revives');
s.undo();
assert.strictEqual(s.teams()[0].points, 0, 'a whole round is one undo step');

for (let i = 0; i < 5000; i++) {
  const p = makePuzzle();
  assert.deepStrictEqual(solutions(p.statements, p.count), [p.culprit], 'every case has exactly one answer');
}
console.log('All tests passed');
