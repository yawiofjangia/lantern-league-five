// players.js — the ten footballers. This module creates them from the club
// tables in config.js, moves them (acceleration, sprint stamina, tackle
// lunges, stumbles), and draws each one as an upright broadcast figure in a
// numbered kit with a run cycle, a celebration pose and a keeper's dive.

import { TEAMS, PLAYER_TUNING } from './config.js';
import { project, scaleAt } from './projection.js';

export function createPlayers() {
  const players = [];
  TEAMS.forEach((team, teamIndex) => {
    team.players.forEach((spec, i) => {
      players.push({
        team: teamIndex,
        role: spec.role,
        num: spec.num,
        name: spec.name,
        home: { x: spec.home[0], y: spec.home[1] },
        x: spec.home[0],
        y: spec.home[1],
        vx: 0,
        vy: 0,
        facing: team.attackDir,
        stamina: 1,
        sprinting: false,
        tackleCd: 0,
        stumble: 0,
        dive: 0, // keeper dive timer; >0 while airborne sideways
        diveDir: 1,
        celebrate: 0,
        runPhase: i * 1.7,
        skin: team.skinTones[i % team.skinTones.length],
        target: null, // where the brain wants this player to go
        targetSpeed: 1,
        wantsSprint: false,
      });
    });
  });
  return players;
}

export function resetToFormation(players, kickoffTeam) {
  for (const p of players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.stumble = 0;
    p.dive = 0;
    p.celebrate = 0;
    p.facing = TEAMS[p.team].attackDir;
  }
  // The kickoff side's forward steps to the centre spot with the ball.
  const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (taker) {
    taker.x = -TEAMS[kickoffTeam].attackDir * 0.4;
    taker.y = 0;
  }
}

// Steer a player toward a field point. speedFactor 1 is a jog; sprinting
// burns stamina and only pays out while the tank is above its floor.
export function steerPlayer(p, tx, ty, speedFactor, dt, sprint = false) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  let speed = PLAYER_TUNING.walkSpeed * speedFactor;
  p.sprinting = false;
  if (sprint && dist > 0.4 && p.stamina > PLAYER_TUNING.staminaFloor) {
    speed = PLAYER_TUNING.sprintSpeed * speedFactor;
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - PLAYER_TUNING.staminaDrain * dt);
  }
  if (dist < 0.12) {
    p.vx *= 0.6;
    p.vy *= 0.6;
    return dist;
  }
  const wantVx = (dx / dist) * Math.min(speed, dist * 3.2);
  const wantVy = (dy / dist) * Math.min(speed, dist * 3.2);
  const blend = Math.min(1, PLAYER_TUNING.accel * dt / Math.max(speed, 1));
  p.vx += (wantVx - p.vx) * blend;
  p.vy += (wantVy - p.vy) * blend;
  if (Math.abs(p.vx) > 0.4) p.facing = p.vx > 0 ? 1 : -1;
  return dist;
}

export function integratePlayer(p, dt) {
  if (p.stumble > 0) {
    p.stumble -= dt;
    p.vx *= 0.82;
    p.vy *= 0.82;
  }
  if (p.dive > 0) {
    p.dive -= dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
  }
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.celebrate = Math.max(0, p.celebrate - dt);
  if (!p.sprinting) {
    p.stamina = Math.min(1, p.stamina + PLAYER_TUNING.staminaRegen * dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const speed = Math.hypot(p.vx, p.vy);
  p.runPhase += speed * dt * 2.6;
}

// A standing tackle: a short lunge toward the ball. Returns true when the
// tackler is close enough and fresh enough to attempt it; the match decides
// whether the ball is won.
export function attemptTackle(p, ball) {
  if (p.tackleCd > 0 || p.stumble > 0 || p.role === 'GK') return false;
  const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (dist > PLAYER_TUNING.tackleReach) return false;
  p.tackleCd = PLAYER_TUNING.tackleCooldown;
  p.vx += ((ball.x - p.x) / Math.max(dist, 0.01)) * 2.4;
  p.vy += ((ball.y - p.y) / Math.max(dist, 0.01)) * 2.4;
  return true;
}

// --- Drawing ---------------------------------------------------------------

export function drawPlayer(ctx, p, isControlled, isPassTarget) {
  const s = scaleAt(p.y);
  const base = project(p.x, p.y);
  const team = TEAMS[p.team];
  const shirt = p.role === 'GK' ? team.keeperShirt : team.shirt;
  const height = 58 * s;
  const speed = Math.hypot(p.vx, p.vy);
  const running = speed > 0.7 && p.stumble <= 0;

  // Ground shadow first: it anchors the figure to the turf.
  ctx.fillStyle = 'rgba(6, 30, 14, 0.35)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 2, 13 * s, 4.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isControlled) drawControlRing(ctx, base, s);
  if (isPassTarget) drawPassChevron(ctx, base, height, s);

  ctx.save();
  ctx.translate(base.x, base.y);
  if (p.dive > 0) {
    // Keeper airborne: body tipped toward the dive, arms stretched out.
    ctx.rotate(p.diveDir * 1.15);
    ctx.translate(0, -height * 0.32);
  } else if (p.stumble > 0) {
    ctx.rotate(p.facing * 0.28);
  } else {
    ctx.rotate(Math.max(-0.1, Math.min(0.1, p.vx * 0.012)));
  }
  ctx.scale(p.facing, 1);

  const legSwing = running ? Math.sin(p.runPhase) * 7 * s : 0;
  const hipY = -height * 0.46;
  const shoulderY = -height * 0.8;

  // Legs in socks, boots at the ends.
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 4.6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.4 * s, hipY);
  ctx.lineTo(-2.4 * s + legSwing, -1.5 * s);
  ctx.moveTo(2.4 * s, hipY);
  ctx.lineTo(2.4 * s - legSwing, -1.5 * s);
  ctx.stroke();
  ctx.fillStyle = '#14181f';
  ctx.fillRect(-2.4 * s + legSwing - 2.6 * s, -3.4 * s, 6.4 * s, 3 * s);
  ctx.fillRect(2.4 * s - legSwing - 2.6 * s, -3.4 * s, 6.4 * s, 3 * s);

  // Shorts.
  ctx.fillStyle = team.shorts;
  ctx.fillRect(-6.4 * s, hipY - 4.6 * s, 12.8 * s, 6.4 * s);

  // Torso: shirt with a darker side panel and the squad number.
  ctx.fillStyle = shirt;
  roundRect(ctx, -7.4 * s, shoulderY, 14.8 * s, height * 0.36, 3.4 * s);
  ctx.fill();
  ctx.fillStyle = p.role === 'GK' ? 'rgba(0,0,0,0.22)' : team.shirtDark;
  ctx.fillRect(3.4 * s, shoulderY + 1.6 * s, 3.2 * s, height * 0.36 - 3.2 * s);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(10.5 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), -0.8 * s, shoulderY + height * 0.19);

  // Arms: swinging on the run, raised in celebration, stretched on a dive.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 3.8 * s;
  ctx.beginPath();
  if (p.celebrate > 0) {
    ctx.moveTo(-6 * s, shoulderY + 3 * s);
    ctx.lineTo(-11 * s, shoulderY - 8 * s);
    ctx.moveTo(6 * s, shoulderY + 3 * s);
    ctx.lineTo(11 * s, shoulderY - 8 * s);
  } else if (p.dive > 0) {
    ctx.moveTo(6 * s, shoulderY + 3 * s);
    ctx.lineTo(16 * s, shoulderY - 2 * s);
    ctx.moveTo(-6 * s, shoulderY + 3 * s);
    ctx.lineTo(-12 * s, shoulderY + 6 * s);
  } else {
    const armSwing = running ? Math.sin(p.runPhase) * 4.4 * s : 0;
    ctx.moveTo(-6.4 * s, shoulderY + 3 * s);
    ctx.lineTo(-8.6 * s - armSwing, hipY + 1 * s);
    ctx.moveTo(6.4 * s, shoulderY + 3 * s);
    ctx.lineTo(8.6 * s + armSwing, hipY + 1 * s);
  }
  ctx.stroke();
  // Hands.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(-8.6 * s, hipY + 1.4 * s, 2.1 * s, 0, Math.PI * 2);
  ctx.arc(8.6 * s, hipY + 1.4 * s, 2.1 * s, 0, Math.PI * 2);
  ctx.fill();

  // Head with a hair cap.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(0, -height + 5.6 * s, 5.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(0, -height + 4.2 * s, 5.4 * s, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();

  ctx.restore();
}

function drawControlRing(ctx, base, s) {
  ctx.strokeStyle = 'rgba(255, 235, 150, 0.95)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 2, 16 * s, 5.4 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPassChevron(ctx, base, height, s) {
  const y = base.y - height - 10 * s;
  ctx.fillStyle = 'rgba(255, 235, 150, 0.95)';
  ctx.beginPath();
  ctx.moveTo(base.x - 6 * s, y);
  ctx.lineTo(base.x + 6 * s, y);
  ctx.lineTo(base.x, y + 7 * s);
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
