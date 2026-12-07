// Derbi Senja — ball and player physics.
// One job: move the ball and the players, resolve contact, and report goals.
// No match rules live here; world.js decides what a goal means.

import { PITCH, PHYSICS } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    owner: null,
    lastTouch: null,
    passProtection: 0,
    passTeam: null,
  };
}

export function makePlayer(teamId, index, name, x, y) {
  return {
    teamId,
    index,
    name,
    number: index + 1,
    x,
    y,
    vx: 0,
    vy: 0,
    dirX: teamId === 'home' ? 1 : -1,
    dirY: 0,
    stamina: 100,
    tackleCooldown: 0,
    isKeeper: index === 0,
  };
}

export function clampToPitch(entity, radius) {
  entity.x = Math.min(PITCH.x + PITCH.width - radius, Math.max(PITCH.x + radius, entity.x));
  entity.y = Math.min(PITCH.y + PITCH.height - radius, Math.max(PITCH.y + radius, entity.y));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Move a player toward a target point at a given speed, keeping inside the
 * pitch. Returns true when the target is reached within a small margin.
 */
export function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx = 0;
    player.vy = 0;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  if (dist > 8) {
    player.dirX = dx / dist;
    player.dirY = dy / dist;
  }
  clampToPitch(player, PHYSICS.playerRadius);
  return false;
}

/** Apply friction and move the ball one step. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(PHYSICS.ballFriction, dt * 60);
  ball.vy *= Math.pow(PHYSICS.ballFriction, dt * 60);
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
}

/**
 * A free ball that rolls into a player is trapped: the nearest player of the
 * chasing team takes control of it. Returns the new owner or null.
 * While `protectedTeam` is set (just after that team's pass), only its
 * players may trap the ball, so a pass is not stolen at the passer's feet.
 */
export function trapBall(ball, players, protectedTeam = null) {
  if (ball.owner !== null) return null;
  let best = null;
  let bestDist = PHYSICS.playerRadius + PHYSICS.ballRadius + 8;
  for (const player of players) {
    if (protectedTeam !== null && player.teamId !== protectedTeam) continue;
    // The kicker cannot trap his own pass or shot straight back.
    if (protectedTeam !== null && ball.lastTouch !== null && player === ball.lastTouch) continue;
    const d = distance(ball.x, ball.y, player.x, player.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best !== null) {
    ball.owner = best;
    ball.lastTouch = best;
    ball.vx = 0;
    ball.vy = 0;
  }
  return best;
}

/** Keep a dribbled ball glued just ahead of its owner, inside the pitch. */
export function carryBall(ball) {
  if (ball.owner === null) return;
  const owner = ball.owner;
  ball.x = owner.x + owner.dirX * PHYSICS.dribbleOffset;
  ball.y = owner.y + owner.dirY * PHYSICS.dribbleOffset;
  // A carried ball never crosses the goal line: nobody walks it in.
  ball.x = Math.min(PITCH.x + PITCH.width - PHYSICS.ballRadius, Math.max(PITCH.x + PHYSICS.ballRadius, ball.x));
  ball.y = Math.min(PITCH.y + PITCH.height - PHYSICS.ballRadius, Math.max(PITCH.y + PHYSICS.ballRadius, ball.y));
  ball.vx = owner.vx;
  ball.vy = owner.vy;
}

/** Kick the ball free in a direction at a speed. */
export function kickBall(ball, dirX, dirY, speed) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.owner = null;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
}

/** Goal mouth test: which goal, if any, the ball has fully crossed. */
export function goalScored(ball) {
  const top = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const bottom = top + PITCH.goalWidth;
  if (ball.y < top || ball.y > bottom) return null;
  if (ball.x < PITCH.x - 4) return 'away';
  if (ball.x > PITCH.x + PITCH.width + 4) return 'home';
  return null;
}

/**
 * Bounce the ball off the touchlines and the goal frame, but let it through
 * the goal mouth. Returns true when the ball hit a post or the frame.
 */
export function bounceBall(ball) {
  const top = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const bottom = top + PITCH.goalWidth;
  const inMouth = ball.y > top && ball.y < bottom;
  let hitPost = false;
  if (!inMouth) {
    if (ball.x < PITCH.x + PHYSICS.ballRadius) {
      ball.x = PITCH.x + PHYSICS.ballRadius;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x > PITCH.x + PITCH.width - PHYSICS.ballRadius) {
      ball.x = PITCH.x + PITCH.width - PHYSICS.ballRadius;
      ball.vx = -Math.abs(ball.vx);
    }
  }
  if (ball.y < PITCH.y + PHYSICS.ballRadius) {
    ball.y = PITCH.y + PHYSICS.ballRadius;
    ball.vy = Math.abs(ball.vy);
  }
  if (ball.y > PITCH.y + PITCH.height - PHYSICS.ballRadius) {
    ball.y = PITCH.y + PITCH.height - PHYSICS.ballRadius;
    ball.vy = -Math.abs(ball.vy);
  }
  // Posts: the ball clips the frame at the mouth corners.
  for (const postY of [top, bottom]) {
    for (const postX of [PITCH.x, PITCH.x + PITCH.width]) {
      if (distance(ball.x, ball.y, postX, postY) < PHYSICS.ballRadius + 4) {
        hitPost = true;
        const dx = ball.x - postX;
        const dy = ball.y - postY;
        const len = Math.hypot(dx, dy) || 1;
        const speed = Math.hypot(ball.vx, ball.vy);
        ball.vx = (dx / len) * speed;
        ball.vy = (dy / len) * speed;
        ball.x = postX + (dx / len) * (PHYSICS.ballRadius + 5);
        ball.y = postY + (dy / len) * (PHYSICS.ballRadius + 5);
      }
    }
  }
  return hitPost;
}

/** Push two overlapping players apart so they never stack. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PHYSICS.playerRadius * 2 - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        clampToPitch(a, PHYSICS.playerRadius);
        clampToPitch(b, PHYSICS.playerRadius);
      }
    }
  }
}
