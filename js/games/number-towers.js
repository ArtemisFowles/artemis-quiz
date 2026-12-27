// Number Towers: teams bid how many moves they need to make a goal on any one tower.
// The rules are in README.md; the maths is in number-towers-solver.js.
{
  const BLOCKS = ['', '+', '−', '×'].flatMap(op => [2, 3, 5, 7].map(n => op + n));
  const KINDS = { '+': 'add', '−': 'subtract', '×': 'multiply' }; // anything else is a plain number
  // Before each question a pool of goals is made: PER_LENGTH goals for each number of moves.
  // Every goal within SEARCH moves is found, so the fewest moves is exact. Goals one move
  // longer than that are then hunted for, for at most HUNT_MS.
  const SHORTEST = 2, SEARCH = 5, PER_LENGTH = 5, HUNT_MS = 1000;
  // The fewest and most moves a goal can need. The class only sees the names.
  const LEVELS = { Easy: [2, 3], Medium: [3, 5], Hard: [4, 6] };
  const MAX_GOAL = 100, MIN_HEIGHT = 2, MAX_HEIGHT = 8;
  const MAX_BID = 12, WIN = 100, BONUS = 50;

  const { move, total, readGoal, meets, search, probe, route } = NumberTowers;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const mix = a => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const plural = n => `${n} move${n === 1 ? '' : 's'}`;
  const facesOf = board => board.map(t => t.map(b => b.face));

  function shuffled() {
    const blocks = mix(BLOCKS).map((face, id) => ({ id, face }));
    return [0, 1, 2, 3].map(i => blocks.filter((_, j) => j % 4 === i));
  }

  const SETTING = 'artemis-quiz-tower-totals';
  let showTotals = false; // off unless the host turns it on
  try { showTotals = localStorage.getItem(SETTING) === 'on'; } catch { /* keep the default */ }

  const LEVEL_SETTING = 'artemis-quiz-tower-level';
  let level = 'Medium';
  try { if (Object.hasOwn(LEVELS, localStorage.getItem(LEVEL_SETTING))) level = localStorage.getItem(LEVEL_SETTING); } catch { /* keep the default */ }

  let saved = null; // the board carries over from question to question, and between visits

  function mount(el, api) {
    let board = saved || shuffled(), start = board, pool = null;
    let phase = 'thinking'; // thinking, bidding, trying, stuck, over, showing
    let flying = false;     // blocks are in the air
    let q = null;           // { id, total, height, fewest, solution }
    let teams = [], bids = {}, order = [], failed = [], turn = 0, used = [], held = null, message = '', note = '';
    let round = 0;

    el.innerHTML = `<div class="goal"><h2></h2><p class="rule" aria-live="polite"></p></div>
      <div class="levels" role="group" aria-label="Difficulty">${Object.keys(LEVELS).map(l => `<button data-ease="${l}">${l}</button>`).join('')}</div>
      <div class="towers"></div><div class="bids"></div><p class="actions"></p>`;
    const $ = s => el.querySelector(s), box = $('.towers');

    // Runs a solver job in short bursts so the page never freezes. Gives null if time runs
    // out, and never finishes if the job is no longer wanted.
    function run(job, wanted, ms = Infinity) {
      const end = performance.now() + ms;
      return new Promise(resolve => (function burst() {
        if (!wanted() || !el.isConnected) return;
        const until = performance.now() + 12;
        let r;
        do r = job.next(); while (!r.done && performance.now() < until);
        if (r.done) resolve(r.value);
        else if (performance.now() > end) resolve(null);
        else setTimeout(burst);
      })());
    }

    // The goals for a board: { moves: [{ id, total, height, fewest, solution }] }. Kept until the board
    // changes, so a question nobody solves is followed by another from the same pool.
    function poolFor(b) {
      if (pool?.board === b) return pool.goals;
      const mine = pool = { board: b }, wanted = () => pool === mine;
      return mine.goals = (async () => {
        const faces = facesOf(b), result = await run(search(faces, SEARCH), wanted), goals = {};
        const suits = id => {
          const g = readGoal(id);
          return g.total > 0 && g.total <= MAX_GOAL && g.height >= MIN_HEIGHT && g.height <= MAX_HEIGHT;
        };
        const entry = id => ({ id, ...readGoal(id), solution: route(faces, result, id), fewest: result.found.get(id).moves });
        for (let moves = SHORTEST; moves <= SEARCH; moves++) {
          const all = mix([...result.found].filter(([id, f]) => f.moves === moves && suits(id)).map(([id]) => id));
          if (all.length) goals[moves] = all.slice(0, PER_LENGTH).map(entry);
        }
        const hunted = [], end = performance.now() + HUNT_MS, longest = SEARCH + 1;
        while (hunted.length < PER_LENGTH && performance.now() < end) {
          const goal = await run(probe(result, suits), wanted, end - performance.now());
          if (goal === null) break;
          hunted.push(entry(goal));
        }
        if (hunted.length) goals[longest] = hunted;
        return goals;
      })();
    }

    // Choose the number of moves first, then the goal, so that every length is as likely.
    async function ask() {
      if (!api.teams().length) return api.replay();
      const id = ++round;
      phase = 'thinking'; q = null; held = null; used = [];
      start = saved = board; note = '';
      draw();
      const goals = await poolFor(board);
      if (id !== round) return;
      const [least, most] = LEVELS[level], lengths = Object.keys(goals).filter(n => n >= least && n <= most);
      if (!lengths.length) { pool = null; return ask(); } // all asked already: make a new pool
      const length = pick(lengths);
      q = goals[length].pop();
      if (!goals[length].length) delete goals[length];
      teams = api.teams(); bids = {}; order = []; failed = []; turn = 0;
      phase = 'bidding';
      draw();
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
      board = start; used = []; held = null; note = ''; turn++;
      if (turn < order.length) phase = 'trying';
      else { phase = 'over'; message = `Nobody made it. It takes ${plural(q.fewest)}.`; }
      draw();
    }
    async function place(to) {
      const m = { from: held.from, count: held.count, to }, t = order[turn];
      used.push(board);
      held = null;
      await fly(m);
      if (!el.isConnected) return;
      const right = facesOf(board).find(x => total(x) === q.total);
      note = right ? `That is ${q.total}, but ${right.length} high, not ${q.height}. ` : '';
      if (facesOf(board).some(x => meets(x, q.id))) {
        const best = used.length === q.fewest, points = WIN + (best ? BONUS : 0);
        phase = 'over';
        message = `${t.name} made it in ${plural(used.length)}${best ? ', the fewest possible' : ''}: ${points} points.${best ? '' : ` It could be done in ${q.fewest}.`}`;
        saved = board;
        api.score([{ id: t.id, points }]);
        poolFor(board); // get the next question ready while the class looks at this one
      } else if (used.length >= bids[t.id].moves) phase = 'stuck';
      draw();
    }
    const wait = ms => new Promise(done => setTimeout(done, ms));
    async function showSolution() {
      const end = board;
      phase = 'showing'; board = start; draw();
      await wait(700);
      for (const m of q.solution) {
        if (!el.isConnected) return;
        await fly(m);
        await wait(450);
      }
      await wait(2500);
      phase = 'over'; board = end; draw();
    }

    function draw() {
      const trying = phase === 'trying' && !flying, t = order[turn], bidOf = t && bids[t.id].moves;
      $('h2').innerHTML = q ? `Make ${q.total} <small>exactly ${q.height} blocks high</small>` : 'Number Towers';
      $('.rule').textContent = {
        thinking: 'Working out the next question…',
        bidding: 'How many moves? Lowest bid first.',
        trying: flying ? t && `${t.name}: move ${used.length} of ${bidOf}.` : held ? `Holding ${held.count}. Choose a tower: the top block goes down first.`
          : t && `${note}${t.name}: ${plural(bidOf - used.length)} left of ${bidOf}. Choose a block to lift it and all above it.`,
        stuck: t && `${note}${t.name} are out of moves.`,
        over: message,
        showing: q && `It can be done in ${plural(q.fewest)}.`,
      }[phase];

      el.querySelectorAll('[data-ease]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ease === level));
      box.style.setProperty('--rows', Math.max(8, ...board.map(x => x.length)));
      box.className = `towers ${trying ? 'live' : ''} ${phase === 'over' ? 'settled' : ''}`;
      box.innerHTML = board.map((tower, i) => {
        const target = held && held.from !== i, lift = held && !target ? tower.length - held.count : Infinity;
        const sum = total(tower.map(b => b.face)), made = q && !flying && meets(tower.map(b => b.face), q.id), off = trying ? '' : 'disabled';
        return `<div class="tower ${target ? 'target' : ''} ${made ? 'made' : ''}" data-tower="${i}">
          ${tower.map((b, j) => `<button class="block ${j >= lift ? 'held' : ''} ${KINDS[b.face[0]] || 'number'}" data-id="${b.id}" data-level="${j}" ${off}
            aria-label="${b.face}, tower ${i + 1}, level ${j + 1}">${b.face}</button>`).join('')}
          <button class="base" aria-label="${target ? 'Place on tower' : 'Tower'} ${i + 1}${showTotals && !target ? `, value ${sum ?? 'none'}` : ''}" ${target ? '' : 'disabled'}>${target ? 'Place here' : flying || !(showTotals || made) ? '' : sum === null ? 'N/A' : String(sum).replace('-', '−')}</button></div>`;
      }).join('');

      $('.bids').innerHTML = phase === 'thinking' ? '' : teams.map(x => {
        const b = bids[x.id], now = (phase === 'trying' || phase === 'stuck') && x === t;
        return `<div style="--team:${x.colour}" class="${now ? 'now' : ''} ${failed.includes(x.id) ? 'failed' : ''}"><b>${Artemis.esc(x.name)}</b>
          ${phase === 'bidding' ? `<button data-bid="-1" data-team="${x.id}" aria-label="Lower bid for ${Artemis.esc(x.name)}" ${b ? '' : 'disabled'}>−</button>` : '<i></i>'}
          <output>${failed.includes(x.id) ? 'Missed' : b ? plural(b.moves) : 'No bid'}</output>
          ${phase === 'bidding' ? `<button data-bid="1" data-team="${x.id}" aria-label="Raise bid for ${Artemis.esc(x.name)}">+</button>` : '<i></i>'}</div>`;
      }).join('');

      const main = (act, text) => `<button class="primary" data-act="${act}">${text}</button>`;
      const side = (act, text) => `<button data-act="${act}">${text}</button>`;
      $('.actions').innerHTML = flying || phase === 'thinking' || phase === 'showing' ? '' : {
        bidding: main('try', Object.keys(bids).length ? 'Bids are in' : 'Nobody can bid') + side('shuffle', 'Shuffle the blocks'),
        trying: (used.length ? side('back', 'Undo move') : '') + side('miss', 'Give up'),
        stuck: main('miss', turn + 1 < order.length ? 'Next bidder' : 'Finish') + side('back', 'Undo move'),
        over: main('ask', 'Next question') + side('show', 'Show a solution') + side('shuffle', 'Shuffle the blocks'),
      }[phase] + `<button data-act="totals" aria-pressed="${showTotals}">Tower values: ${showTotals ? 'on' : 'off'}</button>`;
    }

    // Makes a move: the lifted blocks rise as one, turn over in the air and drop.
    // Turning them over puts them in their new order but leaves the writing upside down,
    // so on the way down they are swapped for the real, upright blocks.
    async function fly(m) {
      const find = b => box.querySelector(`[data-id="${b.id}"]`);
      const around = list => {
        const all = list.map(b => b.getBoundingClientRect()), left = all[0].left, w = all[0].width;
        const top = Math.min(...all.map(x => x.top)), bottom = Math.max(...all.map(x => x.bottom));
        return { w, h: bottom - top, x: left + w / 2, y: (top + bottom) / 2 };
      };
      const lifted = board[m.from].slice(-m.count), old = lifted.map(find), a = around(old);
      const group = document.createElement('div');
      group.className = 'flight';
      old.forEach(b => {
        const copy = b.cloneNode(true);
        copy.classList.remove('held');
        copy.removeAttribute('data-id');
        copy.tabIndex = -1;
        group.append(copy);
      });
      group.setAttribute('aria-hidden', 'true');
      board = move(board, m.from, m.count, m.to);
      flying = true;
      draw();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { flying = false; return draw(); }

      const real = lifted.map(find), z = around(real), size = z.w / a.w;
      group.style.cssText = `--h:${a.h / m.count}px;width:${a.w}px;left:${a.x - a.w / 2}px;top:${a.y - a.h / 2}px`;
      document.body.append(group);
      // High enough to turn over without clipping a tower, but still on the screen.
      const reach = Math.max(a.h, a.w) / 2;
      const tops = [...box.querySelectorAll('.tower')].map(t => t.lastElementChild === t.querySelector('.base') && !t.querySelector('.block')
        ? Infinity : Math.min(...[...t.querySelectorAll('.block')].filter(b => !real.includes(b)).map(b => b.getBoundingClientRect().top)));
      const peak = Math.max(reach * .8 + 8, Math.min(a.y - 20, z.y - 40, Math.min(...tops) - reach - 14));

      const LIFT = 380, TURN = 720, FALL = 420, LAND = 220, all = LIFT + TURN + FALL;
      const pose = (x, y, turn, s) => `translate(${x - a.x}px,${y - a.y}px) rotate(${turn}deg) scale(${s})`;
      const side = z.x > a.x ? 180 : -180, swap = LIFT + TURN + FALL * .55;
      group.animate([
        { transform: pose(a.x, a.y, 0, 1), easing: 'cubic-bezier(.3,0,.3,1)' },
        { transform: pose(a.x, peak, 0, 1), offset: LIFT / all, easing: 'cubic-bezier(.5,0,.4,1)' },
        { transform: pose(z.x, peak, side, size), offset: (LIFT + TURN) / all, easing: 'cubic-bezier(.6,0,1,.7)' },
        { transform: pose(z.x, z.y, side, size) },
      ], { duration: all, fill: 'forwards' });
      group.animate([{ opacity: 1 }, { opacity: 1, offset: swap / all }, { opacity: 0, offset: swap / all }, { opacity: 0 }], { duration: all, fill: 'forwards' });
      const falls = real.map(b => {
        b.animate([{ opacity: 0 }, { opacity: 0, offset: swap / all }, { opacity: 1, offset: swap / all }, { opacity: 1 }], { duration: all, fill: 'backwards' });
        return b.animate([{ transform: `translateY(${peak - z.y}px)` }, { transform: 'none' }],
          { delay: LIFT + TURN, duration: FALL, easing: 'cubic-bezier(.6,0,1,.7)', fill: 'backwards' });
      });
      await Promise.all(falls.map(f => f.finished)).catch(() => {});
      group.remove();
      // The thud: the whole tower dips and settles.
      await box.children[m.to].animate([{ transform: 'none' }, { transform: 'translateY(5px) scaleY(.97)', offset: .3 }, { transform: 'translateY(-2px)', offset: .65 }, { transform: 'none' }],
        { duration: LAND }).finished.catch(() => {});
      flying = false;
      draw();
    }

    const acts = {
      ask, miss, try: startTrying, show: showSolution,
      back() { board = used.pop(); held = null; note = ''; phase = 'trying'; draw(); },
      shuffle() { board = shuffled(); ask(); },
      totals() {
        showTotals = !showTotals;
        try { localStorage.setItem(SETTING, showTotals ? 'on' : 'off'); } catch { /* lasts until the page closes */ }
        draw();
        el.querySelector('[data-act="totals"]').focus({ preventScroll: true });
      },
    };
    el.onclick = e => {
      const b = e.target.closest('button'), tower = e.target.closest('.tower');
      if (b?.dataset.act) return acts[b.dataset.act]();
      if (b?.dataset.ease) {
        level = b.dataset.ease;
        try { localStorage.setItem(LEVEL_SETTING, level); } catch { /* lasts until the page closes */ }
        // Before anyone starts moving blocks, swap the question now; otherwise from the next one.
        return phase === 'bidding' || phase === 'thinking' ? ask() : draw();
      }
      if (b?.dataset.bid) {
        bid(b.dataset.team, +b.dataset.bid);
        return el.querySelector(`[data-team="${b.dataset.team}"][data-bid="${b.dataset.bid}"]`).focus({ preventScroll: true });
      }
      if (!tower || phase !== 'trying' || flying) return;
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
