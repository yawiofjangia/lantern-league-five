// crowd.js — the Meridian Roof crowd and everything it throws. Rows of
// supporters fill the three stand tiers, bobbing gently while play runs and
// leaping when a goal goes in; two flags wave over the tiers, and the
// confetti system bursts from the roofline on a goal. Excitement is a
// single 0..1 value the match raises and lets decay.

import { VIEW_W } from './config.js';

const CROWD_COLOURS = [
  '#ffb52e', '#8b5cf6', '#f4f1ff', '#2fd4a7', '#ff5d8f',
  '#7dd3fc', '#fca5a5', '#fde68a', '#a7f3d0', '#c4b5fd',
];

let crowd = null;
let confetti = [];
let flagPhase = 0;

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Build the crowd once: fixed seats, colours and bob phases, so the stand
// looks the same in every screenshot and only the motion changes.
export function buildCrowd(seed = 42) {
  const rand = seededRandom(seed);
  crowd = [];
  const tiers = [
    { y: 66, rows: 3 },
    { y: 104, rows: 3 },
    { y: 144, rows: 3 },
  ];
  for (const tier of tiers) {
    for (let row = 0; row < tier.rows; row++) {
      for (let x = 34; x < VIEW_W - 30; x += 11) {
        if (x > 328 && x < 348) continue; // stair gaps
        if (x > 634 && x < 654) continue;
        if (x > 940 && x < 960) continue;
        if (rand() < 0.08) continue; // the odd empty seat
        crowd.push({
          x: x + rand() * 4,
          y: tier.y + row * 10 + rand() * 3,
          colour: CROWD_COLOURS[Math.floor(rand() * CROWD_COLOURS.length)],
          phase: rand() * Math.PI * 2,
          bounce: 0.6 + rand() * 0.7,
        });
      }
    }
  }
  return crowd;
}

export function drawCrowd(ctx, time, excitement) {
  if (!crowd) buildCrowd();
  flagPhase = time;
  for (const fan of crowd) {
    const idle = Math.sin(time * 2.1 + fan.phase) * 0.7;
    const leap = excitement > 0.05
      ? Math.abs(Math.sin(time * 7 * fan.bounce + fan.phase)) * 7 * excitement
      : 0;
    const y = fan.y + idle - leap;
    // Body then head: two dots read as a supporter at screenshot scale.
    ctx.fillStyle = fan.colour;
    ctx.fillRect(fan.x - 2.4, y + 2.4, 4.8, 5);
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(fan.x, y, 2.3, 0, Math.PI * 2);
    ctx.fill();
    if (excitement > 0.45 && fan.bounce > 1.05) {
      // Arms up in the celebration rows.
      ctx.strokeStyle = fan.colour;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fan.x - 2.4, y + 3);
      ctx.lineTo(fan.x - 4.6, y - 1.5);
      ctx.moveTo(fan.x + 2.4, y + 3);
      ctx.lineTo(fan.x + 4.6, y - 1.5);
      ctx.stroke();
    }
  }
  drawFlag(ctx, 336, 62, '#ffb52e', 'LAN');
  drawFlag(ctx, VIEW_W - 380, 62, '#8b5cf6', 'COM');
}

function drawFlag(ctx, x, y, colour, text) {
  const wave = Math.sin(flagPhase * 3.2 + x) * 3;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + 26);
  ctx.lineTo(x, y - 12);
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - 12);
  ctx.quadraticCurveTo(x + 22, y - 12 + wave, x + 44, y - 7 + wave);
  ctx.lineTo(x + 44, y + 7 + wave);
  ctx.quadraticCurveTo(x + 22, y + 3 + wave, x, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 12, 30, 0.85)';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 22, y + 1 + wave * 0.6);
}

// --- Confetti -------------------------------------------------------------

export function burstConfetti(seed = 7, count = 160) {
  const rand = seededRandom(seed);
  confetti = [];
  for (let i = 0; i < count; i++) {
    confetti.push({
      x: 120 + rand() * (VIEW_W - 240),
      y: -20 - rand() * 180,
      vx: -26 + rand() * 52,
      vy: 46 + rand() * 70,
      size: 4 + rand() * 5,
      spin: rand() * Math.PI * 2,
      spinSpeed: -3 + rand() * 6,
      colour: CROWD_COLOURS[Math.floor(rand() * CROWD_COLOURS.length)],
    });
  }
}

export function clearConfetti() {
  confetti = [];
}

export function stepConfetti(dt) {
  for (const piece of confetti) {
    piece.x += piece.vx * dt + Math.sin(piece.spin) * 14 * dt;
    piece.y += piece.vy * dt;
    piece.spin += piece.spinSpeed * dt;
    if (piece.y > 700) piece.y = -14;
  }
}

export function drawConfetti(ctx) {
  for (const piece of confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}
