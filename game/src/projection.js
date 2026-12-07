// projection.js — the broadcast camera. Field metres become screen pixels
// through a gentle perspective: the far touchline sits higher and narrower,
// the near touchline lower and wider, and figures grow as they come toward
// the camera. Everything that draws or aims goes through these functions.

import { PITCH, VIEW_W } from './config.js';

const FAR_Y = 208; // screen y of the far touchline (field y = -12)
const NEAR_Y = 652; // screen y of the near touchline (field y = +12)
const FAR_HALF_PX = 462; // half the pitch width in pixels at the far side
const NEAR_HALF_PX = 618; // ... and at the near side

// Depth of a field point: 0 at the far touchline, 1 at the near one.
export function depthOf(y) {
  return (y + PITCH.halfWidth) / (2 * PITCH.halfWidth);
}

// Project a field point to the screen. `z` is height above the turf in
// metres; a lifted ball rises up the screen while its shadow stays put.
export function project(x, y, z = 0) {
  const t = depthOf(y);
  const eased = Math.pow(t, 1.1);
  const halfPx = FAR_HALF_PX + (NEAR_HALF_PX - FAR_HALF_PX) * t;
  const sx = VIEW_W / 2 + (x / PITCH.halfLength) * halfPx;
  const sy = FAR_Y + (NEAR_Y - FAR_Y) * eased - z * 15 * scaleAt(y);
  return { x: sx, y: sy };
}

// How large a figure at this depth is drawn, relative to the near side.
export function scaleAt(y) {
  return 0.6 + depthOf(y) * 0.52;
}

// Inverse of project() at ground level: where on the field a screen point
// (the mouse) is pointing. Used for pass and shot aiming.
export function unproject(sx, sy) {
  // Solve the eased depth curve by bisection; it is monotonic in y.
  let lo = -PITCH.halfWidth - 6;
  let hi = PITCH.halfWidth + 6;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (project(0, mid).y < sy) lo = mid;
    else hi = mid;
  }
  const y = (lo + hi) / 2;
  const t = depthOf(y);
  const halfPx = FAR_HALF_PX + (NEAR_HALF_PX - FAR_HALF_PX) * t;
  const x = ((sx - VIEW_W / 2) / halfPx) * PITCH.halfLength;
  return { x, y };
}

// The four pitch corners on screen, for painting the turf polygon.
export function pitchCorners() {
  return {
    farLeft: project(-PITCH.halfLength, -PITCH.halfWidth),
    farRight: project(PITCH.halfLength, -PITCH.halfWidth),
    nearRight: project(PITCH.halfLength, PITCH.halfWidth),
    nearLeft: project(-PITCH.halfLength, PITCH.halfWidth),
  };
}
