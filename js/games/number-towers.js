// Number Towers: teams bid how many moves they need to make a goal on any one tower.
// The rules are in README.md; the maths is in number-towers-solver.js.
{
  const BLOCKS = ['7', '4', '+3', '+6', '−5', '−1', '×2', '×3'];
  const MIN_MOVES = 2, MAX_MOVES = 7;   // how hard a goal can be
  const MIN_GOAL = 1, MAX_GOAL = 100;
  const MAX_BID = 12, WIN = 100, BONUS = 50;

  const { move, total, search, route } = NumberTowers;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const plural = n => `${n} move${n === 1 ? '' : 's'}`;
  const facesOf = board => board.map(t => t.map(b => b.face));

  function shuffled() {
    const blocks = BLOCKS.map((face, id) => ({ id, face }));
    for (let i = blocks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    }
    return [0, 1, 2, 3].map(i => blocks.filter((_, j) => j % 4 === i));
  }

  let saved = null; // the board carries over from question to question, and between visits

  function mount(el, api) {
    let board = saved || shuffled(), start = board, lastGoal = null;
    let phase = 'thinking'; // thinking, bidding, trying, stuck, over, showing
    let q = null;           // { goal, fewest, solution }
    let teams = [], bids = {}, order = [], failed = [], turn = 0, used = [], held = null, message = '';
    let searchId = 0;

    el.innerHTML = `<div class="goal"><h2></h2><p class="rule" aria-live="polite"></p></div>
      <div class="towers"></div><div class="bids"></div><p class="actions"></p>`;
    const $ = s => el.querySelector(s), box = $('.towers');

    // Search in short bursts so the page never freezes, then choose a goal: first how
    // many moves it needs, then which goal, so that hard ones come up as often as easy ones.
    function ask() {
      if (!api.teams().length) return api.replay();
      const id = ++searchId, job = search(facesOf(board), MAX_MOVES);
      phase = 'thinking'; q = null; held = null; used = [];
      start = saved = board;
      draw();
      (function work() {
        if (id !== searchId || !el.isConnected) return;
        const until = performance.now() + 30;
        let r;
        do r = job.next(); while (!r.done && performance.now() < until);
        if (!r.done) return setTimeout(work);
        const byMoves = {};
        r.value.found.forEach(({ moves }, goal) => {
          if (moves >= MIN_MOVES && goal >= MIN_GOAL && goal <= MAX_GOAL && goal !== lastGoal)
            (byMoves[moves] ||= []).push(goal);
        });
        const fewest = +pick(Object.keys(byMoves)), goal = pick(byMoves[fewest]);
        q = { goal, fewest, solution: route(facesOf(board), r.value, goal) };
        lastGoal = goal;
        teams = api.teams(); bids = {}; order = []; failed = []; turn = 0;
        phase = 'bidding';
        draw();
      })();
    }

    function bid(id, change) {
      const old = bids[id]?.moves || 0, moves = Math.min(MAX_BID, old + change);
      if (moves < 1) delete bids[id];
      else if (moves !== old) bids[id] = { moves, at: performance.now() };
      draw();
    }
    function startTrying() {
      order = teams.filter(t => bids[t.id]).sort((a, b) => bids[a.id].moves - bids[b.id].moves || bids[a.id].at - bids[b.id].at);
      turn = 0;
      if (order.length) phase = 'trying';
      else { phase = 'over'; message = `No bids. It takes ${plural(q.fewest)}.`; }
      draw();
    }
    function miss() {
      const t = order[turn];
      failed.push(t.id);
      api.score([{ id: t.id, lives: -1 }]);
      board = start; used = []; held = null; turn++;
      if (turn < order.length) phase = 'trying';
      else { phase = 'over'; message = `Nobody made it. It takes ${plural(q.fewest)}.`; }
      draw();
    }
    function place(to) {
      const m = { from: held.from, count: held.count, to };
      used.push(board);
      held = null;
      const t = order[turn], after = move(board, m.from, m.count, to);
      if (facesOf(after).some(x => total(x) === q.goal)) {
        const best = used.length === q.fewest;
        phase = 'over';
        message = `${t.name} made it in ${plural(used.length)}. ${WIN + (best ? BONUS : 0)} points${best ? ', with the bonus for the fewest possible.' : `. It could be done in ${q.fewest}.`}`;
        slide(m, after);
        saved = board;
        api.score([{ id: t.id, points: WIN + (best ? BONUS : 0) }]);
      } else {
        if (used.length >= bids[t.id].moves) phase = 'stuck';
        slide(m, after);
      }
    }
    function showSolution() {
      const end = board, steps = [...q.solution], id = searchId;
      const live = () => id === searchId && el.isConnected;
      phase = 'showing'; board = start; draw();
      (function next() {
        if (!live()) return;
        const m = steps.shift();
        if (m) { slide(m, move(board, m.from, m.count, m.to)); setTimeout(next, 900 + m.count * 160); }
        else setTimeout(() => { if (live()) { phase = 'over'; board = end; draw(); } }, 2500);
      })();
    }

    function draw() {
      const trying = phase === 'trying', t = order[turn], bidOf = t && bids[t.id].moves;
      $('h2').textContent = q ? `Make ${q.goal}` : 'Number Towers';
      $('.rule').textContent = {
        thinking: 'Working out the next question…',
        bidding: 'How many moves do you need? The lowest bid goes first.',
        trying: held ? `Holding ${held.count}. Choose a tower: the top block goes down first.`
          : t && `${t.name}: ${plural(bidOf - used.length)} left of ${bidOf}. Choose a block to lift it and all above it.`,
        stuck: t && `${t.name} are out of moves.`,
        over: message,
        showing: q && `Solved in ${plural(q.fewest)}.`,
      }[phase];

      box.innerHTML = board.map((tower, i) => {
        const target = held && held.from !== i, lift = held && !target ? tower.length - held.count : Infinity;
        const sum = total(tower.map(b => b.face)), off = trying ? '' : 'disabled';
        return `<div class="tower ${target ? 'target' : ''} ${q && sum === q.goal ? 'made' : ''}" data-tower="${i}">
          ${tower.map((b, j) => `<button class="block ${j >= lift ? 'held' : ''} ${/^\d/.test(b.face) ? '' : 'op'}" data-id="${b.id}" data-level="${j}" ${off}
            aria-label="${b.face}, tower ${i + 1}, level ${j + 1}">${b.face}</button>`).join('')}
          <button class="base" ${target ? '' : 'disabled'}>${target ? 'Place here' : sum === null ? 'No total' : 'Total ' + sum}</button></div>`;
      }).join('');

      $('.bids').innerHTML = phase === 'thinking' ? '' : teams.map(x => {
        const b = bids[x.id], now = (trying || phase === 'stuck') && x === t;
        return `<div style="--team:${x.colour}" class="${now ? 'now' : ''} ${failed.includes(x.id) ? 'failed' : ''}"><b>${Artemis.esc(x.name)}</b>
          ${phase === 'bidding' ? `<button data-bid="-1" data-team="${x.id}" aria-label="Lower bid for ${Artemis.esc(x.name)}" ${b ? '' : 'disabled'}>−</button>` : '<i></i>'}
          <output>${failed.includes(x.id) ? 'Missed' : b ? plural(b.moves) : 'No bid'}</output>
          ${phase === 'bidding' ? `<button data-bid="1" data-team="${x.id}" aria-label="Raise bid for ${Artemis.esc(x.name)}">+</button>` : '<i></i>'}</div>`;
      }).join('');

      const main = (act, text) => `<button class="primary" data-act="${act}">${text}</button>`;
      const side = (act, text) => `<button data-act="${act}">${text}</button>`;
      $('.actions').innerHTML = {
        thinking: '', showing: '',
        bidding: main('try', Object.keys(bids).length ? 'Bids are in' : 'Nobody can bid') + side('shuffle', 'Shuffle the blocks'),
        trying: (used.length ? side('back', 'Undo move') : '') + side('miss', 'Give up'),
        stuck: main('miss', turn + 1 < order.length ? 'Next bidder' : 'Finish') + side('back', 'Undo move'),
        over: main('ask', 'Next question') + side('show', 'Show a solution') + side('shuffle', 'Shuffle the blocks'),
      }[phase];
    }

    // Redraw, then slide each moved block across, one after another in landing order.
    function slide(m, after) {
      const moved = board[m.from].slice(-m.count).reverse().map(b => box.querySelector(`[data-id="${b.id}"]`));
      const was = moved.map(b => b.getBoundingClientRect());
      board = after;
      draw();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      moved.forEach((old, k) => {
        const b = box.querySelector(`[data-id="${old.dataset.id}"]`), z = b.getBoundingClientRect();
        b.animate([{ transform: `translate(${was[k].x - z.x}px,${was[k].y - z.y}px)` }, { transform: 'none' }],
          { duration: 420, delay: k * 160, easing: 'ease-in-out', fill: 'backwards' });
      });
    }

    const acts = {
      ask, miss, try: startTrying, show: showSolution,
      back() { board = used.pop(); held = null; phase = 'trying'; draw(); },
      shuffle() { board = shuffled(); ask(); },
    };
    el.onclick = e => {
      const b = e.target.closest('button'), tower = e.target.closest('.tower');
      if (b?.dataset.act) return acts[b.dataset.act]();
      if (b?.dataset.bid) {
        bid(b.dataset.team, +b.dataset.bid);
        return el.querySelector(`[data-team="${b.dataset.team}"][data-bid="${b.dataset.bid}"]`).focus({ preventScroll: true });
      }
      if (!tower || phase !== 'trying') return;
      const i = +tower.dataset.tower, block = e.target.closest('.block');
      if (held && held.from !== i) return place(i);
      if (block) {
        const count = board[i].length - block.dataset.level;
        held = held?.count === count ? null : { from: i, count };
        draw();
        box.querySelector(`[data-id="${block.dataset.id}"]`).focus({ preventScroll: true });
      } else if (held) { held = null; draw(); }
    };
    ask();
  }

  Artemis.register({ id: 'number-towers', title: 'Number Towers', blurb: 'Bid low. Lift, flip and stack.', mount });
}
