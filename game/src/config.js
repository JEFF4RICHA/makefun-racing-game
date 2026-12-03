// Ember Coast GP — configuration: the track, the cars, the race.
// Everything tunable lives here so the other files stay about behaviour.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;

// The circuit: control points of a closed loop in world units.
// Shape: long main straight along the bottom, a hairpin at the left,
// S-curves across the top, a fast sweeper down the right side.
export const TRACK_POINTS = [
  [300, 1180], [720, 1330], [1230, 1290], [1680, 1380],
  [2020, 1180], [2160, 860], [1980, 560], [2100, 300],
  [1720, 170], [1220, 260], [820, 140], [470, 330],
  [330, 680], [560, 920],
];
export const TRACK_HALF_WIDTH = 58;
export const TRACK_SAMPLES = 720;

// Cars: length/width in world units, top speed in units/s, accel, grip.
// The four cars play differently: the player car is the quickest off the
// line, the rivals trade top speed for cornering or the other way round.
export const CARS = [
  { name: 'EMBER', color: '#ff5a1f', roof: '#ffd23e', topSpeed: 430, accel: 300, grip: 3.4, isPlayer: true },
  { name: 'TEAL', color: '#0fb5a6', roof: '#e8fff9', topSpeed: 438, accel: 285, grip: 3.1, isPlayer: false },
  { name: 'VIOLET', color: '#7c4dff', roof: '#f3e8ff', topSpeed: 422, accel: 310, grip: 3.7, isPlayer: false },
  { name: 'GOLD', color: '#f5b301', roof: '#fff7d6', topSpeed: 445, accel: 275, grip: 2.9, isPlayer: false },
];
export const CAR_LENGTH = 46;
export const CAR_WIDTH = 24;

// Race feel.
export const COUNTDOWN_SECONDS = 3;
export const OFFTRACK_DRAG = 0.55; // top-speed factor on grass/sand
export const WALL_BOUNCE = 0.82; // speed kept after a wall scrape
export const DRIFT_SLIP = 0.86; // how much sideways velocity survives a step while drifting
export const NORMAL_SLIP = 0.55;
export const BEST_KEY = 'ember-coast-gp-best-ms';
