// node test/run.js
const assert = require('assert');
const { createState } = require('../js/state.js');
const { makePuzzle, solutions } = require('../js/games/lineup.js');
const { move, total, goalId, readGoal, meets, search, probe, route } = require('../js/games/number-towers-solver.js');

const before = [['x', 'A', 'B', 'C'], [], [], ['y']];
assert.deepStrictEqual(move(before, 0, 3, 3), [['x'], [], [], ['y', 'C', 'B', 'A']], 'lifted blocks land in reverse');
assert.deepStrictEqual(move(before, 0, 4, 1)[1], ['C', 'B', 'A', 'x'], 'a whole tower can move to an empty one');
assert.strictEqual(move(before, 0, 2, 0), before, 'blocks cannot go back on the same tower');
assert.strictEqual(before[0].length, 4, 'the original is left alone, for undo');

const tower = (...topToBottom) => topToBottom.reverse();
assert.strictEqual(total(tower('7', '+3', '×2')), 20, 'worked from top to bottom');
assert.strictEqual(total(tower('7', '×2', '+3')), 17);
assert.strictEqual(total(tower('+3', '7')), null, 'must have a plain number on top');
assert.strictEqual(total(tower('7', '+3', '4')), null, 'only one plain number');
assert.strictEqual(total(tower('5')), 5);
assert.strictEqual(total([]), null);

assert.deepStrictEqual(readGoal(goalId(-9, 5)), { total: -9, height: 5 });
assert.ok(meets(tower('7', '+3', '×2'), goalId(20, 3)));
assert.ok(!meets(tower('7', '+3', '×2'), goalId(20, 4)), 'the height must match too');

function solve(board, maxMoves) {
  const g = search(board, maxMoves);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}
// Check the solver against a plain search with none of its shortcuts.
const board = [['7', '+3', '×2'], ['4', '−5'], ['+6', '×3'], ['−1']];
const plain = new Map();
let layer = [board];
const seen = new Set([JSON.stringify(board)]);
for (let d = 0; d <= 3; d++) {
  const next = [];
  for (const b of layer) {
    b.forEach(t => {
      const v = total(t), id = goalId(v, t.length);
      if (v !== null && !plain.has(id)) plain.set(id, d);
    });
    for (let f = 0; f < 4; f++) for (let c = 1; c <= b[f].length; c++) for (let t = 0; t < 4; t++) {
      const after = move(b, f, c, t), k = JSON.stringify(after);
      if (!seen.has(k)) { seen.add(k); next.push(after); }
    }
  }
  layer = next;
}
const result = solve(board, 5);
const shallow = new Map([...result.found].filter(([, f]) => f.moves <= 3).map(([v, f]) => [v, f.moves]));
assert.deepStrictEqual([...shallow].sort(), [...plain].sort(), 'fewest moves agrees with the plain search');
for (const [goal, f] of result.found) {
  const moves = route(board, result, goal);
  assert.strictEqual(moves.length, f.moves);
  const end = moves.reduce((b, m) => move(b, m.from, m.count, m.to), board);
  assert.ok(end.some(t => meets(t, goal)), 'every solution makes its number at its height');
}

// The real 16 blocks: a goal found by probe() needs exactly one move more than the search.
const full = [['×7', '−2'], ['+2', '2', '−3', '×5'], ['+7', '×3', '5'], ['+3', '×2', '7', '−7', '+5', '3', '−5']];
const nearer = solve(full, 3), further = solve(full, 4);
nearer.found.forEach((f, v) => assert.strictEqual(further.found.get(v).moves, f.moves));
const hunt = probe(nearer, id => readGoal(id).total >= 1 && readGoal(id).total <= 100);
let hit;
do hit = hunt.next(); while (!hit.done);
assert.strictEqual(further.found.get(hit.value).moves, 4);
const four = route(full, nearer, hit.value);
assert.strictEqual(four.length, 4);
assert.ok(four.reduce((b, m) => move(b, m.from, m.count, m.to), full).some(t => meets(t, hit.value)));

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
