// ball.js — the ball and its physics. A loose ball rolls with turf
// friction, rises and falls under gravity when struck with lift, bounces
// off the posts and crossbar, and reports goals and out-of-bounds events
// to the match. A carried ball rides just ahead of its owner's boots.

import { PITCH, BALL_TUNING } from './config.js';
import { project, scaleAt } from './projection.js';

export function createBall() {
  return {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null, // player object while carried
    lastTouch: 0, // team index that touched it last
    shotBy: null, // player whose shot is in flight, for stats
    kicker: null, // who struck it last; briefly barred from re-trapping it
    kickerGrace: 0,
    spin: 0,
    trail: [],
  };
}

export function placeBall(ball, x, y, owner = null) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = owner;
  ball.shotBy = null;
  ball.kicker = null;
  ball.kickerGrace = 0;
  ball.trail.length = 0;
  if (owner) ball.lastTouch = owner.team;
}

// Strike the ball toward a direction. `lift` is the upward speed that makes
// a shot rise; passes stay on the turf with lift 0.
export function kickBall(ball, from, dirX, dirY, speed, lift = 0, isShot = false) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.owner = null;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.vz = lift;
  ball.lastTouch = from.team;
  ball.shotBy = isShot ? from : null;
  // The striker cannot re-trap his own strike while the ball is still at
  // his boots; without this grace every pass would bounce straight back.
  ball.kicker = from;
  ball.kickerGrace = 0.28;
  ball.trail.length = 0;
}

// Pass to a point on the turf, weighted so the ball arrives playable.
export function passBallTo(ball, from, tx, ty) {
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = Math.max(
    BALL_TUNING.passSpeedMin,
    dist * BALL_TUNING.passSpeedPerMetre + 4,
  );
  kickBall(ball, from, tx - ball.x, ty - ball.y, speed, 0, false);
}

// Advance the ball one step. Returns an event object when something the
// match must answer happens: a goal, a post strike, or the ball leaving
// the pitch. Returns null during ordinary play.
export function stepBall(ball, dt) {
  if (ball.owner) {
    carryBall(ball, dt);
    return null;
  }
  ball.kickerGrace = Math.max(0, ball.kickerGrace - dt);
  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 2.2;

  // Height: gravity, then a soft bounce that keeps some pace.
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL_TUNING.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 2.2 ? -ball.vz * BALL_TUNING.bounceKeep : 0;
      const keep = 0.86;
      ball.vx *= keep;
      ball.vy *= keep;
    }
  }

  // Turf friction while rolling.
  if (ball.z === 0) {
    const damp = Math.exp(-BALL_TUNING.groundFriction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < BALL_TUNING.stopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  // Trail for fast balls: the eye follows a streak, not a teleport.
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 7) ball.trail.shift();

  const postEvent = collidePosts(ball);
  if (postEvent) return postEvent;

  // Goal-line crossings.
  for (const side of [-1, 1]) {
    const lineX = side * PITCH.halfLength;
    const crossed = side > 0
      ? prevX < lineX && ball.x >= lineX
      : prevX > lineX && ball.x <= lineX;
    if (!crossed) continue;
    const inMouth = Math.abs(ball.y) < PITCH.goalHalfWidth;
    if (inMouth && ball.z < PITCH.crossbarHeight - 0.22) {
      return { type: 'goal', side };
    }
    if (inMouth && ball.z < PITCH.crossbarHeight + 0.3) {
      // Off the bar and back into play.
      ball.x = lineX - side * 0.05;
      ball.vx = -ball.vx * 0.42;
      ball.vz = -Math.abs(ball.vz) * 0.4;
      return { type: 'post' };
    }
    if (inMouth) return { type: 'out', kind: 'goalkick', side, x: lineX, y: ball.y };
    const defenderTouched = (side > 0 && ball.lastTouch === 1) || (side < 0 && ball.lastTouch === 0);
    return {
      type: 'out',
      kind: defenderTouched ? 'corner' : 'goalkick',
      side, x: lineX, y: ball.y,
    };
  }

  // Touchline crossings: a throw-in where the ball left.
  if (Math.abs(ball.y) > PITCH.halfWidth + BALL_TUNING.radius) {
    return {
      type: 'out', kind: 'throw',
      side: ball.y > 0 ? 1 : -1,
      x: clamp(ball.x, -PITCH.halfLength + 1, PITCH.halfLength - 1),
      y: Math.sign(ball.y) * PITCH.halfWidth,
    };
  }

  // Inside the net after a goal the mesh kills the ball's pace.
  if (Math.abs(ball.x) > PITCH.halfLength && Math.abs(ball.y) < PITCH.goalHalfWidth) {
    ball.vx *= 0.8;
    ball.vy *= 0.8;
    ball.x = clamp(ball.x, -PITCH.halfLength - PITCH.goalDepth, PITCH.halfLength + PITCH.goalDepth);
  }
  return null;
}

function carryBall(ball, dt) {
  const owner = ball.owner;
  const speed = Math.hypot(owner.vx, owner.vy);
  let dirX = owner.facing;
  let dirY = 0;
  if (speed > 0.6) {
    dirX = owner.vx / speed;
    dirY = owner.vy / speed;
  }
  const tx = owner.x + dirX * 0.58;
  const ty = owner.y + dirY * 0.58;
  const blend = Math.min(1, dt * 18);
  ball.x += (tx - ball.x) * blend;
  ball.y += (ty - ball.y) * blend;
  ball.z = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.spin += speed * dt * 2.4;
  ball.trail.length = 0;
}

function collidePosts(ball) {
  const posts = [
    [-PITCH.halfLength, -PITCH.goalHalfWidth], [-PITCH.halfLength, PITCH.goalHalfWidth],
    [PITCH.halfLength, -PITCH.goalHalfWidth], [PITCH.halfLength, PITCH.goalHalfWidth],
  ];
  for (const [px, py] of posts) {
    const dx = ball.x - px;
    const dy = ball.y - py;
    const dist = Math.hypot(dx, dy);
    const minDist = BALL_TUNING.postRadius + BALL_TUNING.radius;
    if (dist >= minDist || dist === 0) continue;
    const nx = dx / dist;
    const ny = dy / dist;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 1.72 * dot * nx;
      ball.vy -= 1.72 * dot * ny;
      ball.x = px + nx * minDist;
      ball.y = py + ny * minDist;
      if (Math.hypot(ball.vx, ball.vy) > 5) return { type: 'post' };
    }
  }
  return null;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// --- Drawing ---------------------------------------------------------------

export function drawBall(ctx, ball) {
  const s = scaleAt(ball.y);
  const ground = project(ball.x, ball.y, 0);
  const air = project(ball.x, ball.y, ball.z);
  const radius = 7.4 * s;

  // Ghost trail behind a fast ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (!ball.owner && speed > 9) {
    ball.trail.forEach((ghost, i) => {
      const g = project(ghost.x, ghost.y, ghost.z);
      ctx.fillStyle = `rgba(255,255,255,${0.1 + i * 0.05})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y - radius, radius * (0.55 + i * 0.06), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Shadow: stays on the turf, shrinking and fading as the ball rises —
  // this separation is what makes a shot visibly climb.
  const shadowScale = Math.max(0.35, 1 - ball.z * 0.16);
  ctx.fillStyle = `rgba(6, 30, 14, ${0.38 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 2, radius * 1.15 * shadowScale, radius * 0.42 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const cy = air.y - radius;
  const body = ctx.createRadialGradient(air.x - radius * 0.35, cy - radius * 0.4, radius * 0.2, air.x, cy, radius);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.75, '#eef2f7');
  body.addColorStop(1, '#c3ccd8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(air.x, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon patches, turning with the ball's spin.
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    const px = air.x + Math.cos(a) * radius * 0.52;
    const py = cy + Math.sin(a) * radius * 0.52;
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(air.x, cy, radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
}
