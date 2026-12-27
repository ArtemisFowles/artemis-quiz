// The maths behind Number Towers. No DOM in here, so it can be tested in Node.
//
// A block's face is a plain number ("7") or an operation ("+3", "−2", "×2").
// A tower is a list of faces from bottom to top. It is worked from top to bottom, in order.
(function (root) {
  function move(towers, from, count, to) {
    if (from === to || count < 1 || count > towers[from].length) return towers;
    const keep = towers[from].length - count;
    const lifted = towers[from].slice(keep).reverse();
    return towers.map((t, i) => i === from ? t.slice(0, keep) : i === to ? [...t, ...lifted] : t);
  }

  const parse = face => /^\d/.test(face) ? { op: '', n: +face } : { op: face[0], n: +face.slice(1) };

  const apply = (sum, { op, n }) => op === '+' ? sum + n : op === '−' ? sum - n : sum * n;

  // A tower is valid only with a plain number on top and no other in it. Anything else
  // has no total (null).
  function total(tower) {
    const [top, ...rest] = tower.map(parse).reverse();
    if (!top || top.op || rest.some(b => !b.op)) return null;
    return rest.reduce(apply, top.n);
  }

  // A goal is a total made by a tower of a certain height. The two are packed into one
  // whole number, so that goals can be looked up quickly.
  const goalId = (sum, height) => sum * 32 + height;
  const readGoal = id => {
    const height = ((id % 32) + 32) % 32;
    return { total: (id - height) / 32, height };
  };
  const meets = (tower, id) => {
    const sum = total(tower);
    return sum !== null && goalId(sum, tower.length) === id;
  };

  // Which tower is which makes no difference to the totals, so boards that differ only in
  // the order of their towers count as one. There are always four towers, so a fixed set
  // of swaps sorts them; far quicker than sort().
  function keyOf([a, b, c, d]) {
    let x;
    if (a > b) { x = a; a = b; b = x; }
    if (c > d) { x = c; c = d; d = x; }
    if (a > c) { x = a; a = c; c = x; }
    if (b > d) { x = b; b = d; d = x; }
    if (b > c) { x = b; b = c; c = x; }
    return a + '|' + b + '|' + c + '|' + d;
  }

  // Calls visit(boardAfter) for every move from this board.
  function eachMove(t, visit) {
    for (let from = 0; from < 4; from++) {
      let flipped = '';
      for (let cut = t[from].length - 1; cut >= 0; cut--) {
        flipped += t[from][cut];
        const rest = t[from].slice(0, cut);
        for (let to = 0; to < 4; to++) {
          if (to === from) continue;
          const after = [t[0], t[1], t[2], t[3]];
          after[from] = rest;
          after[to] = t[to] + flipped;
          visit(after);
        }
      }
    }
  }

  // Calls visit(goalId, from, cut, to) for every move that makes a valid tower. There are
  // very few, which is what keeps the search quick. In each tower the move either
  //  - lifts from its highest plain number up, flipping that number to the top of a tower
  //    that has none, or
  //  - lifts everything off its lowest plain number, leaving that on top.
  function eachFinish(t, blockAt, visit) {
    for (let from = 0; from < 4; from++) {
      const s = t[from];
      let low = 0;
      while (low < s.length && blockAt(s, low).op) low++;
      if (low === s.length) continue;
      if (low < s.length - 1) {
        let sum = blockAt(s, low).n;
        for (let i = low - 1; i >= 0; i--) sum = apply(sum, blockAt(s, i));
        visit(goalId(sum, low + 1), from, low + 1, from ? 0 : 1);
      }
      let high = s.length - 1;
      while (blockAt(s, high).op) high--;
      let lifted = blockAt(s, high).n;
      for (let i = high + 1; i < s.length; i++) lifted = apply(lifted, blockAt(s, i));
      for (let to = 0; to < 4; to++) {
        if (to === from) continue;
        let sum = lifted, i = t[to].length - 1;
        for (; i >= 0; i--) {
          const b = blockAt(t[to], i);
          if (!b.op) break;
          sum = apply(sum, b);
        }
        if (i < 0) visit(goalId(sum, s.length - high + t[to].length), from, high, to);
      }
    }
  }

  // Works outwards from the board: everything 1 move away, then 2, and so on. The first
  // time a goal turns up is therefore the fewest moves that can make it.
  // Boards are only kept up to two moves short of maxMoves (3 or more). The last two
  // moves are looked at and forgotten, as there are far too many to hold.
  // This is a generator so that the page can pause it and stay responsive.
  // Returns found: Map(goalId -> { moves, key }), and what route() and probe() need.
  function* search(towers, maxMoves) {
    const faces = [...new Set(towers.flat())], blocks = faces.map(parse);
    const encode = board => board.map(t => t.map(f => String.fromCharCode(97 + faces.indexOf(f))).join(''));
    const blockAt = (s, i) => blocks[s.charCodeAt(i) - 97];
    const start = keyOf(encode(towers)), parents = new Map([[start, null]]), found = new Map();
    for (const t of towers) {
      const v = total(t);
      if (v !== null) found.set(goalId(v, t.length), { moves: 0, key: start });
    }
    // Notes every new goal one move on from board, reached by the given keys in turn.
    const finish = (board, moves, trail, wanted) => {
      let hit = null;
      eachFinish(board, blockAt, (id, from, cut, to) => {
        if (found.has(id) || (wanted && !wanted(id))) return;
        const after = board.slice();
        after[from] = board[from].slice(0, cut);
        after[to] = board[to] + [...board[from].slice(cut)].reverse().join('');
        const keys = [...trail().map(keyOf), keyOf(after)];
        for (let i = 1; i < keys.length; i++) if (!parents.has(keys[i])) parents.set(keys[i], keys[i - 1]);
        found.set(id, { moves, key: keys.at(-1) });
        hit = id;
      });
      return hit;
    };
    let layer = [start], count = 0;
    for (let moves = 1; moves < maxMoves; moves++) {
      const next = [], keep = moves <= maxMoves - 2;
      for (const key of layer) {
        const board = key.split('|');
        if (keep) eachMove(board, after => {
          const k = keyOf(after);
          if (!parents.has(k)) { parents.set(k, key); next.push(k); }
        });
        // Only after the line above: finish() records boards too, and one that is already
        // recorded would never be explored.
        finish(board, moves, () => [board]);
        if (++count % 50 === 0) yield;
      }
      if (keep) layer = next;
    }
    for (const key of layer) {
      const board = key.split('|');
      eachMove(board, mid => finish(mid, maxMoves, () => [board, mid]));
      if (++count % 50 === 0) yield;
    }
    return { found, parents, finish, layer, maxMoves, keyOf: b => keyOf(encode(b)) };
  }

  // Looks for a goal that needs exactly one move more than search() covered. Any goal
  // that search() missed cannot be made in maxMoves, so one met here, a single move
  // further out, needs exactly maxMoves + 1. Tries boards at random until it finds one;
  // the caller stops it when time is up.
  function* probe({ finish, layer, maxMoves }, wanted) {
    for (;;) {
      const board = layer[Math.floor(Math.random() * layer.length)].split('|');
      let hit = null;
      const mids = [];
      eachMove(board, mid => mids.push(mid));
      const mid = mids[Math.floor(Math.random() * mids.length)];
      if (mid) eachMove(mid, next => { hit ??= finish(next, maxMoves + 1, () => [board, mid, next], wanted); });
      if (hit !== null) return hit;
      yield;
    }
  }

  // The moves [{ from, count, to }] that take this board to a goal that has been found.
  function route(towers, result, id) {
    const keys = [];
    for (let k = result.found.get(id).key; k !== null; k = result.parents.get(k)) keys.unshift(k);
    const moves = [];
    let board = towers;
    for (const key of keys.slice(1)) {
      search: for (let from = 0; from < 4; from++)
        for (let count = 1; count <= board[from].length; count++)
          for (let to = 0; to < 4; to++) {
            if (to === from) continue;
            const after = move(board, from, count, to);
            if (result.keyOf(after) !== key) continue;
            moves.push({ from, count, to });
            board = after;
            break search;
          }
    }
    return moves;
  }

  const api = { move, total, goalId, readGoal, meets, search, probe, route };
  if (typeof module !== 'undefined') module.exports = api;
  else root.NumberTowers = api;
})(this);
