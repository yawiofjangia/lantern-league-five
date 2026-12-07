// shots.js — the four staged scenes the entry's screenshots are taken
// from. Each scene arranges the real match state — score, clock, players,
// ball, banners — into a moment that shows the game at its most complete,
// then the ordinary renderer paints it. Nothing here draws; it only sets
// the stage, deterministically, from a seed.

import { placeBall } from './ball.js';
import { burstConfetti, clearConfetti, stepConfetti } from './crowd.js';
import { project } from './projection.js';

function player(state, team, num) {
  return state.players.find((p) => p.team === team && p.num === num);
}

function put(state, team, num, x, y, opts = {}) {
  const p = player(state, team, num);
  p.x = x;
  p.y = y;
  p.vx = opts.vx || 0;
  p.vy = opts.vy || 0;
  p.facing = opts.facing || (opts.vx ? Math.sign(opts.vx) : p.facing);
  p.runPhase = opts.runPhase ?? p.runPhase;
  p.celebrate = opts.celebrate || 0;
  p.dive = opts.dive || 0;
  p.diveDir = opts.diveDir || 1;
  p.stumble = 0;
  p.target = null;
  return p;
}

// Point the mouse at a field position so the aim arrow draws where the
// scene wants it, through the same event path a real mouse takes.
function aimMouseAt(canvas, fieldX, fieldY) {
  const s = project(fieldX, fieldY);
  const rect = canvas.getBoundingClientRect();
  const clientX = rect.left + (s.x / 1280) * rect.width;
  const clientY = rect.top + (s.y / 720) * rect.height;
  canvas.dispatchEvent(new MouseEvent('mousemove', { clientX, clientY }));
}

function baseMatch(state) {
  state.score = [2, 1];
  state.half = 2;
  state.scorers = [
    { team: 0, name: 'Jun', minute: 23 },
    { team: 1, name: 'Tova', minute: 41 },
    { team: 0, name: 'Sable', minute: 58 },
  ];
  state.stats = { shots: [8, 5], onTarget: [4, 2], possession: [62, 52] };
  state.paused = false;
  state.charge = null;
  state.banner = null;
  state.passTarget = null;
  clearConfetti();
}

// Shot 1, the cover: a live second-half attack. Jun carries the ball into
// Comet territory with the aim arrow up, Sable runs beyond him, Ilsa
// presses, and the whole arena — both goals, both teams, score bug and
// clock — reads in one glance.
function stageCover(state, canvas) {
  baseMatch(state);
  state.phase = 'play';
  state.clock = 30.68; // 63:24 on the broadcast clock
  state.excitement = 0.32;
  const jun = put(state, 0, 9, 6.4, 1.6, { vx: 3.4, vy: -0.8, runPhase: 2.1 });
  put(state, 0, 8, 9.9, -4.1, { vx: 3.7, vy: -0.3, runPhase: 4.4 });
  put(state, 0, 4, -8.5, -4.2, { vx: 1.2, runPhase: 1.2 });
  put(state, 0, 5, -8.8, 4.6, { vx: 1.0, runPhase: 3.3 });
  put(state, 0, 1, -18.4, 0.6, {});
  put(state, 1, 10, 8.6, 0.1, { vx: -3.2, vy: 0.7, runPhase: 5.1 });
  put(state, 1, 6, 11.4, 3.4, { vx: -1.6, runPhase: 0.6 });
  put(state, 1, 3, 12.6, -4.4, { vx: -1.2, runPhase: 2.8 });
  put(state, 1, 11, -2.4, 3.2, { vx: -0.8, runPhase: 1.9 });
  put(state, 1, 1, 18.5, 0.9, {});
  placeBall(state.ball, 7.0, 1.3, jun);
  state.ball.owner = jun;
  state.controlled = jun;
  state.lastToucher = jun;
  aimMouseAt(canvas, 10.6, -3.9);
  return { scene: 'cover', score: '2-1', clock: '63:24' };
}

// Shot 2: the shot itself. Jun has just struck it — the ball is climbing
// toward the top corner with its shadow left behind on the turf, Vera is
// airborne in a full-stretch dive, and Rune arrives a stride too late.
function stageAttack(state, canvas) {
  baseMatch(state);
  state.phase = 'play';
  state.clock = 36.4; // 67:24
  state.excitement = 0.62;
  const jun = put(state, 0, 9, 11.6, -1.1, { vx: 2.6, vy: -0.3, runPhase: 5.6 });
  put(state, 0, 8, 6.8, -4.8, { vx: 3.4, runPhase: 2.2 });
  put(state, 0, 4, -6.4, -4.6, { vx: 1.4, runPhase: 0.9 });
  put(state, 0, 5, -7.2, 4.4, { vx: 1.2, runPhase: 4.1 });
  put(state, 0, 1, -18.3, -0.4, {});
  const vera = put(state, 1, 1, 18.6, -0.7, { vy: -4.6, dive: 0.5, diveDir: -1 });
  put(state, 1, 6, 13.1, 0.9, { vx: -3.6, vy: -0.6, runPhase: 3.7 });
  put(state, 1, 3, 14.8, -5.2, { vx: -2.0, runPhase: 1.4 });
  put(state, 1, 10, 4.2, 1.8, { vx: -2.8, runPhase: 2.5 });
  put(state, 1, 11, -3.6, 2.6, { vx: -1.0, runPhase: 0.3 });
  const ball = state.ball;
  placeBall(ball, 16.1, -1.7, null);
  ball.z = 1.55;
  ball.vx = 17;
  ball.vy = -1.1;
  ball.vz = 2.4;
  ball.shotBy = jun;
  ball.lastTouch = 0;
  ball.trail = [
    { x: 12.4, y: -1.15, z: 0.25 },
    { x: 13.3, y: -1.3, z: 0.62 },
    { x: 14.2, y: -1.45, z: 0.98 },
    { x: 15.1, y: -1.58, z: 1.28 },
    { x: 15.7, y: -1.66, z: 1.45 },
  ];
  state.lastShotPower = 0.86;
  state.controlled = jun;
  state.lastToucher = jun;
  aimMouseAt(canvas, 19.8, -2.1);
  void vera;
  return { scene: 'attack', ballHeight: ball.z, keeperDiving: true };
}

// Shot 3: the goal. The ball sits in the net, Jun's arms are up, the
// Lanterns celebrate around him, confetti falls through the floodlights
// and the crowd is on its feet behind the GOAL banner.
function stageGoal(state) {
  baseMatch(state);
  state.score = [3, 1];
  state.scorers = [...state.scorers, { team: 0, name: 'Jun', minute: 68 }];
  state.stats = { shots: [9, 5], onTarget: [5, 2], possession: [66, 54] };
  state.phase = 'goal';
  state.phaseTimer = 2.4;
  state.clock = 37.2; // 67:12
  state.excitement = 1;
  state.banner = { title: 'GOAL!', sub: 'Jun scores for Harbor Lanterns · LAN 3–1 COM' };
  put(state, 0, 9, 13.4, -2.0, { celebrate: 3, facing: 1 });
  put(state, 0, 8, 10.6, -4.4, { celebrate: 3, vx: 2.2, runPhase: 1.1 });
  put(state, 0, 4, -5.8, -4.8, { celebrate: 3 });
  put(state, 0, 5, -6.6, 4.2, { celebrate: 3 });
  put(state, 0, 1, -18.2, 0.2, { celebrate: 3 });
  put(state, 1, 1, 18.8, -1.9, { dive: 0.3, diveDir: -1 });
  put(state, 1, 6, 13.6, 1.2, { vx: -0.6 });
  put(state, 1, 3, 15.2, -5.4, {});
  put(state, 1, 10, 5.4, 2.2, {});
  put(state, 1, 11, -2.8, 2.8, {});
  const ball = state.ball;
  placeBall(ball, 20.85, -1.85, null);
  ball.z = 0.35;
  ball.lastTouch = 0;
  state.controlled = player(state, 0, 9);
  burstConfetti(11, 190);
  for (let i = 0; i < 70; i++) stepConfetti(1 / 60); // let it fall into frame
  return { scene: 'goal', score: '3-1', confetti: 190 };
}

// Shot 4: full time. The result card over the quiet pitch: final score,
// every scorer, and the shots, on-target and possession bars that prove
// the match ran its course and ended.
function stageFulltime(state) {
  baseMatch(state);
  state.score = [3, 1];
  state.scorers = [...state.scorers, { team: 0, name: 'Jun', minute: 68 }];
  state.stats = { shots: [11, 7], onTarget: [6, 3], possession: [84, 66] };
  state.phase = 'fulltime';
  state.clock = 75;
  state.excitement = 0.4;
  for (const p of state.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.celebrate = 0;
    p.dive = 0;
  }
  placeBall(state.ball, 0, 0, null);
  return { scene: 'fulltime', score: '3-1', possession: '56-44' };
}

export function stageShot(state, name, canvas) {
  switch (name) {
    case 'cover': return stageCover(state, canvas);
    case 'attack': return stageAttack(state, canvas);
    case 'goal': return stageGoal(state);
    case 'fulltime': return stageFulltime(state);
    default: return stageCover(state, canvas);
  }
}
