// Derbi Senja — the game loop and wiring.
// One job: own the canvas, the fixed-step loop, the screen flow (title to
// full-time) and the staged screenshot mode; everything else lives in its
// own module.

import { CANVAS } from './config.js';
import { PHASE_TITLE, PHASE_FULLTIME, createWorld, startMatch, stepWorld, cycleTactic } from './world.js';
import { render } from './render.js';
import { createInput, attachInput, clearEdgeInput } from './input.js';
import { stageShot, shotFromUrl } from './shots.js';
import { unlockAudio, toggleMute, playClick } from './audio.js';

const STEP = 1 / 60;

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;
  const status = document.getElementById('status');
  const input = createInput();
  attachInput(input, canvas);

  let world = createWorld();
  const staged = shotFromUrl();
  if (staged !== null) {
    // Screenshot mode: stage the named scene and hold that frame.
    world = stageShot(staged, world);
    render(ctx, world);
    return;
  }

  let last = performance.now();
  let accumulator = 0;

  function announce() {
    status.textContent = `Derbi Senja, ${world.score.home} lawan ${world.score.away}. ${world.lastEvent}`;
  }

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (world.phase === PHASE_TITLE && input.startPressed) {
        unlockAudio();
        playClick();
        startMatch(world);
        announce();
      } else if (world.phase === PHASE_FULLTIME && input.restartPressed) {
        playClick();
        startMatch(world);
        announce();
      }
      if (input.tacticPressed && world.phase !== PHASE_TITLE) cycleTactic(world);
      if (input.mutePressed) toggleMute();
      stepWorld(world, input, STEP);
      clearEdgeInput(input);
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }

  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;
  render(ctx, world);
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
