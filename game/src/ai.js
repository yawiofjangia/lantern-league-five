// ai.js — the brains. Teammates hold a shifting formation and make runs
// into space; the Violet Comets press the ball carrier, contain with a
// second defender, dribble, pass and shoot; both keepers track the ball,
// rush loose balls in their box and dive at shots. Brains set movement
// targets every frame and make pass/shoot/tackle decisions on a tick.

import { TEAMS, PITCH, DIFFICULTIES } from './config.js';

const DECISION_INTERVAL = 0.12;

export function createBrains() {
  return { timer: 0, carrierPlan: null };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function teammatesOf(state, p) {
  return state.players.filter((q) => q.team === p.team && q !== p);
}

function opponentsOf(state, p) {
  return state.players.filter((q) => q.team !== p.team);
}

function nearestOpponent(state, p) {
  let best = null;
  let bestDist = Infinity;
  for (const q of opponentsOf(state, p)) {
    const d = dist(p, q);
    if (d < bestDist) { bestDist = d; best = q; }
  }
  return { player: best, distance: bestDist };
}

// How much room a point has: distance to the nearest opponent, capped.
export function opennessAt(state, x, y, team) {
  let nearest = Infinity;
  for (const q of state.players) {
    if (q.team === team) continue;
    nearest = Math.min(nearest, Math.hypot(q.x - x, q.y - y));
  }
  return Math.min(nearest, 9);
}

// Score a pass from the carrier to a teammate: forward progress and an open
// receiver count for it, a crowded lane counts against it.
export function passLaneScore(state, carrier, receiver) {
  const dir = TEAMS[carrier.team].attackDir;
  const progress = (receiver.x - carrier.x) * dir;
  const openness = opennessAt(state, receiver.x, receiver.y, carrier.team);
  const laneCrowd = opponentsOf(state, carrier).filter((q) => {
    const t = segmentT(carrier, receiver, q);
    if (t < 0.15 || t > 0.9) return false;
    const px = carrier.x + (receiver.x - carrier.x) * t;
    const py = carrier.y + (receiver.y - carrier.y) * t;
    return Math.hypot(q.x - px, q.y - py) < 1.3;
  }).length;
  return progress * 0.55 + openness * 0.8 - laneCrowd * 2.4 - dist(carrier, receiver) * 0.08;
}

function segmentT(a, b, p) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  return ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
}

// The pass the human's aim is asking for: the teammate best aligned with
// the aim direction, with lane quality breaking near-ties. Returns null
// when nobody is in front of the aim, so the pass goes to feet instead.
export function bestPassTarget(state, carrier, aimX, aimY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammatesOf(state, carrier)) {
    if (mate.role === 'GK' && dist(carrier, mate) > 7) continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const len = Math.hypot(dx, dy) || 1;
    const alignment = (dx / len) * aimX + (dy / len) * aimY;
    if (alignment < 0.25) continue;
    const score = alignment * 6 + passLaneScore(state, carrier, mate) * 0.35;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// Run every brain for one step. `actions` carries the match's verbs:
// pass(player, receiver), shoot(player, aimX, aimY, power), tackle(player).
export function runBrains(state, brains, dt, actions) {
  brains.timer -= dt;
  const decide = brains.timer <= 0;
  if (decide) brains.timer = DECISION_INTERVAL;
  const ball = state.ball;
  const difficulty = DIFFICULTIES[state.difficulty];

  for (const p of state.players) {
    if (p.role === 'GK') {
      keeperBrain(state, p, dt, difficulty, actions);
      continue;
    }
    if (ball.owner === p) {
      if (p.team === 1) cometCarrierBrain(state, brains, p, decide, difficulty, actions);
      else lanternCarrierBrain(state, p);
      continue;
    }
    if (state.controlled === p) continue; // the human drives this one
    offBallBrain(state, p, difficulty, actions);
  }
}

function lanternCarrierBrain(state, p) {
  // The human carries; the carrier simply follows the human's movement,
  // which match.js feeds in. Nothing to decide here.
  p.target = null;
}

function cometCarrierBrain(state, brains, p, decide, difficulty, actions) {
  const ball = state.ball;
  const goalX = -PITCH.halfLength; // Comets attack the left goal
  const toGoal = Math.hypot(goalX - p.x, 0 - p.y);
  const pressure = nearestOpponent(state, p);

  // Dribble: head for goal, veering away from the nearest defender.
  let tx = goalX + 3;
  let ty = p.y * 0.55;
  if (pressure.player && pressure.distance < 3.4) {
    ty += (p.y >= pressure.player.y ? 1 : -1) * 3.2;
    tx = p.x - 2.5;
  }
  ty = clamp(ty, -PITCH.halfWidth + 1.6, PITCH.halfWidth - 1.6);
  p.target = { x: tx, y: ty };
  p.targetSpeed = 0.94;
  p.wantsSprint = pressure.distance > 2.6 && toGoal > 9;

  if (!decide) return;

  // Shoot when the goal is in range and the angle is honest.
  const angle = Math.abs(Math.atan2(0 - p.y, goalX - p.x));
  const inRange = toGoal < 12.5 && Math.abs(p.y) < 8.5;
  if (inRange && Math.random() < difficulty.decisionQuality + 0.25) {
    const aimY = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.1);
    const power = clamp(0.45 + toGoal / 22 + Math.random() * 0.2, 0.4, 1);
    actions.shoot(p, goalX, aimY, power);
    return;
  }
  // Pass when pressed, or when a teammate stands in clearly better grass.
  const mates = teammatesOf(state, p).filter((m) => m.role !== 'GK');
  let bestMate = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const score = passLaneScore(state, p, mate);
    if (score > bestScore) { bestScore = score; bestMate = mate; }
  }
  const pressed = pressure.distance < 2.3;
  const betterGrass = bestMate && (bestMate.x - p.x) * -1 > 3 && bestScore > 2.2;
  if (bestMate && (pressed || betterGrass) && Math.random() < difficulty.decisionQuality + 0.3) {
    actions.pass(p, bestMate);
    return;
  }
  void ball;
  void brains;
}

function offBallBrain(state, p, difficulty, actions) {
  const ball = state.ball;
  const teamHasBall = ball.owner && ball.owner.team === p.team;
  const dir = TEAMS[p.team].attackDir;
  const ownGoalX = -dir * PITCH.halfLength;

  // Loose ball: the closest outfield player of each side chases it.
  if (!ball.owner) {
    const chaser = closestOutfielder(state, p.team, ball);
    if (chaser === p) {
      p.target = { x: ball.x, y: ball.y };
      p.targetSpeed = 1;
      p.wantsSprint = dist(p, ball) > 4;
      return;
    }
  }

  if (teamHasBall) {
    // Attacking shape: the block shifts with the ball and the forwards
    // run beyond it into the lane the defence has left open.
    const shift = clamp(ball.x * 0.34, -6, 6);
    let tx = p.home.x + shift;
    let ty = p.home.y + (ball.y - p.home.y) * 0.22;
    if (p.role === 'FW' || p.role === 'MF') {
      const runY = p.home.y >= 0 ? 5.4 : -5.4;
      tx = clamp(ball.x + dir * (4.5 + (p.role === 'FW' ? 2.5 : 0)), -PITCH.halfLength + 2, PITCH.halfLength - 2);
      ty = opennessAt(state, tx, runY, p.team) > opennessAt(state, tx, -runY, p.team) ? runY : -runY;
      if (p.role === 'MF') ty *= 0.55;
    }
    p.target = { x: tx, y: clamp(ty, -PITCH.halfWidth + 1.2, PITCH.halfWidth - 1.2) };
    p.targetSpeed = 0.92;
    p.wantsSprint = Math.hypot(tx - p.x, ty - p.y) > 6;
    return;
  }

  // Defending shape: nearest presses the carrier, the next contains
  // goal-side, the rest hold a compact block in front of their goal.
  const carrier = ball.owner;
  if (carrier) {
    const pressers = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a, carrier) - dist(b, carrier));
    const pressRange = p.team === 1 ? difficulty.pressRange : 9;
    if (pressers[0] === p && dist(p, carrier) < pressRange) {
      // Press: close the carrier down, tackle when in reach.
      p.target = { x: carrier.x, y: carrier.y };
      p.targetSpeed = 1.02;
      p.wantsSprint = dist(p, carrier) > 2.2;
      if (dist(p, carrier) < 1.15) actions.tackle(p);
      return;
    }
    if (pressers[1] === p) {
      // Contain: stand goal-side of the carrier, close enough to pounce.
      const gx = ownGoalX - carrier.x;
      const gy = 0 - carrier.y;
      const len = Math.hypot(gx, gy) || 1;
      p.target = { x: carrier.x + (gx / len) * 2.6, y: carrier.y + (gy / len) * 2.6 };
      p.targetSpeed = 0.95;
      p.wantsSprint = dist(p, p.target) > 5;
      return;
    }
  }
  const shift = clamp(ball.x * 0.3, -5, 5);
  p.target = {
    x: p.home.x + shift - dir * 1.5,
    y: p.home.y + (ball.y - p.home.y) * 0.3,
  };
  p.targetSpeed = 0.9;
  p.wantsSprint = false;
}

function closestOutfielder(state, team, point) {
  let best = null;
  let bestDist = Infinity;
  for (const q of state.players) {
    if (q.team !== team || q.role === 'GK') continue;
    const d = dist(q, point);
    if (d < bestDist) { bestDist = d; best = q; }
  }
  return best;
}

// The keeper's brain: guard the arc in front of goal, step out for loose
// balls in the box, and dive at shots once the reaction time has passed.
export function keeperBrain(state, keeper, dt, difficulty, actions) {
  const ball = state.ball;
  const dir = TEAMS[keeper.team].attackDir;
  const goalX = -dir * PITCH.halfLength;
  const lineX = goalX + dir * 1.1;

  if (ball.owner === keeper) {
    // Hold briefly, then distribute to the most open teammate.
    keeper.holdTimer = (keeper.holdTimer || 0) + dt;
    keeper.target = { x: lineX + dir * 1.4, y: keeper.y };
    keeper.targetSpeed = 0.5;
    if (keeper.holdTimer > 0.75) {
      keeper.holdTimer = 0;
      const mates = teammatesOf(state, keeper);
      let best = mates[0];
      let bestScore = -Infinity;
      for (const mate of mates) {
        const score = passLaneScore(state, keeper, mate) + opennessAt(state, mate.x, mate.y, keeper.team);
        if (score > bestScore) { bestScore = score; best = mate; }
      }
      actions.pass(keeper, best);
    }
    return;
  }
  keeper.holdTimer = 0;

  // A shot in flight toward this goal: predict where it crosses the line.
  const shotComing = ball.shotBy && ball.shotBy.team !== keeper.team
    && Math.sign(ball.vx) === Math.sign(goalX - ball.x)
    && Math.abs(ball.vx) > 4;
  if (shotComing) {
    keeper.reactTimer = (keeper.reactTimer || 0) + dt;
    const timeToLine = Math.abs((lineX - ball.x) / ball.vx);
    const crossY = ball.y + ball.vy * timeToLine;
    if (keeper.reactTimer >= difficulty.keeperReaction && keeper.dive <= 0) {
      keeper.dive = 0.55;
      keeper.diveDir = crossY >= keeper.y ? 1 : -1;
      keeper.vy = clamp((crossY - keeper.y) * 4.4, -7.5, 7.5);
      keeper.vx = dir * 0.6;
    }
    keeper.target = { x: lineX, y: clamp(crossY, -PITCH.goalHalfWidth - 0.6, PITCH.goalHalfWidth + 0.6) };
    keeper.targetSpeed = 1.15;
    return;
  }
  keeper.reactTimer = 0;

  // Loose ball inside the box: come and claim it.
  const inBox = Math.abs(ball.x - goalX) < PITCH.boxDepth && Math.abs(ball.y) < PITCH.boxHalfWidth;
  if (!ball.owner && inBox && dist(keeper, ball) < 5.5) {
    keeper.target = { x: ball.x, y: ball.y };
    keeper.targetSpeed = 1.05;
    keeper.wantsSprint = true;
    return;
  }

  // Ordinary guard duty: shuffle along the arc, shadowing the ball's line.
  const guardY = clamp(ball.y * 0.62, -PITCH.goalHalfWidth - 0.4, PITCH.goalHalfWidth + 0.4);
  const stepOut = clamp(3.4 - Math.abs(ball.x - goalX) * 0.12, 0.7, 2.2);
  keeper.target = { x: goalX + dir * stepOut, y: guardY };
  keeper.targetSpeed = 0.85;
  keeper.wantsSprint = false;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
