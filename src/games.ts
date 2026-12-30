// Every game on the site. Add an entry here and it shows up on the home page, in the tabs and in the footer.
export interface Game { id: string; label: string; blurb: string; note: string; background: string; color: string }
export const games: Game[] = [
  { id: 'boxing', label: 'Boxing', blurb: 'Everyone on your list steps into the ring. Last one standing wins.', note: 'Flashing effects, can be turned off', background: '#f6c62d', color: '#17110f' },
  { id: 'colosseum', label: 'Colosseum', blurb: 'Gladiators battle in a sunny Roman arena until one takes the laurel.', note: 'No flashing, runs well on older computers', background: '#8c1a2b', color: '#ffffff' },
  { id: 'turtles', label: 'Turtles', blurb: 'Baby turtles hatch and scramble down the beach. First one into the sea wins.', note: 'No flashing, gentle enough for any age', background: '#0d6b78', color: '#ffffff' },
  { id: 'flies', label: 'Flies', blurb: 'A gloved hand, a swatter and a picnic full of flies. Last one buzzing wins.', note: 'No flashing. Shaking can be turned off', background: '#cfe36a', color: '#23202e' },
  { id: 'bulls', label: 'Bulls', blurb: 'You are a paper bull with scissor-blade horns. Last one running wins.', note: 'No flashing. Shaking can be turned off', background: '#2746b0', color: '#ffffff' },
];
// One small style rule per game, as a real file because the security policy blocks inline styles
// The home page wheel is painted with one slice per game. Slice 0 faces the viewer, the rest run anticlockwise.
const slice = 360 / games.length, slices = games.map((_, i) => games[(games.length - i) % games.length]);
export const gameCss = games.map(g => `[data-game=${g.id}]{--bg:${g.background};--fg:${g.color}}`).join('\n')
  + `\n.disc{background:conic-gradient(from ${180 - slice / 2}deg,${slices.map((g, i) => `${g.background} ${i * slice}deg ${(i + 1) * slice}deg`).join(',')})}`;
