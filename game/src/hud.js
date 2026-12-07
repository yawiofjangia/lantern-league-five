// hud.js — everything the broadcast graphic layer paints over the match:
// the score bug with its clock, the controlled player's stamina bar, the
// shot-power meter, centre banners for goals and restarts, the title
// screen with its difficulty buttons, and the full-time result card.

import { TEAMS, VIEW_W, VIEW_H, DIFFICULTIES } from './config.js';
import { displayClock, scoreLine } from './match.js';
import { project } from './projection.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';

export const TITLE_LAYOUT = {
  difficulties: [
    { key: 'amateur', x: 440, y: 512, w: 120, h: 38 },
    { key: 'pro', x: 580, y: 512, w: 120, h: 38 },
    { key: 'star', x: 720, y: 512, w: 120, h: 38 },
  ],
  kickoff: { x: 490, y: 570, w: 300, h: 54 },
};

export const FULLTIME_LAYOUT = {
  again: { x: 490, y: 566, w: 300, h: 50 },
};

export function drawScoreBug(ctx, state) {
  const x = 18;
  const y = 16;
  ctx.save();
  // Broadcast pill: dark glass, team colour chips, score, clock.
  ctx.fillStyle = 'rgba(8, 12, 32, 0.88)';
  roundRect(ctx, x, y, 292, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = TEAMS[0].shirt;
  roundRect(ctx, x + 10, y + 11, 24, 24, 5);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt;
  roundRect(ctx, x + 168, y + 11, 24, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 21px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(TEAMS[0].short, x + 42, y + 24);
  ctx.fillText(TEAMS[1].short, x + 200, y + 24);
  ctx.textAlign = 'center';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`${state.score[0]}–${state.score[1]}`, x + 140, y + 24);
  // Clock plate under the score, half indicator inside the same plate.
  ctx.fillStyle = 'rgba(8, 12, 32, 0.88)';
  roundRect(ctx, x + 82, y + 52, 128, 28, 7);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`${displayClock(state)}`, x + 132, y + 67);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(state.half === 1 ? '1ST' : '2ND', x + 176, y + 67);
  ctx.restore();
}

export function drawLeagueTag(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 32, 0.85)';
  roundRect(ctx, VIEW_W - 258, 14, 240, 50, 8);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN LEAGUE · MERIDIAN ROOF', VIEW_W - 138, 30);
  ctx.fillStyle = 'rgba(203, 213, 225, 0.92)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`Difficulty: ${DIFFICULTIES[state.difficulty].label} · M mute · P pause`, VIEW_W - 138, 50);
  ctx.restore();
}

export function drawStaminaBar(ctx, state) {
  const me = state.controlled;
  if (!me) return;
  const x = 18;
  const y = VIEW_H - 58;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 32, 0.85)';
  roundRect(ctx, x, y, 230, 42, 9);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${me.num} ${me.name} · ${me.role}`, x + 12, y + 13);
  // Stamina: green while fresh, amber as the legs go, red when spent.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 12, y + 24, 206, 9, 4);
  ctx.fill();
  const frac = Math.max(0, Math.min(1, me.stamina));
  ctx.fillStyle = frac > 0.45 ? '#34d399' : frac > 0.22 ? '#fbbf24' : '#f87171';
  if (frac > 0.02) {
    roundRect(ctx, x + 12, y + 24, 206 * frac, 9, 4);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPowerBar(ctx, state) {
  // While charging, the bar tracks the held power over the carrier; the
  // moment the shot leaves, it lingers over the shooter at the struck
  // power while the ball is in flight.
  let anchor = null;
  let power = null;
  if (state.charge !== null && state.ball.owner) {
    anchor = state.ball.owner;
    power = state.charge;
  } else if (state.ball.shotBy && state.ball.shotBy.team === 0 && state.lastShotPower) {
    anchor = state.ball.shotBy;
    power = state.lastShotPower;
  }
  if (!anchor || power === null) return;
  const carrier = anchor;
  const p = project(carrier.x, carrier.y);
  const w = 54;
  const x = p.x - w / 2;
  const y = p.y - 86;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 32, 0.85)';
  roundRect(ctx, x - 3, y - 3, w + 6, 14, 5);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#34d399');
  grad.addColorStop(0.6, '#fbbf24');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w * power, 8, 3);
  ctx.fill();
  ctx.restore();
}

export function drawControlsHint(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 32, 0.78)';
  roundRect(ctx, VIEW_W - 372, VIEW_H - 58, 354, 42, 9);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Move WASD · Aim mouse · Pass J / click · Shoot hold K', VIEW_W - 195, VIEW_H - 44);
  ctx.fillText('Sprint Shift · Tackle Space · Switch Q · Pause P', VIEW_W - 195, VIEW_H - 26);
  ctx.restore();
}

export function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { title, sub } = state.banner;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const isGoal = title === 'GOAL!';
  ctx.fillStyle = 'rgba(8, 12, 32, 0.72)';
  roundRect(ctx, VIEW_W / 2 - 330, 118, 660, isGoal ? 108 : 92, 14);
  ctx.fill();
  ctx.fillStyle = isGoal ? '#fde68a' : '#f8fafc';
  ctx.font = `900 ${isGoal ? 58 : 40}px ${FONT}`;
  ctx.shadowColor = isGoal ? 'rgba(251, 191, 36, 0.55)' : 'transparent';
  ctx.shadowBlur = isGoal ? 22 : 0;
  ctx.fillText(title, VIEW_W / 2, isGoal ? 160 : 152);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText(sub, VIEW_W / 2, isGoal ? 202 : 188);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 16);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Press P to resume · R restarts the match', VIEW_W / 2, VIEW_H / 2 + 24);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 20, 0.58)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `900 76px ${FONT}`;
  ctx.shadowColor = 'rgba(251, 191, 36, 0.45)';
  ctx.shadowBlur = 26;
  ctx.fillText('LANTERN LEAGUE', VIEW_W / 2, 128);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('F L O O D L I G H T   F I V E', VIEW_W / 2, 182);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Five-a-side under the string lights at Meridian Roof. Two halves, one winner.', VIEW_W / 2, 216);

  // Team cards.
  drawTeamCard(ctx, 250, 252, TEAMS[0], 'You · attack right');
  drawTeamCard(ctx, 720, 252, TEAMS[1], 'CPU · pressing side');
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText('VS', VIEW_W / 2, 312);

  // Controls.
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Move WASD / arrows · Aim with the mouse · Pass J or click · Hold K to charge a shot', VIEW_W / 2, 404);
  ctx.fillText('Sprint Shift (watch stamina) · Tackle Space · Switch player Q · Pause P', VIEW_W / 2, 428);
  ctx.fillText('Shape the move: pass into space, press their carrier, and shoot before the keeper sets.', VIEW_W / 2, 452);

  // Difficulty buttons.
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('DIFFICULTY  (keys 1 · 2 · 3)', VIEW_W / 2, 492);
  for (const btn of TITLE_LAYOUT.difficulties) {
    const active = state.difficulty === btn.key;
    ctx.fillStyle = active ? '#fbbf24' : 'rgba(15, 23, 42, 0.9)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9);
    ctx.fill();
    ctx.strokeStyle = active ? '#fde68a' : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    ctx.fillStyle = active ? '#1c1400' : '#e2e8f0';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(DIFFICULTIES[btn.key].label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  }

  // Kick-off button.
  const k = TITLE_LAYOUT.kickoff;
  ctx.fillStyle = '#22a04b';
  roundRect(ctx, k.x, k.y, k.w, k.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText('KICK OFF', k.x + k.w / 2, k.y + k.h / 2);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('or press Enter', VIEW_W / 2, k.y + k.h + 20);
  ctx.restore();
}

function drawTeamCard(ctx, x, y, team, note) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 32, 0.9)';
  roundRect(ctx, x, y, 310, 118, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.stroke();
  // Kit swatch: shirt over shorts.
  ctx.fillStyle = team.shirt;
  roundRect(ctx, x + 20, y + 22, 44, 40, 7);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(x + 24, y + 62, 36, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('9', x + 42, y + 43);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(team.name, x + 80, y + 36);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(note, x + 80, y + 60);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `13px ${FONT}`;
  const names = team.players.map((p) => `${p.num} ${p.name}`).join(' · ');
  ctx.fillText(names, x + 20, y + 100);
  ctx.restore();
}

export function drawFulltime(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 290;
  const y = 96;
  const w = 700;
  const h = 448;
  ctx.fillStyle = 'rgba(8, 12, 32, 0.94)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('FULL TIME · MERIDIAN ROOF', VIEW_W / 2, y + 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText(scoreLine(state), VIEW_W / 2, y + 92);
  const [a, b] = state.score;
  ctx.font = `800 21px ${FONT}`;
  ctx.fillStyle = a > b ? '#fbbf24' : b > a ? '#c4b5fd' : '#e2e8f0';
  ctx.fillText(
    a > b ? 'Harbor Lanterns win the night!' : b > a ? 'Violet Comets take the points' : 'Honours even under the lights',
    VIEW_W / 2, y + 140,
  );

  // Scorers.
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('SCORERS', VIEW_W / 2, y + 176);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#e2e8f0';
  if (state.scorers.length === 0) {
    ctx.fillText('No goals — the keepers ruled the roof.', VIEW_W / 2, y + 202);
  } else {
    const lines = state.scorers.map((s) => `${s.name} (${TEAMS[s.team].short}) ${s.minute}'`);
    ctx.fillText(lines.join('   ·   '), VIEW_W / 2, y + 202);
  }

  // Stat bars.
  drawStatRow(ctx, x + 90, y + 252, w - 180, 'Shots', state.stats.shots[0], state.stats.shots[1]);
  drawStatRow(ctx, x + 90, y + 296, w - 180, 'On target', state.stats.onTarget[0], state.stats.onTarget[1]);
  const totalPoss = state.stats.possession[0] + state.stats.possession[1] || 1;
  const possPct = Math.round((state.stats.possession[0] / totalPoss) * 100);
  drawStatRow(ctx, x + 90, y + 340, w - 180, 'Possession %', possPct, 100 - possPct);

  const btn = FULLTIME_LAYOUT.again;
  ctx.fillStyle = '#22a04b';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 22px ${FONT}`;
  ctx.fillText('PLAY AGAIN', btn.x + btn.w / 2, btn.y + btn.h / 2);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('or press R', VIEW_W / 2, btn.y + btn.h + 20);
  ctx.restore();
}

function drawStatRow(ctx, x, y, w, label, left, right) {
  const total = left + right || 1;
  const leftW = (left / total) * w;
  ctx.save();
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = '#fbbf24';
  ctx.textAlign = 'right';
  ctx.fillText(String(left), x - 12, y + 8);
  ctx.fillStyle = '#c4b5fd';
  ctx.textAlign = 'left';
  ctx.fillText(String(right), x + w + 12, y + 8);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#ffb52e';
  if (leftW > 4) { roundRect(ctx, x, y, leftW, 14, 6); ctx.fill(); }
  ctx.fillStyle = '#8b5cf6';
  if (w - leftW > 4) { roundRect(ctx, x + leftW, y, w - leftW, 14, 6); ctx.fill(); }
  ctx.fillStyle = '#94a3b8';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label.toUpperCase(), x + w / 2, y + 30);
  ctx.restore();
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
