import { rearHorde, yellowPackHorde, exitHorde } from './meadow-traps.js';
import * as ridge from './meadow-ridge.js';
import { balance } from './fatigue.js';

export const escapeLayout = [
  'Zgggggg???gggg',
  'Zggggggggggggg',
  'Z..........?..',
  'Z........????.',
  'ZF........???.',
  'Z....?...???..',
  'Zggggggg???ggE',
  'Zgggg?????gggg',
];

function board(layout, terrain) {
  const width = layout[0].length, rows = layout.length;
  const tiles = layout.flatMap((line,y) => [...line].map((mark,x) => ({
    id: y*width+x, x, y, ...terrain(x,y,mark),
  })));
  function tileAt(x,y) {
    if (x >= 0 && x < width && y >= 0 && y < rows) return tiles[y*width+x];
  }
  return { width, rows, tiles, tileAt };
}

export function createEscapeMission(layout) {
  const escapeBoard = board(layout, (x,y,mark) => ({
    height: 0, dirt: y >= 2 && y <= 5, exit: mark === 'E',
  }));
  const markers = symbol => escapeBoard.tiles.filter(t => layout[t.y][t.x] === symbol).map(t => t.id);

  return {
    ...escapeBoard, overview:true, waveMission:true,
    id: 'finns-escape', name: "Finn's Escape", version: 1,
    objective: 'Reach the green exit.',
    dialogue: [
      "There's a whole horde behind me. I've got to keep moving.",
      "Wait... more of them up ahead. I'd better keep my distance for now.",
      "Zombies will appear on the flashing tiles after your turn. Keep your distance and save enough stamina to escape.",
    ],
    survivors: [{name:'Finn', hp:balance.survivor.hp, position:markers('F')[0], facing:1}],
    deployment: markers('Z'), warnings: markers('?'), detectionRadius: Infinity,
  };
}

export const escape = createEscapeMission(escapeLayout);

const ridgeBoard = board(ridge.layout, ridge.terrain);
function sites(overlay) {
  return ridgeBoard.tiles.filter(t=>overlay[t.y]?.[t.x]==='?' && !t.object).map(t=>t.id);
}

export const meadow = {
  ...ridgeBoard,
  id: 'meadow-ridge', name: 'Meadow Ridge', version: 3,
  objective: 'Reach the exit', packObjective: 'Grab the backpack',
  packId: ridge.idAt(ridge.pack), bonusPackId: ridge.idAt(ridge.bonusPack),
  survivors: ridge.party.map(({at,...stats}) => ({...stats, position:ridge.idAt(at), facing:1})),
  deployment: ridge.ahead.map(ridge.idAt), warnings: [], detectionRadius: ridge.detectionRadius,
  traps: {rear:sites(rearHorde), pack:sites(yellowPackHorde), exit:sites(exitHorde)},
  rearTurn:ridge.rearTurn, exitRadius:ridge.exitRadius, hordeLine:ridge.hordeLine,
  exits:ridgeBoard.tiles.filter(t=>t.exit),
};


// # masonry, S pantry shelves, digits are fixed actors in initiative order.
export const raulLayout = [
  '########?.....',
  '########......',
  '########......',
  'R.123..DT..?.E',
  '########......',
  '########......',
  '########?.....',
];

export const liaLayout = [
  '#########',
  '#SSS3SSS#',
  '#SSS2SSS#',
  '#SSS.ESS#',
  '#SSS.SSS#',
  '??L1..SS#',
  '#########',
];

function house(layout, hero, id, name, dialogue) {
  const map = board(layout, (x,y,mark)=>({
    height:0, exit:mark==='E', mark, dirt:!'#S'.includes(mark),
    object:mark==='#' ? 'wall' : mark==='S' ? 'shelf' : undefined,
  }));
  const find = mark => map.tiles.find(t=>t.mark===mark).id;
  return {
    ...map, id,name,version:1,dialogue,indoor:true,overview:true, waveMission:true,
    objective:'Reach the green exit.', detectionRadius:Infinity,
    survivors:[{name:hero, hp:balance.survivor.hp, position:find(hero[0]), facing:1}],
    deployment:['1','2','3'].map(find),
    warnings:map.tiles.filter(t=>t.mark==='?').map(t=>t.id),
  };
}

export const raul = house(raulLayout,'Raul','raul_tutorial',"Raul's Last Stand",[
  'They can only come at me one at a time in this hallway.',
]);
raul.triggerId = 'hall_1';
raul.openingFocus = raul.tileAt(3,3).id;
raul.waveFocus = raul.tileAt(8,3).id;

export const lia = house(liaLayout,'Lia','lia_tutorial',"Lia's Room",[
  "I'm exhausted. I can't fight them right now, but one strong shove might get me to the exit.",
]);
lia.startStamina = 50;
lia.openingFocus = lia.tileAt(4,4).id;
const tutorials = [escape, raul, lia];
export const missions = [...tutorials, meadow];

export function nextTutorial(current, completed) {
  const start = tutorials.indexOf(current);
  if (start < 0) return null;
  for (let offset=1; offset<tutorials.length; offset++) {
    const candidate = tutorials[(start+offset)%tutorials.length];
    if (!completed.has(candidate.id)) return candidate;
  }
  return meadow;
}
