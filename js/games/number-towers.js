// Number Towers: four towers of blocks. Lift any number of blocks off the top of one
// tower and put them on another. They land in reverse order: the top block goes down first.
// Still to be designed: what is on the blocks, the goal, and the scoring.
(function () {
  // Placeholder blocks, each tower listed from bottom to top.
  const START = [['7', '+', '3', '2'], ['×', '5', '1', '−'], ['4', '8', '+', '6'], ['9', '−', '2', '×']];

  function move(towers, from, count, to) {
    if (from === to || count < 1 || count > towers[from].length) return towers;
    const keep = towers[from].length - count;
    const lifted = towers[from].slice(keep).reverse();
    return towers.map((t, i) => i === from ? t.slice(0, keep) : i === to ? [...t, ...lifted] : t);
  }

  function mount(el) {
    let n = 0;
    const start = START.map(t => t.map(face => ({ id: n++, face })));
    let towers = start, past = [], held = null; // held: { from, count }
    el.innerHTML = `<h2>Number Towers</h2><p class="rule" id="hint" aria-live="polite"></p>
      <div class="towers"></div>
      <p class="actions"><button id="back">Undo move</button><button id="reset">Start again</button><span class="moves"></span></p>`;
    const box = el.querySelector('.towers'), $ = s => el.querySelector(s);

    function draw() {
      box.style.setProperty('--tallest', Math.max(7, ...towers.map(t => t.length)) + 2);
      box.innerHTML = towers.map((t, i) => {
        const lift = held && held.from === i ? t.length - held.count : Infinity;
        return `<div class="tower ${held && held.from !== i ? 'target' : ''}" data-tower="${i}">
          ${t.map((b, j) => `<button class="block ${j >= lift ? 'held' : ''} ${/\d/.test(b.face) ? '' : 'op'}" data-id="${b.id}" data-level="${j}"
            aria-label="${b.face}, tower ${i + 1}, level ${j + 1}">${b.face}</button>`).join('')}
          <button class="base" aria-label="${held && held.from !== i ? 'Place on tower' : 'Tower'} ${i + 1}">${held && held.from !== i ? 'Place here' : i + 1}</button></div>`;
      }).join('');
      $('#hint').textContent = held
        ? `Holding ${held.count} block${held.count > 1 ? 's' : ''}. Choose a tower to place ${held.count > 1 ? 'them, top block first' : 'it'}.`
        : 'Choose a block to lift it and everything above it.';
      $('.moves').textContent = `${past.length} move${past.length === 1 ? '' : 's'}`;
      $('#back').disabled = $('#reset').disabled = !past.length;
    }
    // Redraw, then slide each block from where it was, one after another in landing order.
    function slide(order) {
      const spots = () => new Map([...box.querySelectorAll('.block')].map(b => [+b.dataset.id, b]));
      const was = new Map([...spots()].map(([id, b]) => [id, b.getBoundingClientRect()]));
      draw();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      spots().forEach((b, id) => {
        const a = was.get(id), z = b.getBoundingClientRect(), k = order.indexOf(id);
        if (k < 0) return;
        b.animate([{ transform: `translate(${a.x - z.x}px,${a.y - z.y}px)` }, { transform: 'none' }],
          { duration: 420, delay: k * 160, easing: 'ease-in-out', fill: 'backwards' });
      });
    }

    box.onclick = e => {
      const tower = e.target.closest('.tower');
      if (!tower) return;
      const i = +tower.dataset.tower, block = e.target.closest('.block');
      if (held && held.from !== i) {
        const order = towers[held.from].slice(-held.count).reverse().map(b => b.id);
        past.push(towers);
        towers = move(towers, held.from, held.count, i);
        held = null;
        slide(order);
        box.querySelector(`[data-tower="${i}"] .base`).focus({ preventScroll: true });
      } else if (block) {
        const count = towers[i].length - block.dataset.level;
        held = held && held.count === count ? null : { from: i, count };
        draw();
        box.querySelector(`[data-id="${block.dataset.id}"]`).focus({ preventScroll: true });
      } else if (held) { held = null; draw(); }
    };
    $('#back').onclick = () => { towers = past.pop(); held = null; draw(); };
    $('#reset').onclick = () => { towers = start; past = []; held = null; draw(); };
    draw();
  }

  if (typeof module !== 'undefined') module.exports = { move };
  else Artemis.register({ id: 'number-towers', title: 'Number Towers', blurb: 'Lift, flip and stack.', mount });
})();
