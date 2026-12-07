// main.js — boots the game and runs it. This module wires the canvas, the
// fixed-step clock, the title and full-time buttons, the sound effects and
// the screenshot staging together, then hands each frame to render.js. It
// also exposes the test hooks the playtest tool drives.

import { createMatch, startMatch, setDifficulty, stepMatch, scoreLine, displayClock } from './match.js';
import { renderFrame } from './render.js';
import { attachInput, wasPressed, wasClicked, mouseScreen, clearPresses } from './input.js';
import { TITLE_LAYOUT, FULLTIME_LAYOUT } from './hud.js';
import {
  ensureAudio, updateCrowd, setCrowdExcitement, toggleMute,
  playKick, playWhistle, playPostClang, playGoalCheer, playTackle, playClick,
} from './audio.js';
import { burstConfetti, clearConfetti, stepConfetti } from './crowd.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = createMatch();
attachInput(canvas);

state.fx = {
  onKick: (power) => playKick(power),
  onWhistle: (blasts) => playWhistle(blasts),
  onPost: () => playPostClang(),
  onTackle: () => playTackle(),
  onGoal: () => {
    playGoalCheer();
    burstConfetti(Math.floor(state.time * 10) + 3, 170);
  },
};

let lastPhase = state.phase;
function announcePhase() {
  if (state.phase === lastPhase) return;
  lastPhase = state.phase;
  const messages = {
    play: `Play is live. ${scoreLine(state)}, ${displayClock(state)} on the clock.`,
    goal: `Goal! ${scoreLine(state)}.`,
    halftime: `Half time. ${scoreLine(state)}.`,
    fulltime: `Full time. ${scoreLine(state)}.`,
    kickoff: 'Kick off.',
    title: 'Lantern League title screen.',
  };
  if (messages[state.phase]) statusEl.textContent = messages[state.phase];
  if (state.phase === 'kickoff') clearConfetti();
}

function insideRect(rect, point) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

// Title and full-time interactions live here, where the button layouts are
// known; the match itself only hears "start" and "difficulty".
function handleShellInput() {
  if (wasPressed('mute')) toggleMute();
  if (state.phase === 'title') {
    if (wasPressed('diff1')) setDifficulty(state, 'amateur');
    if (wasPressed('diff2')) setDifficulty(state, 'pro');
    if (wasPressed('diff3')) setDifficulty(state, 'star');
    if (wasClicked()) {
      const mouse = mouseScreen();
      for (const btn of TITLE_LAYOUT.difficulties) {
        if (insideRect(btn, mouse)) {
          setDifficulty(state, btn.key);
          ensureAudio();
          playClick();
        }
      }
      if (insideRect(TITLE_LAYOUT.kickoff, mouse)) {
        ensureAudio();
        startMatch(state);
      }
    }
    if (wasPressed('confirm') || wasPressed('pass')) {
      ensureAudio();
      startMatch(state);
    }
    return;
  }
  if (state.phase === 'fulltime') {
    if (wasPressed('restart') || wasPressed('confirm')) {
      ensureAudio();
      startMatch(state);
      return;
    }
    if (wasClicked() && insideRect(FULLTIME_LAYOUT.again, mouseScreen())) {
      ensureAudio();
      startMatch(state);
    }
    return;
  }
  if (wasPressed('pause')) {
    state.paused = !state.paused;
  }
  if (state.paused && wasPressed('restart')) {
    state.paused = false;
    startMatch(state);
  }
  if (wasClicked()) ensureAudio();
}

let accumulator = 0;
let lastTimestamp = performance.now();
let frozen = false; // the playtest freezes the live loop and steps by hand

function frame(timestamp) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.12, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (frozen) {
    renderFrame(ctx, state);
    return;
  }
  accumulator += elapsed;
  handleShellInput();
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    stepMatch(state, STEP);
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;
  stepConfetti(elapsed);
  setCrowdExcitement(state.excitement);
  updateCrowd(elapsed);
  announcePhase();
  renderFrame(ctx, state);
  clearPresses();
}

// Screenshot mode: stage one scene, advance only the ambient motion
// (crowd time and confetti) for a fixed number of frames, then flag the
// frame ready for the camera. The match simulation itself stays frozen,
// so every render of a shot is identical.
function runShotMode(name) {
  const info = stageShot(state, name, canvas);
  let frames = 0;
  function shotFrame() {
    frames += 1;
    state.time += STEP;
    stepConfetti(STEP);
    renderFrame(ctx, state);
    if (frames >= 24) {
      window.__shotInfo = { ...info, frames, phase: state.phase, score: [...state.score] };
      window.__shotReady = true;
      return;
    }
    requestAnimationFrame(shotFrame);
  }
  requestAnimationFrame(shotFrame);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  runShotMode(shot);
} else {
  requestAnimationFrame(frame);
}

// Hooks for the automated playtest: drive the simulation directly and read
// back the facts that prove the match works end to end.
window.__game = {
  state,
  start: () => startMatch(state),
  freeze: (value) => { frozen = Boolean(value); },
  shell: () => handleShellInput(),
  step: (count = 1) => {
    for (let i = 0; i < count; i++) stepMatch(state, STEP);
  },
  snapshot: () => ({
    phase: state.phase,
    score: [...state.score],
    half: state.half,
    clock: state.clock,
    displayClock: displayClock(state),
    ball: {
      x: state.ball.x, y: state.ball.y, z: state.ball.z,
      vx: state.ball.vx, vy: state.ball.vy,
      owner: state.ball.owner ? state.ball.owner.name : null,
    },
    controlled: state.controlled ? state.controlled.name : null,
    scorers: state.scorers.map((s) => ({ ...s })),
    stats: JSON.parse(JSON.stringify(state.stats)),
    playersFinite: state.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
  }),
};
