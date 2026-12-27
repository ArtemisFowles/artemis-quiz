// The maths behind Number Towers. No DOM in here, so it can be tested in Node.
//
// A block's face is a plain number ("7") or an operation ("+3", "−2", "×2", "÷2").
// A tower is a list of faces from bottom to top. It is worked from top to bottom, in order.
(function (root) {
  function move(towers, from, count, to) {
    if (from === to || count < 1 || count > towers[from].length) return towers;
    const keep = towers[from].length - count;
    const lifted = towers[from].slice(keep).reverse();
    return towers.map((t, i) => i === from ? t.slice(0, keep) : i === to ? [...t, ...lifted] : t);
  }

  // The tower's total, or null if it has none: it must start with a plain number, hold
  // no other plain number, and never divide into a fraction.
  function total(tower) {
    let sum = null;
    for (let i = tower.length - 1; i >= 0; i--) {
      const face = tower[i], n = parseInt(face.replace(/\D/g, ''), 10), plain = /^\d/.test(face);
      if (plain !== (sum === null)) return null;
      if (plain) sum = n;
      else if (face[0] === '+') sum += n;
      else if (face[0] === '−') sum -= n;
      else if (face[0] === '×') sum *= n;
      else if (sum % n) return null;
      else sum /= n;
    }
    return sum;
  }

  // Breadth-first search: every board reachable in 1 move, then 2, and so on. The first
  // time a total turns up is therefore the fewest moves that can make it.
  // Which tower is which makes no difference to the totals, so boards that differ only
  // in the order of their towers count as one; that cuts the work by up to 24 times.
  // This is a generator so that the page can pause it and stay responsive.
  // Returns Map(total -> { moves, key }) and the parents needed to retrace a route.
  function* search(towers, maxMoves) {
    const faces = [...new Set(towers.flat())], code = f => String.fromCharCode(97 + faces.indexOf(f));
    const totals = new Map(); // tower string -> total
    const totalOf = s => {
      let v = totals.get(s);
      if (v === undefined) totals.set(s, v = total([...s].map(c => faces[c.charCodeAt(0) - 97])));
      return v;
    };
    // Always four towers, so a fixed set of swaps sorts them; far quicker than sort().
    const keyOf = ([a, b, c, d]) => {
      let x;
      if (a > b) { x = a; a = b; b = x; }
      if (c > d) { x = c; c = d; d = x; }
      if (a > c) { x = a; a = c; c = x; }
      if (b > d) { x = b; b = d; d = x; }
      if (b > c) { x = b; b = c; c = x; }
      return a + '|' + b + '|' + c + '|' + d;
    };
    const start = keyOf(towers.map(t => t.map(code).join('')));
    const parents = new Map([[start, null]]), found = new Map();
    const note = (key, moves) => {
      for (const s of key.split('|')) {
        const v = s ? totalOf(s) : null;
        if (v !== null && !found.has(v)) found.set(v, { moves, key });
      }
    };
    note(start, 0);
    let layer = [start], work = 0;
    for (let moves = 1; moves <= maxMoves && layer.length; moves++) {
      const next = [];
      for (const key of layer) {
        const t = key.split('|');
        for (let from = 0; from < t.length; from++) {
          let flipped = '';
          for (let cut = t[from].length - 1; cut >= 0; cut--) {
            flipped += t[from][cut];
            for (let to = 0; to < t.length; to++) {
              if (to === from || (t[to] === '' && to > 0 && t[to - 1] === '' && to - 1 !== from)) continue;
              const after = t.slice();
              after[from] = t[from].slice(0, cut);
              after[to] = t[to] + flipped;
              const k = keyOf(after);
              if (parents.has(k)) continue;
              parents.set(k, key);
              note(k, moves);
              next.push(k);
            }
          }
        }
        if (++work % 500 === 0) yield moves;
      }
      layer = next;
    }
    return { found, parents, keyOf: b => keyOf(b.map(t => t.map(code).join(''))) };
  }

  // The moves [{ from, count, to }] that take this board to a total found by search().
  function route(towers, result, goal) {
    const keys = [];
    for (let k = result.found.get(goal).key; k !== null; k = result.parents.get(k)) keys.unshift(k);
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

  const api = { move, total, search, route };
  if (typeof module !== 'undefined') module.exports = api;
  else root.NumberTowers = api;
})(this);
