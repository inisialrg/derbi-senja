// Derbi Senja — deterministic screenshot scenes.
// One job: stage a named scene (cover, play, goal, end) by playing the real
// match forward from a fresh world with a fixed seed and the autopilot, so
// every screenshot is a frame of a real game and the same seed always gives
// the same frame. Mirrors the kit starter's ?shot= pattern, for this game.

import { PHASE_PLAY, PHASE_GOAL, PHASE_FULLTIME, createWorld, startMatch, stepWorld, autopilotAction } from './world.js';
import { makeRng } from './random.js';

const STEP = 1 / 60;
const SHOT_SEED = 20261207;

/**
 * Run the world forward for `seconds` of match time with the home side on
 * autopilot. Stops early on a goal when `stopOnGoal` is set, or at full time.
 */
function simulate(world, seconds, stopOnGoal = false) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.phase === PHASE_FULLTIME) break;
    if (stopOnGoal && world.phase === PHASE_GOAL) break;
    const action = autopilotAction(world, STEP);
    const input = {
      moveX: action.moveX,
      moveY: action.moveY,
      sprint: action.sprint === true,
      passPressed: action.pass,
      shootHeld: action.shoot,
      tacklePressed: action.tackle === true,
      mousePass: null,
    };
    stepWorld(world, input, STEP);
  }
}

/** Nudge a staged world until it is back in open play (or full time). */
function settleToPlay(world) {
  let guard = 0;
  while (world.phase !== PHASE_PLAY && world.phase !== PHASE_FULLTIME && guard < 40) {
    simulate(world, 2);
    guard += 1;
  }
}

/**
 * Stage `name` on a fresh world and return it ready to render.
 * cover: second half, a red attack at the blue goal.
 * play: first half, a midfield duel.
 * goal: the frame just after a goal, celebration on.
 * end: full time, final score on the board.
 */
export function stageShot(name, world) {
  const fresh = createWorld(SHOT_SEED);
  fresh.rng = makeRng(SHOT_SEED);
  startMatch(fresh);
  if (name === 'play') {
    simulate(fresh, 24);
    settleToPlay(fresh);
    return fresh;
  }
  if (name === 'cover') {
    simulate(fresh, 105);
    settleToPlay(fresh);
    return fresh;
  }
  if (name === 'goal') {
    // Keep playing in short bursts until a HOME goal lands, then freeze
    // the celebration — the screenshot shows the player's own team scoring.
    for (let burst = 0; burst < 60; burst += 1) {
      simulate(fresh, 6, true);
      if (fresh.phase === PHASE_GOAL && fresh.lastGoal !== null && fresh.lastGoal.team === 'home') break;
      if (fresh.phase === PHASE_GOAL) settleToPlay(fresh);
      if (fresh.phase === PHASE_FULLTIME) break;
    }
    return fresh;
  }
  if (name === 'end') {
    simulate(fresh, 400);
    return fresh;
  }
  simulate(fresh, 8);
  settleToPlay(fresh);
  return fresh;
}

/** Read ?shot= from the page URL; null when absent. */
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return shot !== null && shot !== '' ? shot : null;
}
