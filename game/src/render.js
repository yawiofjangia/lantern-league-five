// render.js — composes one frame of the broadcast picture: the cached
// arena, the crowd, the aim arrow, every player sorted by depth so nearer
// figures overlap farther ones, the ball with its shadow, the goal posts
// repainted over the action, confetti, and finally the HUD layer.

import { getStaticLayer, drawGoalPosts } from './pitch.js';
import { drawCrowd, drawConfetti } from './crowd.js';
import { drawPlayer } from './players.js';
import { drawBall } from './ball.js';
import { project } from './projection.js';
import { aimPoint } from './input.js';
import { bestPassTarget } from './ai.js';
import {
  drawScoreBug, drawLeagueTag, drawStaminaBar, drawPowerBar,
  drawControlsHint, drawBanner, drawPaused, drawTitle, drawFulltime,
} from './hud.js';

export function renderFrame(ctx, state) {
  ctx.drawImage(getStaticLayer(), 0, 0);
  drawCrowd(ctx, state.time, state.excitement);

  const passTarget = currentPassTarget(state);
  if (state.phase === 'play') drawAimArrow(ctx, state, passTarget);

  // Depth order: far touchline first, near touchline last.
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  const ballY = state.ball.y;
  let ballDrawn = false;
  for (const p of ordered) {
    if (!ballDrawn && p.y > ballY) {
      drawBall(ctx, state.ball);
      ballDrawn = true;
    }
    drawPlayer(ctx, p, p === state.controlled && state.phase === 'play', p === passTarget);
  }
  if (!ballDrawn) drawBall(ctx, state.ball);

  drawGoalPosts(ctx);
  drawConfetti(ctx);

  if (state.phase === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawScoreBug(ctx, state);
  drawLeagueTag(ctx, state);
  if (state.phase === 'fulltime') {
    drawFulltime(ctx, state);
    return;
  }
  drawStaminaBar(ctx, state);
  drawControlsHint(ctx);
  drawPowerBar(ctx, state);
  drawBanner(ctx, state);
  if (state.paused) drawPaused(ctx);
}

function currentPassTarget(state) {
  const ball = state.ball;
  if (state.phase !== 'play' || !ball.owner || ball.owner.team !== 0) return null;
  if (ball.owner !== state.controlled) return null;
  const aim = aimPoint();
  const dx = aim.x - ball.owner.x;
  const dy = aim.y - ball.owner.y;
  const len = Math.hypot(dx, dy) || 1;
  return bestPassTarget(state, ball.owner, dx / len, dy / len);
}

// The aim arrow: a dashed guide from the ball toward the mouse, ending in
// a ring on the turf, so passes and shots read before they are struck.
function drawAimArrow(ctx, state, passTarget) {
  const ball = state.ball;
  if (!ball.owner || ball.owner !== state.controlled) return;
  const aim = aimPoint();
  const from = project(ball.x, ball.y);
  const to = project(
    Math.max(-20, Math.min(20, aim.x)),
    Math.max(-12, Math.min(12, aim.y)),
  );
  ctx.save();
  ctx.strokeStyle = state.charge !== null ? 'rgba(248, 113, 113, 0.9)' : 'rgba(255, 235, 150, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 6);
  ctx.lineTo(to.x, to.y - 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.ellipse(to.x, to.y, 10, 4.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (passTarget) {
    const tp = project(passTarget.x, passTarget.y);
    ctx.strokeStyle = 'rgba(255, 235, 150, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y - 6);
    ctx.lineTo(tp.x, tp.y - 8);
    ctx.stroke();
  }
  ctx.restore();
}
