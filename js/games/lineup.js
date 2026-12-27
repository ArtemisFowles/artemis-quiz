// The Lineup: four suspects each make a statement. The class is told how many are
// telling the truth, and works out who did it. Every puzzle has exactly one answer.
(function () {
  const SUSPECTS = ['The Butler', 'The Cook', 'The Gardener', 'The Heiress'];
  const THEFTS = ['the silver arrow', 'the moonstone', 'the golden key', 'the last mince pie', 'the Duchess’s diary'];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // A statement is { about, guilty }: "about did it" or "about didn't do it".
  const isTrue = (s, culprit) => (s.about === culprit) === s.guilty;
  const truths = (statements, culprit) => statements.filter(s => isTrue(s, culprit)).length;
  const solutions = (statements, count) => [0, 1, 2, 3].filter(c => truths(statements, c) === count);

  function makePuzzle() {
    for (;;) {
      const statements = SUSPECTS.map((_, i) => {
        const about = Math.floor(Math.random() * 4);
        return { about, guilty: about !== i && Math.random() < 0.5 }; // nobody confesses
      });
      const culprit = Math.floor(Math.random() * 4);
      const count = truths(statements, culprit);
      const distinct = new Set(statements.map(s => s.about + ':' + s.guilty)).size;
      if (count >= 1 && count <= 3 && distinct === 4 && solutions(statements, count).length === 1)
        return { statements, culprit, count, stolen: pick(THEFTS) };
    }
  }
  function say(s, speaker) {
    if (s.about === speaker) return 'It wasn’t me.';
    const who = SUSPECTS[s.about].replace('The', 'the');
    return s.guilty ? `It was ${who}.` : `It wasn’t ${who}.`;
  }

  function mount(el, api) {
    const p = makePuzzle(), answers = {}, teams = api.teams();
    el.innerHTML = `
      <h2>Who took ${p.stolen}?</h2>
      <p class="rule">Exactly <b>${['', 'one', 'two', 'three'][p.count]}</b> of these four ${p.count === 1 ? 'is' : 'are'} telling the truth.</p>
      <ol class="suspects">${SUSPECTS.map((n, i) => `
        <li data-i="${i}"><blockquote>${say(p.statements[i], i)}</blockquote><strong>${n}</strong><em></em></li>`).join('')}</ol>
      <div class="answers">${teams.map(t => `
        <fieldset style="--team:${t.colour}"><legend>${Artemis.esc(t.name)}</legend>
          ${SUSPECTS.map((n, i) => `<button data-team="${t.id}" data-pick="${i}" aria-pressed="false">${n.slice(4)}</button>`).join('')}
        </fieldset>`).join('')}</div>
      <p class="actions"><button class="primary" id="reveal" disabled>Reveal the culprit</button></p>`;

    const reveal = el.querySelector('#reveal');
    el.querySelector('.answers').onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      answers[b.dataset.team] = +b.dataset.pick;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      reveal.disabled = Object.keys(answers).length < teams.length;
    };
    reveal.onclick = () => {
      el.querySelectorAll('.suspects li').forEach((li, i) => {
        li.classList.toggle('culprit', i === p.culprit);
        li.querySelector('em').textContent = isTrue(p.statements[i], p.culprit) ? 'Truth' : 'Lie';
      });
      el.querySelectorAll('.answers button').forEach(b => { b.disabled = true; });
      api.finish(teams.map(t => answers[t.id] === p.culprit ? { id: t.id, points: 100 } : { id: t.id, lives: -1 }));
      const again = document.createElement('button');
      again.className = 'primary';
      again.textContent = 'Next case';
      again.onclick = api.replay;
      reveal.replaceWith(again);
    };
  }

  if (typeof module !== 'undefined') module.exports = { makePuzzle, solutions };
  else Artemis.register({ id: 'lineup', title: 'The Lineup', blurb: 'Four suspects. Somebody is lying.', mount });
})();
