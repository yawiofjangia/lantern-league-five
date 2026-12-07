// match.js — the match itself. This module owns the state of play: the
// score, the clock, the phase machine (title, kickoff, play, goal,
// halftime, restarts, full time), possession, tackles, passes, charged
// shots, keeper saves and the statistics the full-time card reports. It
// reads the human's intentions from input.js and the AI's from ai.js.

import { TEAMS, PITCH, PLAYER_TUNING, BALL_TUNING, MATCH_TUNING } from './config.js';
import { createPlayers, resetToFormation, steerPlayer, integratePlayer, attemptTackle } from './players.js';
import { createBall, placeBall, kickBall, passBallTo, stepBall } from './ball.js';
import { createBrains, runBrains, bestPassTarget } from './ai.js';
import { moveVector, isHeld, wasPressed, aimPoint } from './input.js';

export function createMatch() {
  const players = createPlayers();
  const state = {
    phase: 'title',
    paused: false,
    players,
    ball: createBall(),
    brains: createBrains(),
    score: [0, 0],
    half: 1,
    clock: 0,
    phaseTimer: 0,
    controlled: players.find((p) => p.team === 0 && p.role === 'FW'),
    charge: null, // shot power 0..1 while the shoot key is held
    scorers: [],
    stats: { shots: [0, 0], onTarget: [0, 0], possession: [0, 0] },
    difficulty: 'pro',
    excitement: 0.15,
    banner: null, // { title, sub } shown by the HUD
    restart: null, // { kind, team, x, y, taker }
    kickoffTeam: 0,
    lastToucher: null,
    passTarget: null,
    switchTimer: 0,
    time: 0,
    fx: null, // sound and confetti callbacks wired by main.js
  };
  resetToFormation(players, 0);
  placeBall(state.ball, 0, 0, state.controlled);
  return state;
}

export function startMatch(state) {
  state.score = [0, 0];
  state.scorers = [];
  state.stats = { shots: [0, 0], onTarget: [0, 0], possession: [0, 0] };
  state.half = 1;
  state.clock = 0;
  state.kickoffTeam = 0;
  for (const p of state.players) p.stamina = 1;
  beginKickoff(state, 0);
}

export function setDifficulty(state, key) {
  state.difficulty = key;
}

function beginKickoff(state, team) {
  state.phase = 'kickoff';
  state.phaseTimer = MATCH_TUNING.kickoffPause;
  state.kickoffTeam = team;
  state.charge = null;
  state.passTarget = null;
  resetToFormation(state.players, team);
  const taker = state.players.find((p) => p.team === team && p.role === 'FW');
  placeBall(state.ball, 0, 0, taker);
  state.lastToucher = taker;
  state.controlled = team === 0 ? taker : nearestLantern(state, state.ball);
  state.banner = state.half === 1 && state.score[0] + state.score[1] === 0
    ? { title: 'KICK OFF', sub: `${TEAMS[0].name} vs ${TEAMS[1].name}` }
    : { title: 'KICK OFF', sub: scoreLine(state) };
}

export function scoreLine(state) {
  return `${TEAMS[0].short} ${state.score[0]}–${state.score[1]} ${TEAMS[1].short}`;
}

// The match clock as a broadcast graphic reads it: two 45-minute halves
// stretched over the real seconds each half lasts.
export function displayClock(state) {
  const minuteFloat = (state.half - 1) * 45 + (state.clock / MATCH_TUNING.halfSeconds) * 45;
  const mm = Math.floor(minuteFloat);
  const ss = Math.floor((minuteFloat - mm) * 60);
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

export function displayMinute(state) {
  return Math.floor((state.half - 1) * 45 + (state.clock / MATCH_TUNING.halfSeconds) * 45) + 1;
}

function nearestLantern(state, point) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

// --- Verbs the brains and the human share ----------------------------------

function doPass(state, from, receiver) {
  const lead = 0.35;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  passBallTo(state.ball, from, tx, ty);
  state.passTarget = receiver;
  state.lastToucher = from;
  state.fx?.onKick(0.35);
}

function doShoot(state, from, aimX, aimY, power) {
  const speed = BALL_TUNING.shotSpeedBase + BALL_TUNING.shotSpeedPerPower * power;
  const lift = BALL_TUNING.shotLiftPerPower * power * (0.55 + power * 0.6);
  const spread = (Math.random() - 0.5) * power * 0.9;
  kickBall(state.ball, from, aimX - state.ball.x, aimY + spread - state.ball.y, speed, lift, true);
  state.passTarget = null;
  state.lastToucher = from;
  state.lastShotPower = power;
  state.stats.shots[from.team] += 1;
  state.excitement = Math.max(state.excitement, 0.5);
  state.fx?.onKick(0.5 + power * 0.5);
}

function doTackle(state, tackler) {
  const ball = state.ball;
  if (!ball.owner || ball.owner.team === tackler.team) return;
  if (!attemptTackle(tackler, ball)) return;
  const carrier = ball.owner;
  // Win chance: tackling face-on works, lunging from behind rarely does,
  // and fresh legs beat tired ones.
  const toCarrier = Math.atan2(carrier.y - tackler.y, carrier.x - tackler.x);
  const carrierDir = Math.atan2(carrier.vy, carrier.vx);
  const angleGap = Math.abs(normaliseAngle(toCarrier - carrierDir));
  let chance = 0.52 + (angleGap > 2.2 ? 0.18 : angleGap < 0.9 ? -0.16 : 0.04);
  chance += (tackler.stamina - carrier.stamina) * 0.14;
  // A carrier standing still is a sitting target; a moving one shields.
  if (Math.hypot(carrier.vx, carrier.vy) < 1) chance += 0.12;
  if (tackler.team === 0) chance += 0.05; // a small home-crowd edge for the human
  state.fx?.onTackle();
  if (Math.random() < chance) {
    state.passTarget = null;
    ball.lastTouch = tackler.team;
    state.lastToucher = tackler;
    carrier.stumble = Math.max(carrier.stumble, 0.3);
    if (Math.random() < 0.65) {
      // Clean win: the tackler comes away with the ball.
      ball.owner = tackler;
      ball.shotBy = null;
      ball.vx = tackler.vx;
      ball.vy = tackler.vy;
      ball.z = 0;
      ball.vz = 0;
    } else {
      // Scrappy win: the ball squirts sideways into space, and the beaten
      // carrier is briefly barred from snatching it straight back.
      ball.owner = null;
      const awayX = tackler.x - carrier.x;
      const awayY = tackler.y - carrier.y;
      const len = Math.hypot(awayX, awayY) || 1;
      const side = Math.random() < 0.5 ? 1 : -1;
      ball.vx = (-awayY / len) * side * 3.2 + (awayX / len) * 1.2;
      ball.vy = (awayX / len) * side * 3.2 + (awayY / len) * 1.2;
      ball.kicker = carrier;
      ball.kickerGrace = 0.35;
    }
  } else {
    tackler.stumble = PLAYER_TUNING.stumbleTime;
  }
}

function normaliseAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// --- The step ----------------------------------------------------------------

export function stepMatch(state, dt) {
  state.time += dt;
  state.excitement = Math.max(0.15, state.excitement - dt * 0.16);
  if (state.paused) return;

  switch (state.phase) {
    case 'title':
      idleFormation(state, dt);
      return;
    case 'kickoff':
      idleFormation(state, dt);
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        state.banner = null;
        state.fx?.onWhistle(1);
      }
      return;
    case 'goal':
      celebrateStep(state, dt);
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) beginKickoff(state, state.concededTeam ?? 1);
      return;
    case 'halftime':
      idleFormation(state, dt);
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.half = 2;
        state.clock = 0;
        beginKickoff(state, 1);
      }
      return;
    case 'restart':
      restartStep(state, dt);
      return;
    case 'fulltime':
      idleFormation(state, dt);
      return;
    default:
      playStep(state, dt);
  }
}

function idleFormation(state, dt) {
  for (const p of state.players) {
    steerPlayer(p, p.x, p.y, 0.2, dt);
    integratePlayer(p, dt);
  }
  if (state.ball.owner) stepBall(state.ball, dt);
}

function celebrateStep(state, dt) {
  for (const p of state.players) {
    if (p.celebrate > 0) {
      steerPlayer(p, p.x, p.y, 0.1, dt);
    } else {
      steerPlayer(p, p.home.x, p.home.y, 0.45, dt);
    }
    integratePlayer(p, dt);
  }
  stepBall(state.ball, dt);
}

function playStep(state, dt) {
  const ball = state.ball;
  state.clock += dt;
  if (ball.owner) state.stats.possession[ball.owner.team] += dt;

  // Half and full time.
  if (state.clock >= MATCH_TUNING.halfSeconds) {
    if (state.half === 1) {
      state.phase = 'halftime';
      state.phaseTimer = MATCH_TUNING.halftimePause;
      state.banner = { title: 'HALF-TIME', sub: scoreLine(state) };
      state.fx?.onWhistle(2);
      resetToFormation(state.players, 1);
      placeBall(ball, 0, 0, null);
      return;
    }
    state.phase = 'fulltime';
    state.banner = null;
    state.fx?.onWhistle(3);
    return;
  }

  handleHuman(state, dt);
  runBrains(state, state.brains, dt, {
    pass: (from, receiver) => doPass(state, from, receiver),
    shoot: (from, aimX, aimY, power) => doShoot(state, from, aimX, aimY, power),
    tackle: (p) => doTackle(state, p),
  });

  // The intended receiver runs to meet the pass.
  if (state.passTarget && !ball.owner) {
    const r = state.passTarget;
    const t = Math.min(0.6, Math.hypot(ball.x - r.x, ball.y - r.y) / 10);
    r.target = { x: ball.x + ball.vx * t, y: ball.y + ball.vy * t };
    r.targetSpeed = 1;
    r.wantsSprint = true;
  }

  // Move everyone: the human's player by hand, the rest toward brain targets.
  for (const p of state.players) {
    if (p === state.controlled) continue;
    if (p.target) {
      const factor = (ball.owner === p ? PLAYER_TUNING.dribbleFactor : 1) * (p.targetSpeed || 1);
      steerPlayer(p, p.target.x, p.target.y, factor, dt, p.wantsSprint);
    }
    integratePlayer(p, dt);
  }
  integratePlayer(state.controlled, dt);
  separatePlayers(state);

  const event = stepBall(ball, dt);
  if (event) handleBallEvent(state, event);
  if (state.phase !== 'play') return;
  handlePickups(state);
  updateControlSwitch(state, dt);
}

function handleHuman(state, dt) {
  const ball = state.ball;
  const me = state.controlled;
  const move = moveVector();
  const sprint = isHeld('sprint');
  const factor = ball.owner === me ? PLAYER_TUNING.dribbleFactor : 1;
  if (move.x !== 0 || move.y !== 0) {
    steerPlayer(me, me.x + move.x * 3, me.y + move.y * 3, factor, dt, sprint);
  } else {
    steerPlayer(me, me.x, me.y, 0.3, dt);
  }

  if (ball.owner === me) {
    const aim = aimPoint();
    const aimDx = aim.x - me.x;
    const aimDy = aim.y - me.y;
    const aimLen = Math.hypot(aimDx, aimDy) || 1;
    if (wasPressed('pass')) {
      const receiver = bestPassTarget(state, me, aimDx / aimLen, aimDy / aimLen);
      if (receiver) doPass(state, me, receiver);
      else passBallTo(ball, me, clamp(aim.x, -19, 19), clamp(aim.y, -11, 11));
      state.passTarget = receiver;
      state.lastToucher = me;
      state.fx?.onKick(0.35);
    }
    if (isHeld('shoot')) {
      state.charge = Math.min(1, (state.charge || 0) + dt / BALL_TUNING.chargeTime);
    } else if (state.charge !== null && state.charge > 0.04) {
      const goalX = PITCH.halfLength;
      const aimY = clamp(aim.y, -3.4, 3.4);
      doShoot(state, me, goalX, aimY, state.charge);
      state.charge = null;
    } else {
      state.charge = null;
    }
  } else {
    state.charge = null;
    if (wasPressed('tackle') || wasPressed('pass')) doTackle(state, me);
    if (wasPressed('switch')) {
      state.controlled = nextLantern(state);
      state.switchTimer = 0.7;
    }
  }
}

function nextLantern(state) {
  const outfield = state.players
    .filter((p) => p.team === 0 && p.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - state.ball.x, a.y - state.ball.y) - Math.hypot(b.x - state.ball.x, b.y - state.ball.y));
  const idx = outfield.indexOf(state.controlled);
  return outfield[(idx + 1) % outfield.length] || state.controlled;
}

function updateControlSwitch(state, dt) {
  state.switchTimer -= dt;
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 0) {
    state.controlled = ball.owner;
    return;
  }
  if (state.switchTimer > 0) return;
  const nearest = nearestLantern(state, ball);
  if (nearest && nearest !== state.controlled) {
    const currentDist = Math.hypot(state.controlled.x - ball.x, state.controlled.y - ball.y);
    const nearestDist = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
    if (nearestDist < currentDist - 1.2) state.controlled = nearest;
  }
}

function separatePlayers(state) {
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < 0.55) {
        // The ball carrier plants his feet: the presser gives most of the
        // ground, so pressure cannot shove a dribbler across the pitch.
        const push = ((0.55 - d) / d) * 0.5;
        const aShare = state.ball.owner === a ? 0.25 : state.ball.owner === b ? 0.75 : 0.5;
        a.x -= dx * push * aShare * 2 * 0.5;
        a.y -= dy * push * aShare * 2 * 0.5;
        b.x += dx * push * (1 - aShare) * 2 * 0.5;
        b.y += dy * push * (1 - aShare) * 2 * 0.5;
      }
    }
  }
  for (const p of ps) {
    p.x = clamp(p.x, -PITCH.halfLength - 0.8, PITCH.halfLength + 0.8);
    p.y = clamp(p.y, -PITCH.halfWidth - 0.8, PITCH.halfWidth + 0.8);
  }
}

function handlePickups(state) {
  const ball = state.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  let nearest = null;
  let nearestDist = Infinity;
  for (const p of state.players) {
    if (p.stumble > 0.25) continue;
    if (p === ball.kicker && ball.kickerGrace > 0) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    // A keeper's gloves reach further than an outfielder's boots.
    const effective = p.role === 'GK' ? d - 0.45 : d;
    if (effective < nearestDist) { nearestDist = effective; nearest = p; }
  }
  if (!nearest || nearestDist > PLAYER_TUNING.pickupRadius) return;
  if (ball.z > 1.9) return; // sailing over everyone's head

  const isKeeperSave = nearest.role === 'GK' && ball.shotBy && ball.shotBy.team !== nearest.team;
  if (isKeeperSave) {
    state.stats.onTarget[ball.shotBy.team] += 1;
    state.excitement = Math.max(state.excitement, 0.65);
    if (speed < 13.5) {
      ball.owner = nearest; // caught cleanly
      ball.shotBy = null;
      ball.vx = 0; ball.vy = 0; ball.vz = 0;
      state.lastToucher = nearest;
    } else {
      // Parried away from goal, still live.
      const dir = TEAMS[nearest.team].attackDir;
      ball.vx = dir * (4 + Math.random() * 3);
      ball.vy = (ball.y >= nearest.y ? 1 : -1) * (3 + Math.random() * 3);
      ball.vz = 2.2;
      ball.shotBy = null;
      ball.lastTouch = nearest.team;
      state.lastToucher = nearest;
    }
    state.passTarget = null;
    return;
  }

  if (speed > PLAYER_TUNING.trapSpeed && nearest.role !== 'GK') {
    // Too hot to trap: it ricochets off the nearest body.
    ball.vx = -ball.vx * 0.32 + (Math.random() - 0.5) * 2;
    ball.vy = -ball.vy * 0.32 + (Math.random() - 0.5) * 2;
    ball.lastTouch = nearest.team;
    state.lastToucher = nearest;
    if (ball.shotBy && ball.shotBy.team !== nearest.team) ball.shotBy = null;
    return;
  }

  ball.owner = nearest;
  ball.vx = nearest.vx;
  ball.vy = nearest.vy;
  ball.vz = 0;
  ball.z = 0;
  ball.shotBy = null;
  ball.lastTouch = nearest.team;
  state.lastToucher = nearest;
  state.passTarget = null;
  if (nearest.team === 0 && nearest.role !== 'GK') state.controlled = nearest;
}

function handleBallEvent(state, event) {
  const ball = state.ball;
  if (event.type === 'post') {
    state.excitement = Math.max(state.excitement, 0.6);
    state.fx?.onPost();
    return;
  }
  if (event.type === 'goal') {
    const scoringTeam = event.side > 0 ? 0 : 1;
    state.score[scoringTeam] += 1;
    if (ball.shotBy && ball.shotBy.team === scoringTeam) {
      state.stats.onTarget[scoringTeam] += 1;
    }
    const scorer = ball.shotBy && ball.shotBy.team === scoringTeam ? ball.shotBy : state.lastToucher;
    state.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : '—', minute: displayMinute(state) });
    state.phase = 'goal';
    state.phaseTimer = MATCH_TUNING.goalCelebration;
    state.concededTeam = 1 - scoringTeam;
    state.banner = {
      title: 'GOAL!',
      sub: scorer ? `${scorer.name} scores for ${TEAMS[scoringTeam].name} · ${scoreLine(state)}` : scoreLine(state),
    };
    for (const p of state.players) {
      if (p.team === scoringTeam) p.celebrate = MATCH_TUNING.goalCelebration;
    }
    state.excitement = 1;
    state.charge = null;
    state.fx?.onGoal();
    state.fx?.onWhistle(1);
    return;
  }
  if (event.type === 'out') {
    beginRestart(state, event);
  }
}

function beginRestart(state, event) {
  const ball = state.ball;
  ball.shotBy = null;
  state.passTarget = null;
  state.charge = null;
  let team;
  let x = event.x;
  let y = event.y;
  let label;
  if (event.kind === 'throw') {
    team = 1 - ball.lastTouch;
    label = `Throw-in · ${TEAMS[team].short}`;
    y = Math.sign(y || 1) * (PITCH.halfWidth - 0.4);
  } else if (event.kind === 'corner') {
    team = event.side > 0 ? 0 : 1;
    x = event.side * (PITCH.halfLength - 0.7);
    y = Math.sign(y || 1) * (PITCH.halfWidth - 0.7);
    label = `Corner · ${TEAMS[team].short}`;
  } else {
    team = event.side > 0 ? 1 : 0;
    x = event.side * (PITCH.halfLength - 3.4);
    y = 0;
    label = `Goal kick · ${TEAMS[team].short}`;
  }
  const taker = event.kind === 'goalkick'
    ? state.players.find((p) => p.team === team && p.role === 'GK')
    : state.players
      .filter((p) => p.team === team && p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  state.restart = { kind: event.kind, team, x, y, taker };
  state.phase = 'restart';
  state.phaseTimer = MATCH_TUNING.restartPause;
  state.banner = { title: label, sub: scoreLine(state) };
  placeBall(ball, x, y, null);
}

function restartStep(state, dt) {
  const { taker, x, y } = state.restart;
  for (const p of state.players) {
    if (p === taker) steerPlayer(p, x, y, 0.9, dt, true);
    else steerPlayer(p, p.home.x + state.ball.x * 0.2, p.home.y, 0.55, dt);
    integratePlayer(p, dt);
  }
  state.phaseTimer -= dt;
  if (state.phaseTimer <= 0) {
    const ball = state.ball;
    ball.owner = taker;
    ball.lastTouch = taker.team;
    state.lastToucher = taker;
    taker.x = x;
    taker.y = y;
    if (taker.team === 0 && taker.role !== 'GK') state.controlled = taker;
    state.phase = 'play';
    state.banner = null;
    state.fx?.onWhistle(1);
    if (state.restart.kind === 'corner' && taker.team === 1) {
      // The Comets swing their corner straight into the box.
      const dir = TEAMS[1].attackDir;
      passBallTo(ball, taker, dir * (PITCH.halfLength - 5.5), (Math.random() - 0.5) * 3);
    }
    state.restart = null;
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
