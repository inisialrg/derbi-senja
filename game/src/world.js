// Derbi Senja — the match itself.
// One job: own the match state machine (kickoff, play, goal, half-time,
// full-time), the clock, the score, the stats and the event log, and apply
// the player's verbs (pass, shoot, sprint, tackle) to the physics.

import { PITCH, PHYSICS, MATCH, TEAMS, SQUADS, FORMATIONS, TACTICS } from './config.js';
import { makeBall, makePlayer, stepBall, trapBall, carryBall, kickBall, goalScored, bounceBall, separatePlayers, movePlayerToward, clampToPitch } from './physics.js';
import { steerKeeper, steerOutfield, choosePassTarget, autopilotAction } from './ai.js';
import { makeRng } from './random.js';
import { playKick, playWhistle, playCheer, playSave } from './audio.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_HALFTIME = 'halftime';
export const PHASE_FULLTIME = 'fulltime';

const STEP = 1 / 60;

function buildSquad(teamId) {
  const formation = FORMATIONS.balanced[teamId];
  return SQUADS[teamId].map((name, index) => {
    const anchor = formation[index];
    return makePlayer(
      teamId,
      index,
      name,
      PITCH.x + anchor.x * PITCH.width,
      PITCH.y + anchor.y * PITCH.height,
    );
  });
}

export function createWorld(seed = 20261207) {
  const world = {
    seed,
    rng: makeRng(seed),
    phase: PHASE_TITLE,
    phaseTime: 0,
    half: 1,
    clockSeconds: 0,
    score: { home: 0, away: 0 },
    players: [...buildSquad('home'), ...buildSquad('away')],
    ball: makeBall(),
    controlled: null,
    tacticIndex: 0,
    tactic: 'Seimbang',
    stats: {
      shots: { home: 0, away: 0 },
      onTarget: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      possessionTicks: { home: 0, away: 0 },
    },
    events: [],
    lastGoal: null,
    lastEvent: '',
    shootCharge: 0,
    shootCharging: false,
    message: '',
    messageTime: 0,
    awayActionCooldown: 0,
    keeperHold: 0,
    autoShootTimer: 0,
  };
  world.controlled = world.players[3];
  return world;
}

export function resetPositions(world, kickoffTeamId) {
  const formation = FORMATIONS[world.tactic.toLowerCase() === 'menyerang' ? 'attack' : world.tactic.toLowerCase() === 'bertahan' ? 'defend' : 'balanced'];
  for (const player of world.players) {
    const anchor = formation[player.teamId][player.index];
    player.x = PITCH.x + anchor.x * PITCH.width;
    player.y = PITCH.y + anchor.y * PITCH.height;
    player.vx = 0;
    player.vy = 0;
    player.stamina = 100;
    player.tackleCooldown = 0;
  }
  world.ball = makeBall();
  const kickoffPlayer = world.players.find((p) => p.teamId === kickoffTeamId && p.index === 3);
  world.ball.owner = kickoffPlayer;
  world.ball.lastTouch = kickoffPlayer;
  carryBall(world.ball);
  world.controlled = kickoffTeamId === 'home' ? world.players[3] : world.players[8];
}

export function logEvent(world, text) {
  world.events.unshift({ minute: clockMinute(world), text });
  if (world.events.length > 7) world.events.length = 7;
  world.lastEvent = text;
}

export function clockMinute(world) {
  const gameMinutes = (world.clockSeconds / MATCH.halfRealSeconds) * MATCH.gameMinutesPerHalf;
  return Math.floor(gameMinutes) + (world.half === 2 ? MATCH.gameMinutesPerHalf : 0);
}

export function clockText(world) {
  const minute = clockMinute(world);
  const fraction = ((world.clockSeconds / MATCH.halfRealSeconds) * MATCH.gameMinutesPerHalf) % 1;
  const seconds = Math.floor(fraction * 60);
  return `${String(minute).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function startMatch(world) {
  world.phase = PHASE_KICKOFF;
  world.phaseTime = 0;
  world.half = 1;
  world.clockSeconds = 0;
  world.score = { home: 0, away: 0 };
  world.stats = {
    shots: { home: 0, away: 0 },
    onTarget: { home: 0, away: 0 },
    saves: { home: 0, away: 0 },
    possessionTicks: { home: 0, away: 0 },
  };
  world.events = [];
  world.lastGoal = null;
  resetPositions(world, 'home');
  logEvent(world, 'Kick-off! Merah Senja memulai pertandingan.');
  playWhistle(false);
}

function switchControlToBall(world) {
  // The keeper is never the controlled player: he distributes on his own.
  if (world.ball.owner !== null && world.ball.owner.teamId === 'home' && !world.ball.owner.isKeeper) {
    world.controlled = world.ball.owner;
    return;
  }
  let best = null;
  let bestDist = Infinity;
  for (const player of world.players) {
    if (player.teamId !== 'home' || player.isKeeper) continue;
    const d = Math.hypot(player.x - world.ball.x, player.y - world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  world.controlled = best;
}

function doPass(world) {
  const passer = world.ball.owner;
  if (passer === null) return;
  const mates = world.players.filter((p) => p.teamId === passer.teamId && p !== passer);
  const foes = world.players.filter((p) => p.teamId !== passer.teamId);
  const target = choosePassTarget(passer, mates, foes);
  if (target === null) return;
  const lead = 0.35;
  const aimX = target.x + target.vx * lead;
  const aimY = target.y + target.vy * lead;
  kickBall(world.ball, aimX - passer.x, aimY - passer.y, PHYSICS.passSpeed);
  world.ball.lastTouch = passer;
  // The pass cannot be stolen at the passer's feet for a beat.
  world.ball.passProtection = 18;
  world.ball.passTeam = passer.teamId;
  playKick(false);
}

function doShoot(world, power) {
  const shooter = world.ball.owner;
  if (shooter === null) return;
  const goalX = shooter.teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  const topPost = goalTop + 12;
  const bottomPost = goalBottom - 12;
  // Aim at the corner farthest from the opposing keeper.
  const keeper = world.players.find((p) => p.isKeeper && p.teamId !== shooter.teamId);
  const keeperY = keeper !== undefined ? keeper.y : PITCH.y + PITCH.height / 2;
  const aimY = Math.abs(topPost - keeperY) > Math.abs(bottomPost - keeperY) ? topPost : bottomPost;
  const speed = PHYSICS.shootSpeed * (0.75 + power * 0.45);
  kickBall(world.ball, goalX - shooter.x, aimY - shooter.y, speed);
  world.ball.lastTouch = shooter;
  // The shot clears the shooter's feet before anyone can smother it.
  world.ball.passProtection = 12;
  world.ball.passTeam = shooter.teamId;
  world.stats.shots[shooter.teamId] += 1;
  playKick(true);
}

function tryTackle(world, player) {
  if (player.tackleCooldown > 0 || world.ball.owner === null) return;
  const carrier = world.ball.owner;
  if (carrier.teamId === player.teamId) return;
  const d = Math.hypot(carrier.x - player.x, carrier.y - player.y);
  if (d > PHYSICS.tackleRadius + 2) return;
  player.tackleCooldown = PHYSICS.tackleCooldownSeconds;
  const steal = world.rng() < 0.3;
  if (steal) {
    world.ball.owner = player;
    world.ball.lastTouch = player;
    carryBall(world.ball);
    logEvent(world, `${player.name} merebut bola dari ${carrier.name}!`);
  } else {
    // A missed tackle: the defender stumbles back and the carrier keeps it.
    const dx = player.x - carrier.x;
    const dy = player.y - carrier.y;
    const len = Math.hypot(dx, dy) || 1;
    player.x += (dx / len) * 14;
    player.y += (dy / len) * 14;
    clampToPitch(player, PHYSICS.playerRadius);
  }
}

function onGoal(world, scoringTeamId) {
  const scorer = world.ball.lastTouch;
  world.score[scoringTeamId] += 1;
  world.phase = PHASE_GOAL;
  world.phaseTime = 0;
  world.lastGoal = { team: scoringTeamId, scorer: scorer !== null ? scorer.name : '—' };
  logEvent(world, `GOOOL! ${TEAMS[scoringTeamId].name} ${world.score.home}-${world.score.away} (${scorer !== null ? scorer.name : ''} ${clockMinute(world)}')`);
  playCheer();
  playWhistle(false);
}

function endHalf(world) {
  if (world.half === 1) {
    world.half = 2;
    world.phase = PHASE_HALFTIME;
    world.phaseTime = 0;
    logEvent(world, `Babak pertama berakhir: ${TEAMS.home.name} ${world.score.home}-${world.score.away} ${TEAMS.away.name}.`);
    playWhistle(false);
  } else {
    world.phase = PHASE_FULLTIME;
    world.phaseTime = 0;
    const winner = world.score.home > world.score.away ? 'home' : world.score.away > world.score.home ? 'away' : null;
    logEvent(world, winner === null
      ? `Pertandingan berakhir imbang ${world.score.home}-${world.score.away}.`
      : `${TEAMS[winner].name} memenangkan Derbi Senja ${world.score.home}-${world.score.away}!`);
    playWhistle(true);
  }
}

/** Advance the match one fixed step. `input` is the human player's verbs. */
export function stepWorld(world, input, dt = STEP) {
  world.phaseTime += dt;
  if (world.messageTime > 0) world.messageTime -= dt;

  if (world.phase === PHASE_TITLE) {
    idleDrift(world, dt);
    return;
  }
  if (world.phase === PHASE_KICKOFF) {
    if (world.phaseTime >= MATCH.kickoffCountdownSeconds) {
      world.phase = PHASE_PLAY;
      world.phaseTime = 0;
    }
    return;
  }
  if (world.phase === PHASE_GOAL) {
    celebrateDrift(world, dt);
    if (world.phaseTime >= MATCH.goalCelebrationSeconds) {
      const conceding = world.lastGoal.team === 'home' ? 'away' : 'home';
      resetPositions(world, conceding);
      world.phase = PHASE_KICKOFF;
      world.phaseTime = 0;
    }
    return;
  }
  if (world.phase === PHASE_HALFTIME) {
    if (world.phaseTime >= MATCH.halftimeSeconds) {
      resetPositions(world, 'away');
      world.phase = PHASE_KICKOFF;
      world.phaseTime = 0;
    }
    return;
  }
  if (world.phase === PHASE_FULLTIME) return;

  // PHASE_PLAY
  world.clockSeconds += dt;
  if (world.clockSeconds >= MATCH.halfRealSeconds) endHalf(world);
  if (world.phase !== PHASE_PLAY) return;

  const ball = world.ball;
  const controlled = world.controlled;

  // Human verbs.
  if (controlled !== null && controlled.teamId === 'home') {
    const sprinting = input.sprint && controlled.stamina > 1 && (input.moveX !== 0 || input.moveY !== 0);
    let speed = PHYSICS.playerSpeed * (sprinting ? PHYSICS.sprintMultiplier : 1);
    // Dribbling with the ball is slower than running without it, so a
    // chaser can close the gap — that is what makes tackles possible.
    if (ball.owner === controlled) speed *= 0.93;
    if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - PHYSICS.sprintDrainPerSecond * dt);
    else controlled.stamina = Math.min(100, controlled.stamina + PHYSICS.staminaRegenPerSecond * dt);
    const len = Math.hypot(input.moveX, input.moveY);
    if (len > 0.01) {
      controlled.x += (input.moveX / len) * speed * dt;
      controlled.y += (input.moveY / len) * speed * dt;
      controlled.dirX = input.moveX / len;
      controlled.dirY = input.moveY / len;
      controlled.vx = (input.moveX / len) * speed;
      controlled.vy = (input.moveY / len) * speed;
      clampToPitch(controlled, PHYSICS.playerRadius);
    } else {
      controlled.vx = 0;
      controlled.vy = 0;
    }
    if (input.passPressed && ball.owner === controlled) doPass(world);
    if (input.shootHeld && ball.owner === controlled) {
      world.shootCharging = true;
      world.shootCharge = Math.min(1, world.shootCharge + dt / PHYSICS.shootChargeSeconds);
    } else if (world.shootCharging && ball.owner === controlled) {
      doShoot(world, world.shootCharge);
      world.shootCharging = false;
      world.shootCharge = 0;
    } else {
      world.shootCharging = false;
      world.shootCharge = 0;
    }
    if (input.tacklePressed) tryTackle(world, controlled);
    if (input.mousePass !== null && ball.owner === controlled) {
      const target = input.mousePass;
      kickBall(ball, target.x - controlled.x, target.y - controlled.y, PHYSICS.passSpeed);
      ball.lastTouch = controlled;
      playKick(false);
      input.mousePass = null;
    }
  }

  // AI for everyone except the human-controlled home player.
  for (const player of world.players) {
    if (player === controlled && player.teamId === 'home') continue;
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    if (player.isKeeper) steerKeeper(player, ball, dt);
    else steerOutfield(player, world, dt);
    player.stamina = Math.min(100, player.stamina + PHYSICS.staminaRegenPerSecond * dt);
    // AI defenders tackle the carrier when they get close.
    if (!player.isKeeper) tryTackle(world, player);
  }

  awayTeamVerbs(world, dt);

  // A keeper who collects the ball distributes it up-field after a beat.
  if (ball.owner !== null && ball.owner.isKeeper) {
    world.keeperHold += dt;
    if (world.keeperHold > 0.8) {
      doPass(world);
      world.keeperHold = 0;
    }
  } else {
    world.keeperHold = 0;
  }

  // Ball.
  if (ball.owner !== null) {
    carryBall(ball);
    world.stats.possessionTicks[ball.owner.teamId] += 1;
  } else {
    stepBall(ball, dt);
    bounceBall(ball);
    if (ball.passProtection > 0) ball.passProtection -= 1;
    const prevTouch = ball.lastTouch;
    const trapped = trapBall(ball, world.players, ball.passProtection > 0 ? ball.passTeam : null);
    if (trapped !== null && trapped.isKeeper && prevTouch !== null && trapped.teamId !== prevTouch.teamId) {
      world.stats.saves[trapped.teamId] += 1;
      logEvent(world, `Penyelamatan gemilang ${trapped.name}!`);
      playSave();
    }
  }

  const scored = goalScored(ball);
  if (scored !== null) {
    world.stats.onTarget[ball.lastTouch !== null ? ball.lastTouch.teamId : 'home'] += 1;
    onGoal(world, scored);
    return;
  }
  separatePlayers(world.players);
  switchControlToBall(world);
}

/** Away outfield AI also passes and shoots, through the same verbs. */
function awayTeamVerbs(world, dt) {
  world.awayActionCooldown -= dt;
  const ball = world.ball;
  if (ball.owner === null || ball.owner.teamId !== 'away' || world.awayActionCooldown > 0) return;
  const carrier = ball.owner;
  const goalX = PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distToGoal = Math.hypot(goalX - carrier.x, goalY - carrier.y);
  const foes = world.players.filter((p) => p.teamId === 'home');
  const nearestFoe = Math.min(...foes.map((f) => Math.hypot(f.x - carrier.x, f.y - carrier.y)));
  if (distToGoal < 300 || (distToGoal < 340 && nearestFoe > 25)) {
    doShoot(world, 0.5 + world.rng() * 0.4);
    world.awayActionCooldown = 1.2;
    return;
  }
  if (nearestFoe < 45) {
    doPass(world);
    world.awayActionCooldown = 1.0;
  }
}

/** Title screen: the ball rolls gently and players idle in formation. */
function idleDrift(world, dt) {
  for (const player of world.players) {
    const anchor = FORMATIONS.balanced[player.teamId][player.index];
    const ax = PITCH.x + anchor.x * PITCH.width;
    const ay = PITCH.y + anchor.y * PITCH.height;
    movePlayerToward(player, ax, ay, 24, dt);
  }
  world.ball.x = PITCH.x + PITCH.width / 2 + Math.sin(world.phaseTime * 0.4) * 30;
  world.ball.y = PITCH.y + PITCH.height / 2 + Math.cos(world.phaseTime * 0.3) * 20;
}

/** Goal celebration: scorer runs to the corner, teammates converge. */
function celebrateDrift(world, dt) {
  if (world.lastGoal === null) return;
  const scorer = world.players.find((p) => p.name === world.lastGoal.scorer);
  const dir = world.lastGoal.team === 'home' ? 1 : -1;
  const cornerX = dir === 1 ? PITCH.x + PITCH.width - 60 : PITCH.x + 60;
  const cornerY = dir === 1 ? PITCH.y + 70 : PITCH.y + PITCH.height - 70;
  for (const player of world.players) {
    if (player.teamId !== world.lastGoal.team) continue;
    if (player === scorer) movePlayerToward(player, cornerX, cornerY, PHYSICS.playerSpeed * 1.1, dt);
    else movePlayerToward(player, scorer !== undefined ? scorer.x : cornerX, scorer !== undefined ? scorer.y : cornerY, PHYSICS.playerSpeed * 0.9, dt);
  }
}

export function cycleTactic(world) {
  world.tacticIndex = (world.tacticIndex + 1) % TACTICS.length;
  world.tactic = TACTICS[world.tacticIndex];
  world.message = `Taktik: ${world.tactic}`;
  world.messageTime = 2;
}

export function possessionPercent(world) {
  const home = world.stats.possessionTicks.home;
  const away = world.stats.possessionTicks.away;
  const total = home + away;
  if (total === 0) return 50;
  return Math.round((home / total) * 100);
}

export { autopilotAction };
