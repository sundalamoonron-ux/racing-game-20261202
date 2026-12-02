// Ember Ridge Grand Prix — configuration: world size, race rules, car roster,
// track shape and palette. Every tunable number lives here so the other
// modules stay pure logic and drawing.

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const TRACK_HALF_WIDTH = 46;
export const TOTAL_LAPS = 3;
export const RACE_SEED = 20261202;

// Control points of the Ember Ridge circuit, in world coordinates, in the
// order the cars drive them (counter-clockwise). The loop has a long start
// straight, a fast right sweeper, a tight hairpin at the top, an S-curve on
// the left and a downhill kink back onto the straight — a shape you can
// recognise from a single screenshot.
export const TRACK_CONTROL_POINTS = [
  { x: 640, y: 618 },
  { x: 920, y: 618 },
  { x: 1108, y: 560 },
  { x: 1152, y: 428 },
  { x: 1086, y: 268 },
  { x: 918, y: 178 },
  { x: 762, y: 224 },
  { x: 646, y: 148 },
  { x: 500, y: 196 },
  { x: 392, y: 318 },
  { x: 226, y: 372 },
  { x: 158, y: 498 },
  { x: 236, y: 612 },
  { x: 420, y: 640 },
];

// The three cars the player can pick on the menu. Each plays differently:
// the Comet is quick off the line, the Falcon has the highest top speed and
// the Badger grips hardest through the hairpin.
export const PLAYER_CARS = [
  {
    id: 'comet',
    name: 'Comet',
    color: '#e63946',
    dark: '#8f1d27',
    number: 7,
    topSpeed: 190,
    accel: 150,
    grip: 2.7,
    blurb: 'Quick off the line',
  },
  {
    id: 'falcon',
    name: 'Falcon',
    color: '#f4a259',
    dark: '#9c5a1d',
    number: 21,
    topSpeed: 210,
    accel: 130,
    grip: 2.45,
    blurb: 'Fastest on the straight',
  },
  {
    id: 'badger',
    name: 'Badger',
    color: '#2a9d8f',
    dark: '#14524b',
    number: 33,
    topSpeed: 178,
    accel: 140,
    grip: 3.15,
    blurb: 'Grips the hairpin',
  },
];

// The three AI rivals. Each has a name, a colour, a number and a driving
// style: a slightly different top speed, cornering bravery and wobble.
export const RIVAL_DEFS = [
  { name: 'Vex', color: '#7b2fbe', dark: '#43146e', number: 12, topSpeed: 196, accel: 138, grip: 2.6, bravery: 0.94, wobble: 0.05 },
  { name: 'Mira', color: '#4361ee', dark: '#1d2f7a', number: 44, topSpeed: 186, accel: 144, grip: 2.85, bravery: 0.9, wobble: 0.03 },
  { name: 'Juno', color: '#e9c46a', dark: '#8a6d1f', number: 88, topSpeed: 204, accel: 132, grip: 2.5, bravery: 0.97, wobble: 0.07 },
];

export const PALETTE = {
  grassLight: '#4d8a3f',
  grassDark: '#3f7a35',
  grassStripe: '#47853a',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  curbRed: '#d64545',
  curbWhite: '#f2ede4',
  lineWhite: '#e8e6df',
  sand: '#d9c08a',
  water: '#3d7ea6',
  tree: '#2c6b2f',
  treeDark: '#235726',
  grandstand: '#8d99ae',
  grandstandRoof: '#ef476f',
  tire: '#22252b',
  tireRing: '#3d4149',
};

// Physics tuning shared by player and AI cars.
export const PHYSICS = {
  brakeForce: 260,
  reverseTopSpeed: 65,
  dragPerSecond: 0.22,
  grassDragPerSecond: 1.15,
  grassTopSpeed: 85,
  wallBounce: 0.55,
  offTrackRumble: 6,
  // A car drifting hard through a corner leaves marks and scrubs speed.
  driftSpeedThreshold: 120,
  driftGripLoss: 0.55,
};
