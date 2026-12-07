// Derbi Senja — computer-controlled players.
// One job: decide where every non-controlled player runs, and how the
// keeper, the press and the support runs work. The human player is driven
// by input.js; everyone else answers to this file.

import { PITCH, PHYSICS, FORMATIONS } from './config.js';
import { movePlayerToward } from './physics.js';

function attackDirection(teamId) {
  return teamId === 'home' ? 1 : -1;
}

function ownGoalX(teamId) {
  return teamId === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

function anchorOf(player, tactic, ballX) {
  const formation = FORMATIONS[tactic] || FORMATIONS.balanced;
  const anchor = formation[player.teamId][player.index];
  const shift = (ballX - (PITCH.x + PITCH.width / 2)) / PITCH.width;
  const x = PITCH.x + (anchor.x + shift * 0.08) * PITCH.width;
  const y = PITCH.y + anchor.y * PITCH.height;
  return { x, y };
}

/** The keeper shuffles along his goal line, tracking the ball. */
export function steerKeeper(player, ball, dt) {
  const goalX = ownGoalX(player.teamId);
  const keeperX = player.teamId === 'home' ? goalX + 26 : goalX - 26;
  const ballThreat = Math.abs(ball.vx) > 240 && Math.sign(ball.vx) === attackDirection(player.teamId === 'home' ? 'away' : 'home');
  let targetY = PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.15;
  let speed = PHYSICS.playerSpeed * 0.85;
  if (ballThreat && Math.abs(ball.x - goalX) < 220) {
    // A shot is coming: dive at a point part-way toward where the ball
    // will cross the line — a keeper reads the shot, but not perfectly.
    const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const projectedY = ball.y + ball.vy * timeToLine;
    targetY = ball.y + (projectedY - ball.y) * PHYSICS.gkAnticipation;
    speed = PHYSICS.gkDiveSpeed;
  }
  movePlayerToward(player, keeperX, targetY, speed, dt);
}

/**
 * The closest outfield player to the ball presses it; the rest hold a
 * shifted formation and offer passing lanes.
 */
export function steerOutfield(player, world, dt) {
  const ball = world.ball;
  const team = world.players.filter((p) => p.teamId === player.teamId);
  const opponents = world.players.filter((p) => p.teamId !== player.teamId);
  // The human-controlled player is driven by input.js, never here; the
  // world loop skips that player, so this file never needs the check.
  const outfield = team.filter((p) => !p.isKeeper);
  let closest = outfield[0];
  for (const mate of outfield) {
    if (Math.hypot(mate.x - ball.x, mate.y - ball.y) < Math.hypot(closest.x - ball.x, closest.y - ball.y)) closest = mate;
  }
  const hasBall = ball.owner !== null && ball.owner.teamId === player.teamId;
  const anchor = anchorOf(player, world.tactic, ball.x);

  if (ball.owner === player) {
    // We carry the ball: dribble up-field toward a shooting spot in front
    // of the opposing goal, never onto the goal line itself, cutting to the
    // side when a defender closes in.
    const dir = attackDirection(player.teamId);
    const goalX = player.teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const goalY = PITCH.y + PITCH.height / 2;
    const spotX = goalX - dir * 130;
    let tx = spotX;
    let ty = player.y + (goalY - player.y) * 0.3;
    const foes = world.players.filter((p) => p.teamId !== player.teamId);
    let nearestFoe = null;
    let nearestDist = Infinity;
    for (const foe of foes) {
      const d = Math.hypot(foe.x - player.x, foe.y - player.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestFoe = foe;
      }
    }
    if (nearestFoe !== null && nearestDist < 100 && Math.abs(goalX - player.x) > 450) {
      const gx = tx - player.x;
      const gy = ty - player.y;
      const glen = Math.hypot(gx, gy) || 1;
      let px = -gy / glen;
      let py = gx / glen;
      const fx = nearestFoe.x - player.x;
      const fy = nearestFoe.y - player.y;
      if (px * fx + py * fy > 0) {
        px = -px;
        py = -py;
      }
      tx = player.x + (gx / glen) * 0.5 * 100 + px * 0.75 * 100;
      ty = player.y + (gy / glen) * 0.5 * 100 + py * 0.75 * 100;
    }
    // Sprint when there is open space ahead, like a winger breaking away.
    const sprinting = nearestFoe !== null && nearestDist > 70 && player.stamina > 1;
    if (sprinting) player.stamina = Math.max(0, player.stamina - PHYSICS.sprintDrainPerSecond * dt);
    const carrySpeed = sprinting ? PHYSICS.playerSpeed * PHYSICS.sprintMultiplier : PHYSICS.playerSpeed * 0.93;
    movePlayerToward(player, tx, ty, carrySpeed, dt);
    return;
  }
  if (player === closest && !hasBall) {
    // Press the carrier, or cut off a loose ball by running at where it
    // will be, not where it is — chasing a rolling ball from behind never
    // catches it. Close the gap fast from distance, contain up close.
    let targetX = ball.owner !== null ? ball.owner.x : ball.x + ball.vx * 0.4;
    let targetY = ball.owner !== null ? ball.owner.y : ball.y + ball.vy * 0.4;
    const gap = Math.hypot(targetX - player.x, targetY - player.y);
    const pressSpeed = gap > 80 ? PHYSICS.playerSpeed * 1.2 : PHYSICS.playerSpeed * 0.92;
    movePlayerToward(player, targetX, targetY, pressSpeed, dt);
    return;
  }
  if (hasBall && ball.owner !== player) {
    // Support run: push up-field into space ahead of the carrier.
    const dir = attackDirection(player.teamId);
    const laneY = anchor.y + (player.index % 2 === 0 ? -46 : 46);
    movePlayerToward(player, anchor.x + dir * 70, laneY, PHYSICS.playerSpeed * 0.9, dt);
    return;
  }
  // Hold shape, drifting toward the ball's side of the pitch.
  movePlayerToward(player, anchor.x, anchor.y, PHYSICS.playerSpeed * 0.8, dt);
}

/**
 * Pick the best pass target: the most open teammate up-field. A pass must
 * travel: mates closer than 90 px are not targets, so the ball is never
 * knocked sideways between two players standing next to each other.
 * Returns null when no mate offers a useful lane — then the carrier dribbles.
 */
export function choosePassTarget(passer, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  const dir = attackDirection(passer.teamId);
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    if (dist < 90) continue;
    const forward = (mate.x - passer.x) * dir;
    const openness = 120 - nearestOpponentDistance(mate, opponents);
    const score = forward * 1.2 + openness + (mate.index >= 3 ? 30 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function nearestOpponentDistance(player, opponents) {
  let min = Infinity;
  for (const opp of opponents) {
    min = Math.min(min, Math.hypot(opp.x - player.x, opp.y - player.y));
  }
  return min;
}

/**
 * Hold the shoot button to charge, then release: a shot only leaves on the
 * release, so the autopilot charges for about a third of a second and lets
 * go. Without the release the button stays held and no shot ever comes.
 */
function shootAction(world, dir) {
  world.autoShootTimer += 1;
  if (world.autoShootTimer >= 20) {
    world.autoShootTimer = 0;
    return { moveX: dir, moveY: 0, pass: false, shoot: false, sprint: false };
  }
  return { moveX: dir, moveY: 0, pass: false, shoot: true, sprint: false };
}

/**
 * Autopilot for the screenshot scenes and the AI team: it drives the
 * controlled player with the same verbs a human has (move, pass, shoot),
 * so a staged frame is a real game state, never a posed picture.
 */
export function autopilotAction(world, dt) {
  const controlled = world.controlled;
  if (controlled === null) return { moveX: 0, moveY: 0, pass: false, shoot: false, sprint: false };
  const ball = world.ball;
  const dir = attackDirection(controlled.teamId);
  const goalX = controlled.teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;

  if (ball.owner !== controlled) {
    // Press the ball — but only in our own half. Chasing into the
    // opponent's half leaves the defence exposed and strangles the game.
    world.autoShootTimer = 0;
    const dx = ball.x - controlled.x;
    const dy = ball.y - controlled.y;
    const len = Math.hypot(dx, dy) || 1;
    const dist = Math.hypot(dx, dy);
    const tackle = ball.owner !== null && ball.owner.teamId !== controlled.teamId && dist < 32;
    const inOwnHalf = ball.x < PITCH.x + PITCH.width / 2 || ball.owner === null;
    return { moveX: dx / len, moveY: dy / len, pass: false, shoot: false, sprint: inOwnHalf && dist > 40, tackle };
  }
  const distToGoal = Math.hypot(goalX - controlled.x, goalY - controlled.y);
  const mates = world.players.filter((p) => p.teamId === controlled.teamId && p !== controlled);
  const foes = world.players.filter((p) => p.teamId !== controlled.teamId);
  const nearestFoe = Math.min(...foes.map((f) => Math.hypot(f.x - controlled.x, f.y - controlled.y)));
  const nearestFoePlayer = foes.reduce((a, b) => (Math.hypot(a.x - controlled.x, a.y - controlled.y) < Math.hypot(b.x - controlled.x, b.y - controlled.y) ? a : b));
  if (distToGoal < 220) {
    // Close in: shoot even under pressure.
    return shootAction(world, dir);
  }
  if (distToGoal < 340 && nearestFoe > 35) {
    // In range with space: shoot at the far corner.
    return shootAction(world, dir);
  }
  if (nearestFoe < 45) {
    // A defender is about to tackle: pass to the most open mate.
    return { moveX: dir, moveY: 0, pass: true, shoot: false, sprint: false };
  }
  // Dribble up-field toward goal, sprinting when there is open space.
  // In midfield a closing defender is beaten with a cut to the side away
  // from him; in the final third the carrier commits and drives at goal.
  const gx = goalX - controlled.x;
  const gy = goalY - controlled.y;
  const glen = Math.hypot(gx, gy) || 1;
  let mx = gx / glen;
  let my = gy / glen;
  if (nearestFoe < 120 && distToGoal > 450) {
    const fx = nearestFoePlayer.x - controlled.x;
    const fy = nearestFoePlayer.y - controlled.y;
    let px = -my;
    let py = mx;
    if (px * fx + py * fy > 0) {
      px = -px;
      py = -py;
    }
    const blend = nearestFoe < 60 ? 0.6 : 0.4;
    mx = mx * (1 - blend) + px * blend;
    my = my * (1 - blend) + py * blend;
    const mlen = Math.hypot(mx, my) || 1;
    mx /= mlen;
    my /= mlen;
  }
  return { moveX: mx, moveY: my, pass: false, shoot: false, sprint: nearestFoe > 70 };
}
