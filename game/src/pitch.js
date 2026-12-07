// pitch.js — paints the Meridian Roof arena once into a cached layer: the
// night sky, roofline and stand tiers, floodlight pylons, advertising
// boards, the striped turf with every marking a five-a-side pitch carries,
// and both goals with their nets. The match then draws this layer each
// frame and puts the moving game on top of it.

import { PITCH, VIEW_W, VIEW_H, AD_BOARDS } from './config.js';
import { project, pitchCorners, scaleAt } from './projection.js';

let staticLayer = null;

// A small seeded generator so the turf speckle is identical on every load.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getStaticLayer() {
  if (!staticLayer) {
    staticLayer = document.createElement('canvas');
    staticLayer.width = VIEW_W;
    staticLayer.height = VIEW_H;
    paintArena(staticLayer.getContext('2d'));
  }
  return staticLayer;
}

function paintArena(ctx) {
  paintNightSky(ctx);
  paintStandTiers(ctx);
  paintFloodlights(ctx);
  paintAdBoards(ctx);
  paintTurf(ctx);
  paintMarkings(ctx);
  paintGoal(ctx, -1);
  paintGoal(ctx, 1);
  paintLightPools(ctx);
}

function paintNightSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 210);
  sky.addColorStop(0, '#0a0f2b');
  sky.addColorStop(0.7, '#16204d');
  sky.addColorStop(1, '#1d2a5e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Rooftop skyline silhouettes behind the far stand.
  ctx.fillStyle = '#0d1433';
  const blocks = [
    [0, 96, 90, 60], [104, 78, 64, 78], [182, 104, 110, 52], [880, 88, 120, 68],
    [1014, 70, 70, 86], [1096, 98, 96, 58], [1200, 82, 80, 74],
  ];
  for (const [x, y, w, h] of blocks) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255, 214, 120, 0.85)';
  const rand = seededRandom(77);
  for (const [x, y, w, h] of blocks) {
    for (let i = 0; i < 14; i++) {
      if (rand() > 0.45) ctx.fillRect(x + 6 + rand() * (w - 12), y + 6 + rand() * (h - 12), 3, 4);
    }
  }
  // String lights sagging over the roof — the Lantern League signature.
  ctx.strokeStyle = 'rgba(255, 190, 90, 0.5)';
  ctx.lineWidth = 1.4;
  for (const [x0, x1, sag] of [[40, 430, 26], [430, 850, 30], [850, 1240, 26]]) {
    ctx.beginPath();
    ctx.moveTo(x0, 34);
    ctx.quadraticCurveTo((x0 + x1) / 2, 34 + sag * 2, x1, 34);
    ctx.stroke();
    for (let i = 1; i < 14; i++) {
      const t = i / 14;
      const bx = x0 + (x1 - x0) * t;
      const by = 34 + sag * 2 * (1 - Math.pow(2 * t - 1, 2)) * 0.5 + 3;
      const glow = ctx.createRadialGradient(bx, by, 0, bx, by, 9);
      glow.addColorStop(0, 'rgba(255, 205, 110, 0.95)');
      glow.addColorStop(1, 'rgba(255, 205, 110, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintStandTiers(ctx) {
  // Three raked tiers across the far side; crowd.js fills them with people.
  const tiers = [
    { y: 62, h: 34, shade: '#232c57' },
    { y: 100, h: 36, shade: '#1c2449' },
    { y: 140, h: 38, shade: '#171e3e' },
  ];
  for (const tier of tiers) {
    ctx.fillStyle = tier.shade;
    ctx.fillRect(24, tier.y, VIEW_W - 48, tier.h);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(24, tier.y, VIEW_W - 48, 2);
  }
  // Roof lip and its shadow line.
  ctx.fillStyle = '#2a3468';
  ctx.fillRect(12, 50, VIEW_W - 24, 10);
  ctx.fillStyle = '#11173a';
  ctx.fillRect(12, 60, VIEW_W - 24, 3);
  // Stair gaps cutting the tiers.
  ctx.fillStyle = '#0d1330';
  for (const x of [330, 636, 942]) ctx.fillRect(x, 62, 14, 116);
}

function paintFloodlights(ctx) {
  for (const px of [58, VIEW_W - 58]) {
    // Pylon.
    ctx.strokeStyle = '#39406e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px, 190);
    ctx.lineTo(px, 44);
    ctx.stroke();
    // Lamp bank: a 3 x 2 grid of bright heads.
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const lx = px - 16 + c * 16;
        const ly = 26 + r * 14;
        const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 26);
        glow.addColorStop(0, 'rgba(240, 248, 255, 0.95)');
        glow.addColorStop(0.35, 'rgba(200, 225, 255, 0.35)');
        glow.addColorStop(1, 'rgba(200, 225, 255, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f4f9ff';
        ctx.fillRect(lx - 5, ly - 4, 10, 8);
      }
    }
    // Faint beam cone washing toward the pitch.
    const beam = ctx.createLinearGradient(px, 40, VIEW_W / 2, 430);
    beam.addColorStop(0, 'rgba(210, 230, 255, 0.10)');
    beam.addColorStop(1, 'rgba(210, 230, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(px - 20, 30);
    ctx.lineTo(px + 20, 30);
    ctx.lineTo(VIEW_W / 2 + (px < VIEW_W / 2 ? 260 : -260), 470);
    ctx.closePath();
    ctx.fill();
  }
}

function paintAdBoards(ctx) {
  // Boards along the far touchline, each an invented Lantern League sponsor.
  const y = 182;
  const h = 24;
  const x0 = 30;
  const w = (VIEW_W - 60) / AD_BOARDS.length;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  AD_BOARDS.forEach((board, i) => {
    const x = x0 + i * w;
    ctx.fillStyle = board.bg;
    ctx.fillRect(x + 2, y, w - 4, h);
    ctx.fillStyle = board.fg;
    ctx.fillText(board.text, x + w / 2, y + h / 2 + 1);
  });
  // Short end boards behind each goal, angled with the perspective.
  for (const side of [-1, 1]) {
    const near = project(side * (PITCH.halfLength + 1.6), PITCH.halfWidth - 3);
    const far = project(side * (PITCH.halfLength + 1.6), -PITCH.halfWidth + 3);
    ctx.fillStyle = side < 0 ? '#173a5e' : '#5b21b6';
    ctx.beginPath();
    ctx.moveTo(far.x, far.y - 16);
    ctx.lineTo(near.x, near.y - 22);
    ctx.lineTo(near.x, near.y);
    ctx.lineTo(far.x, far.y);
    ctx.closePath();
    ctx.fill();
  }
}

function paintTurf(ctx) {
  // Apron of darker turf around the pitch, out to the arena floor edge.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 206, VIEW_W, VIEW_H - 206);
  const c = pitchCorners();
  // Mow stripes running goal to goal, clipped to the pitch polygon.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c.farLeft.x, c.farLeft.y);
  ctx.lineTo(c.farRight.x, c.farRight.y);
  ctx.lineTo(c.nearRight.x, c.nearRight.y);
  ctx.lineTo(c.nearLeft.x, c.nearLeft.y);
  ctx.closePath();
  ctx.clip();
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    const x0 = -PITCH.halfLength + (i * 2 * PITCH.halfLength) / stripes;
    const x1 = x0 + (2 * PITCH.halfLength) / stripes;
    const a = project(x0, -PITCH.halfWidth);
    const b = project(x1, -PITCH.halfWidth);
    const d = project(x1, PITCH.halfWidth);
    const e = project(x0, PITCH.halfWidth);
    ctx.fillStyle = i % 2 === 0 ? '#22a04b' : '#1d8f42';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(d.x, d.y);
    ctx.lineTo(e.x, e.y);
    ctx.closePath();
    ctx.fill();
  }
  // Seeded speckle so the grass has grain at screenshot scale.
  const rand = seededRandom(1234);
  for (let i = 0; i < 2600; i++) {
    const fx = -PITCH.halfLength + rand() * 2 * PITCH.halfLength;
    const fy = -PITCH.halfWidth + rand() * 2 * PITCH.halfWidth;
    const p = project(fx, fy);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,60,20,0.10)';
    ctx.fillRect(p.x, p.y, 2.2, 1.4);
  }
  ctx.restore();
}

function strokeFieldPath(ctx, points, close = false) {
  ctx.beginPath();
  points.forEach((p, i) => {
    const s = project(p[0], p[1]);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  if (close) ctx.closePath();
  ctx.stroke();
}

function fieldCircle(cx, cy, r, from = 0, to = Math.PI * 2) {
  const pts = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function paintMarkings(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  const L = PITCH.halfLength;
  const W = PITCH.halfWidth;
  // Boundary and halfway line.
  strokeFieldPath(ctx, [[-L, -W], [L, -W], [L, W], [-L, W]], true);
  strokeFieldPath(ctx, [[0, -W], [0, W]]);
  // Centre circle and spot.
  strokeFieldPath(ctx, fieldCircle(0, 0, PITCH.centreCircle));
  paintSpot(ctx, 0, 0);
  // Penalty boxes, spots and arcs at both ends.
  for (const side of [-1, 1]) {
    const gx = side * L;
    const bx = side * (L - PITCH.boxDepth);
    strokeFieldPath(ctx, [
      [gx, -PITCH.boxHalfWidth], [bx, -PITCH.boxHalfWidth],
      [bx, PITCH.boxHalfWidth], [gx, PITCH.boxHalfWidth],
    ]);
    paintSpot(ctx, side * (L - PITCH.penaltySpot), 0);
    const arcFrom = side < 0 ? -0.95 : Math.PI - 0.95;
    const arcTo = side < 0 ? 0.95 : Math.PI + 0.95;
    strokeFieldPath(ctx, fieldCircle(side * (L - PITCH.penaltySpot), 0, 3.4, arcFrom, arcTo));
  }
  // Corner arcs.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const from = Math.atan2(-sy, -sx) - 0.8;
      strokeFieldPath(ctx, fieldCircle(sx * L, sy * W, PITCH.cornerArc, from, from + 1.6));
    }
  }
}

function paintSpot(ctx, fx, fy) {
  const p = project(fx, fy);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

// One goal: white frame, crossbar, and a net box behind the line. The front
// posts are repainted over players by drawGoalPosts() during the match.
function paintGoal(ctx, side) {
  const gx = side * PITCH.halfLength;
  const back = side * (PITCH.halfLength + PITCH.goalDepth);
  const top = PITCH.crossbarHeight;
  const nearPost = project(gx, PITCH.goalHalfWidth);
  const farPost = project(gx, -PITCH.goalHalfWidth);
  const nearTop = project(gx, PITCH.goalHalfWidth, top);
  const farTop = project(gx, -PITCH.goalHalfWidth, top);
  const nearBack = project(back, PITCH.goalHalfWidth);
  const farBack = project(back, -PITCH.goalHalfWidth);
  const nearBackTop = project(back, PITCH.goalHalfWidth, top * 0.72);
  const farBackTop = project(back, -PITCH.goalHalfWidth, top * 0.72);
  // Net: a translucent box with a fine mesh.
  ctx.fillStyle = 'rgba(230, 240, 255, 0.13)';
  ctx.beginPath();
  ctx.moveTo(farPost.x, farPost.y);
  ctx.lineTo(nearPost.x, nearPost.y);
  ctx.lineTo(nearBack.x, nearBack.y);
  ctx.lineTo(farBack.x, farBack.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 240, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const a = lerpPoint(farPost, nearPost, t);
    const b = lerpPoint(farBack, nearBack, t);
    line(ctx, a, b);
    const c = lerpPoint(farTop, nearTop, t);
    const d = lerpPoint(farBackTop, nearBackTop, t);
    line(ctx, c, d);
  }
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    line(ctx, lerpPoint(farTop, farBackTop, t), lerpPoint(nearTop, nearBackTop, t));
  }
  // Back frame.
  ctx.strokeStyle = 'rgba(240, 246, 255, 0.75)';
  ctx.lineWidth = 2;
  line(ctx, farBack, farBackTop);
  line(ctx, nearBack, nearBackTop);
  line(ctx, farBackTop, nearBackTop);
  line(ctx, farTop, farBackTop);
  line(ctx, nearTop, nearBackTop);
  // Front frame and crossbar.
  ctx.strokeStyle = '#f8fbff';
  ctx.lineWidth = 3.4;
  line(ctx, farPost, farTop);
  line(ctx, nearPost, nearTop);
  line(ctx, farTop, nearTop);
}

function lerpPoint(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function paintLightPools(ctx) {
  // Two soft pools of floodlight on the turf, plus a gentle vignette.
  for (const fx of [-9, 9]) {
    const p = project(fx, 0);
    const pool = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 330);
    pool.addColorStop(0, 'rgba(255, 246, 200, 0.10)');
    pool.addColorStop(1, 'rgba(255, 246, 200, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 330, 0, Math.PI * 2);
    ctx.fill();
  }
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 320, VIEW_W / 2, VIEW_H / 2, 760);
  vig.addColorStop(0, 'rgba(4, 6, 20, 0)');
  vig.addColorStop(1, 'rgba(4, 6, 20, 0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Front posts repainted after the players so a keeper in front of the goal
// never covers the frame — the goal always reads in a screenshot.
export function drawGoalPosts(ctx) {
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const gx = side * PITCH.halfLength;
    for (const py of [-PITCH.goalHalfWidth, PITCH.goalHalfWidth]) {
      const base = project(gx, py);
      const top = project(gx, py, PITCH.crossbarHeight);
      line(ctx, base, top);
    }
    const a = project(gx, -PITCH.goalHalfWidth, PITCH.crossbarHeight);
    const b = project(gx, PITCH.goalHalfWidth, PITCH.crossbarHeight);
    line(ctx, a, b);
  }
}
