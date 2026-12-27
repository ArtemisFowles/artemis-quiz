// Each game file calls Artemis.register({ id, title, blurb, mount }).
// See README.md for what mount() is given.
window.Artemis = {
  games: [],
  register(game) { this.games.push(game); },
  // Team names are typed in by people: escape them before they join HTML.
  esc: s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
};
