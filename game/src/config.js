// config.js — every constant the match is tuned by: pitch geometry in
// metres, the two fictional clubs and their kits, player and ball physics,
// match timing, and the three difficulty grades. No behaviour lives here;
// other modules read these tables and act on them.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch: a 40 x 24 metre five-a-side court. Field coordinates run
// x in [-20, 20] (goal to goal) and y in [-12, 12] (touchline to touchline).
export const PITCH = {
  halfLength: 20,
  halfWidth: 12,
  goalHalfWidth: 2.5, // goal mouth spans y in [-2.5, 2.5]
  goalDepth: 1.3,
  crossbarHeight: 2.2,
  boxDepth: 8,
  boxHalfWidth: 6,
  penaltySpot: 6,
  centreCircle: 4.5,
  cornerArc: 1.2,
};

export const TEAMS = [
  {
    id: 'lanterns',
    short: 'LAN',
    name: 'Harbor Lanterns',
    shirt: '#ffb52e',
    shirtDark: '#e08f00',
    shorts: '#173a5e',
    socks: '#ffb52e',
    keeperShirt: '#2fd4a7',
    skinTones: ['#f2c79b', '#c98a5a', '#8a5a3b', '#f7d7b5', '#6e452a'],
    attackDir: 1, // Lanterns attack the right-hand goal in both halves
    players: [
      { role: 'GK', num: 1, name: 'Miro', home: [-18.6, 0] },
      { role: 'DF', num: 4, name: 'Bex', home: [-11, -4.5] },
      { role: 'DF', num: 5, name: 'Odo', home: [-11, 4.5] },
      { role: 'MF', num: 8, name: 'Sable', home: [-3, 0] },
      { role: 'FW', num: 9, name: 'Jun', home: [4, -1] },
    ],
  },
  {
    id: 'comets',
    short: 'COM',
    name: 'Violet Comets',
    shirt: '#8b5cf6',
    shirtDark: '#6d3fd4',
    shorts: '#f4f1ff',
    socks: '#8b5cf6',
    keeperShirt: '#ff5d8f',
    skinTones: ['#c98a5a', '#f2c79b', '#6e452a', '#8a5a3b', '#f7d7b5'],
    attackDir: -1,
    players: [
      { role: 'GK', num: 1, name: 'Vera', home: [18.6, 0] },
      { role: 'DF', num: 3, name: 'Pell', home: [11, 4.5] },
      { role: 'DF', num: 6, name: 'Rune', home: [11, -4.5] },
      { role: 'MF', num: 10, name: 'Ilsa', home: [3, 0] },
      { role: 'FW', num: 11, name: 'Tova', home: [-4, 1] },
    ],
  },
];

export const PLAYER_TUNING = {
  walkSpeed: 4.3, // metres per second
  sprintSpeed: 6.6,
  dribbleFactor: 0.86, // carriers run a little slower
  accel: 22,
  staminaDrain: 0.24, // per second of sprinting
  staminaRegen: 0.11, // per second while not sprinting
  staminaFloor: 0.18, // below this, sprint gives nothing
  tackleReach: 1.05,
  tackleCooldown: 0.85,
  stumbleTime: 0.62,
  pickupRadius: 0.72,
  trapSpeed: 9.5, // faster loose balls deflect instead of sticking
};

export const BALL_TUNING = {
  radius: 0.22,
  groundFriction: 0.9, // exponential damping per second on the turf
  stopSpeed: 0.35,
  gravity: 17,
  bounceKeep: 0.42,
  postRadius: 0.14,
  passSpeedMin: 8,
  passSpeedPerMetre: 0.85,
  shotSpeedBase: 13,
  shotSpeedPerPower: 17,
  shotLiftPerPower: 5.6,
  chargeTime: 0.85, // seconds to reach full shot power
};

export const MATCH_TUNING = {
  halfSeconds: 75, // real seconds per half; the clock shows 45:00
  kickoffPause: 1.1,
  goalCelebration: 3.0,
  halftimePause: 2.6,
  restartPause: 1.0,
};

// Difficulty grades scale the Violet Comets: how fast they run, how quickly
// the keeper reacts, and how often their decisions pick the best option.
export const DIFFICULTIES = {
  amateur: { label: 'Amateur', aiSpeed: 0.9, keeperReaction: 0.34, decisionQuality: 0.55, pressRange: 7 },
  pro: { label: 'Pro', aiSpeed: 1.0, keeperReaction: 0.22, decisionQuality: 0.78, pressRange: 9 },
  star: { label: 'Star', aiSpeed: 1.07, keeperReaction: 0.13, decisionQuality: 0.93, pressRange: 11 },
};

export const AD_BOARDS = [
  { text: 'NOODLE MOON', bg: '#ffcf3f', fg: '#3a2400' },
  { text: 'ORBIT TEA', bg: '#173a5e', fg: '#bfe3ff' },
  { text: 'VELVET FM 98.2', bg: '#5b21b6', fg: '#ede9fe' },
  { text: 'POCKET ROCKETS', bg: '#0f766e', fg: '#ccfbf1' },
  { text: 'MERIDIAN ROOF', bg: '#7f1d3a', fg: '#ffe4e6' },
  { text: 'LANTERN LEAGUE', bg: '#111827', fg: '#fbbf24' },
];
