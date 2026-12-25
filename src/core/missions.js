import * as ridge from './meadow-ridge.js';
import { balance } from './fatigue.js';

export const escapeLayout = [
  'Zgggggg???gggg',
  'Zggggggggggggg',
  'Z.............',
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
    ...escapeBoard, overview:true,
    id: 'finns-escape', name: "Finn's Escape", version: 1,
    objective: 'Reach the green exit.',
    dialogue: [
      "There's a whole horde behind me. I've got to keep moving.",
      "Wait... more of them up ahead. I'd better keep my distance for now.",
      "Zombies will appear on the flashing tiles after your turn. Keep your distance and save enough stamina to escape.",
    ],
    survivors: [{name:'Finn', hp:balance.survivor.hp, position:markers('F')[0], facing:1}],
    deployment: markers('Z'), warnings: markers('?'), detectionRadius: Infinity,
    ambush: [],
  };
}

export const escape = createEscapeMission(escapeLayout);

export const meadow = {
  ...board(ridge.layout, ridge.terrain),
  id: 'meadow-ridge', name: 'Meadow Ridge', version: 3,
  objective: 'Reach the exit', packObjective: 'Grab the backpack',
  packId: ridge.idAt(ridge.pack), bonusPackId: ridge.idAt(ridge.bonusPack),
  survivors: ridge.party.map(({at,...stats}) => ({...stats, position:ridge.idAt(at), facing:1})),
  deployment: ridge.ahead.map(ridge.idAt), warnings: [], detectionRadius: ridge.detectionRadius,
  ambushRadius: ridge.ambushRadius, ambushSteps: ridge.ambushSteps,
  ambush: ridge.ambush.map(group => group.map(ridge.idAt)),
};

export const missions = [escape, meadow];
