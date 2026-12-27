// Teams, points, lanterns (lives) and undo. No DOM in here, so it can be tested in Node.
(function (root) {
  const LIVES = 3, MAX_TEAMS = 6, KEY = 'artemis-quiz-v1';
  const COLOURS = ['#ff7a5c', '#5ed3c6', '#ffd95e', '#c9a8ff', '#7fbcff', '#f59ac8'];
  const NAMES = ['Foxes', 'Owls', 'Stags', 'Hounds', 'Hares', 'Ravens'];

  function createState(storage) {
    let teams = [], history = [];
    const listeners = [];
    const copy = () => teams.map(t => ({ ...t }));

    try {
      const saved = JSON.parse(storage.getItem(KEY));
      if (Array.isArray(saved)) teams = saved;
    } catch { /* storage missing or unreadable: start fresh */ }

    function changed() {
      try { storage.setItem(KEY, JSON.stringify(teams)); } catch { /* play on without saving */ }
      listeners.forEach(fn => fn());
    }
    // Everything inside fn becomes a single undo step.
    function step(fn) {
      history.push(copy());
      if (history.length > 50) history.shift();
      fn();
      changed();
    }
    const find = id => teams.find(t => t.id === id);

    const api = {
      LIVES, MAX_TEAMS,
      teams: copy,
      active: () => copy().filter(t => t.lives > 0),
      onChange: fn => listeners.push(fn),
      canUndo: () => history.length > 0,
      undo() { if (history.length) { teams = history.pop(); changed(); } },
      addTeam() {
        if (teams.length >= MAX_TEAMS) return;
        const slot = COLOURS.findIndex(c => !teams.some(t => t.colour === c));
        teams.push({ id: 't' + slot, name: NAMES[slot], colour: COLOURS[slot], points: 0, lives: LIVES });
        history = [];
        changed();
      },
      removeTeam(id) { teams = teams.filter(t => t.id !== id); history = []; changed(); },
      rename(id, name) { find(id).name = name.trim() || 'Team'; history = []; changed(); },
      // results: [{ id, points?, lives? }], each a change to add on.
      apply(results) {
        step(() => results.forEach(r => {
          const t = find(r.id);
          if (!t) return;
          t.points = Math.max(0, t.points + (r.points || 0));
          t.lives = Math.min(LIVES, Math.max(0, t.lives + (r.lives || 0)));
        }));
      },
      newGame() {
        teams.forEach(t => { t.points = 0; t.lives = LIVES; });
        history = [];
        changed();
      },
      ranking: () => copy().sort((a, b) => b.points - a.points || b.lives - a.lives),
    };
    return api;
  }

  if (typeof module !== 'undefined') module.exports = { createState };
  else root.createState = createState;
})(this);
