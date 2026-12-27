{
  const ROOMS = 6; // doors in the manor; those without a game yet are shown locked
  const state = createState(window.localStorage);
  const { games, esc } = Artemis;
  const screen = document.getElementById('screen'), bar = document.getElementById('scorebar');
  const lanterns = n => `<span class="lives" role="img" aria-label="${n} of ${state.LIVES} lanterns">${
    Array.from({ length: state.LIVES }, (_, i) => `<i class="${i < n ? 'lit' : ''}"></i>`).join('')}</span>`;
  const go = name => { if (location.hash === '#' + name) show(); else location.hash = name; };

  function manor() {
    // Fixed pseudo-random numbers, so the wood looks the same every time.
    let seed = 7;
    const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const pine = (x, y, h) => `<path d="M${x} ${y - h}l${h * .16} ${h * .4}h${-h * .06}l${h * .13} ${h * .32}h${-h * .06}l${h * .13} ${h * .28}h${-h * .6}l${h * .13} ${-h * .28}h${-h * .06}l${h * .13} ${-h * .32}h${-h * .06}z"/>`;
    const wood = (n, y, h) => Array.from({ length: n }, (_, i) => pine((i + r() * .7) * 1700 / n - 40, y + r() * 24, h * (.65 + r() * .6))).join('');
    const windows = [[1010, 612], [1060, 612], [1150, 560], [1240, 612], [1290, 612], [1010, 690], [1060, 690], [1240, 690], [1290, 690]];
    return `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#08201f"/><stop offset="1" stop-color="#2f6f68"/></linearGradient>
      <clipPath id="disc"><circle cx="1150" cy="370" r="290"/></clipPath></defs>
      <path fill="url(#sky)" d="M0 0h1600v900H0z"/>
      <g fill="#f3edd6">${Array.from({ length: 70 }, () => `<circle cx="${r() * 1600}" cy="${r() * 480}" r="${.8 + r() * 1.8}"/>`).join('')}</g>
      <circle cx="1150" cy="370" r="350" fill="#f3edd6" opacity=".1"/>
      <g clip-path="url(#disc)"><path fill="#f3edd6" d="M800 0h700v700H800z"/>
        <g fill="#ddd5b8"><circle cx="1040" cy="270" r="58"/><circle cx="1250" cy="210" r="34"/><circle cx="1310" cy="370" r="66"/><circle cx="1130" cy="400" r="26"/><circle cx="960" cy="420" r="38"/></g></g>
      <path fill="#28625c" d="M0 690q300-120 640-30t960-50v290H0z"/>
      <g fill="#1d4d48">${wood(26, 760, 190)}</g>
      <g fill="#0d2b29"><path d="M970 780V570l55-70 55 70v-40l70-90 70 90v40l55-70 55 70v210z"/>
        <path d="M1096 500v-70h22v50zM1300 520v-60h20v90z"/></g>
      ${windows.map(([x, y], i) => `<path fill="${i === 2 ? '#ff6b4a' : '#f7e3a1'}" d="M${x - 12} ${y + 34}v-26a12 14 0 0 1 24 0v26z"/>`).join('')}
      <path fill="#ff6b4a" d="M1130 780v-48a20 24 0 0 1 40 0v48z"/>
      <path fill="#0f3532" d="M0 800q400-70 800-25t800-15v140H0z"/>
      <path fill="#2f6f68" d="M1130 772h40q-30 60-190 128h-170q250-60 320-128z"/>
      <g fill="#071a19">${wood(8, 930, 330).replace(/<path d="M(9|1[0-3])\d\d\D.*?\/>/g, '')}</g></svg>`;
  }

  const screens = {
    home() {
      const running = state.teams().some(t => t.points || t.lives < state.LIVES);
      screen.innerHTML = `${manor()}<section class="splash"><h1>Artemis Quiz</h1>
        <p>Something has gone missing from the manor. Solve the rooms, win points, and don’t let your lanterns go out.</p>
        <p class="actions"><button class="primary" id="start">${running ? 'Continue the hunt' : 'Begin the hunt'}</button>
        ${running ? '<button id="fresh">New game</button>' : ''}<button id="full">Full screen</button></p></section>`;
      screen.querySelector('#start').onclick = () => go(running ? 'rooms' : 'teams');
      if (running) screen.querySelector('#fresh').onclick = () => { state.newGame(); go('teams'); };
      screen.querySelector('#full').onclick = () => document.documentElement.requestFullscreen?.().catch(() => {});
    },

    teams() {
      while (state.teams().length < 2) state.addTeam();
      const draw = () => {
        const teams = state.teams();
        screen.innerHTML = `<section class="page"><h1>Who is playing?</h1>
          <p class="rule">Each team starts with ${state.LIVES} lanterns. Lose them all and you are knocked out.</p>
          <ul class="teams">${teams.map(t => `<li style="--team:${t.colour}">
            <input id="name-${t.id}" data-id="${t.id}" value="${esc(t.name)}" maxlength="18" aria-label="Team name">
            ${lanterns(t.lives)}${teams.length > 2 ? `<button data-remove="${t.id}">Remove</button>` : ''}</li>`).join('')}</ul>
          <p class="actions"><button class="primary" id="enter">Enter the manor</button>
          ${teams.length < state.MAX_TEAMS ? '<button id="add">Add a team</button>' : ''}</p></section>`;
        screen.querySelectorAll('input').forEach(i => { i.onchange = () => state.rename(i.dataset.id, i.value); });
        screen.querySelectorAll('[data-remove]').forEach(b => { b.onclick = () => { state.removeTeam(b.dataset.remove); draw(); }; });
        const add = screen.querySelector('#add');
        if (add) add.onclick = () => { state.addTeam(); draw(); };
        screen.querySelector('#enter').onclick = () => go('rooms');
      };
      draw();
    },

    rooms() {
      const doors = Array.from({ length: Math.max(ROOMS, games.length) }, (_, i) => games[i]);
      screen.innerHTML = `<section class="page"><h1>Choose a room</h1><div class="doors">${doors.map(g => g
        ? `<button class="door open" data-game="${esc(g.id)}"><b>${esc(g.title)}</b><span>${esc(g.blurb)}</span></button>`
        : '<div class="door"><b>Locked</b><span>Game to come</span></div>').join('')}</div>
        <p class="actions"><button id="end">End the game</button><button id="edit">Edit teams</button></p></section>`;
      screen.querySelectorAll('[data-game]').forEach(b => { b.onclick = () => go(b.dataset.game); });
      screen.querySelector('#end').onclick = () => go('results');
      screen.querySelector('#edit').onclick = () => go('teams');
    },

    results() {
      const ranked = state.ranking(), top = ranked[0]?.points || 0;
      const winners = ranked.filter(t => t.points === top);
      screen.innerHTML = `<section class="page"><h1>${!top ? 'No points yet'
          : winners.length > 1 ? 'It’s a tie: ' + winners.map(t => esc(t.name)).join(' and ') : esc(winners[0].name) + ' win the hunt'}</h1>
        <ol class="results">${ranked.map(t => `<li style="--team:${t.colour};--w:${top ? t.points / top * 100 : 0}%">
          <b>${esc(t.name)}</b><span>${t.points}</span></li>`).join('')}</ol>
        <p class="actions"><button class="primary" id="again">Play again</button><button id="back">Back to the manor</button></p></section>`;
      screen.querySelector('#again').onclick = () => { state.newGame(); go('teams'); };
      screen.querySelector('#back').onclick = () => go('rooms');
    },
  };

  function play(game) {
    screen.innerHTML = `<section class="page"><button id="leave">Leave the room</button><div class="stage"></div></section>`;
    screen.querySelector('#leave').onclick = () => go('rooms');
    const stage = screen.querySelector('.stage');
    if (!state.active().length) {
      stage.innerHTML = '<h2>Every lantern is out</h2><p class="rule">Give a team a lantern back below, or end the game.</p>';
      return;
    }
    let done = false;
    game.mount(stage, {
      teams: state.active,
      finish(results) { if (!done) { done = true; state.apply(results); } },
      replay: () => play(game),
    });
  }

  function drawBar() {
    const name = location.hash.slice(1);
    bar.hidden = !(name === 'rooms' || games.some(g => g.id === name));
    if (bar.hidden) return;
    bar.innerHTML = state.teams().map(t => `<div class="${t.lives ? '' : 'out'}" style="--team:${t.colour}">
      <b>${esc(t.name)}</b><strong>${t.points}</strong>${t.lives ? lanterns(t.lives) : '<span>Knocked out</span>'}
      <span class="host">${[['points', -50, '−50', 'Take 50 points from'], ['points', 50, '+50', 'Give 50 points to'],
        ['lives', -1, '−1 lantern', 'Take a lantern from'], ['lives', 1, '+1 lantern', 'Give a lantern to']].map(([k, n, label, verb]) =>
        `<button data-id="${t.id}" data-k="${k}" data-n="${n}" aria-label="${verb} ${esc(t.name)}">${label}</button>`).join('')}</span></div>`).join('')
      + `<p><button id="host" aria-pressed="${bar.classList.contains('hosting')}">Adjust</button><button id="undo" ${state.canUndo() ? '' : 'disabled'}>Undo</button></p>`;
  }
  bar.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'undo') state.undo();
    else if (b.id === 'host') { bar.classList.toggle('hosting'); drawBar(); }
    else state.apply([{ id: b.dataset.id, [b.dataset.k]: +b.dataset.n }]);
  };

  function show() {
    const name = location.hash.slice(1) || 'home', game = games.find(g => g.id === name);
    const needsTeams = (game || name === 'rooms' || name === 'results') && state.teams().length < 2;
    if (needsTeams) return go('teams');
    if (game) play(game); else (Object.hasOwn(screens, name) ? screens[name] : screens.home)();
    drawBar();
    scrollTo(0, 0);
  }
  state.onChange(drawBar);
  addEventListener('hashchange', show);
  show();
}
