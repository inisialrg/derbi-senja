// Derbi Senja — everything the player sees.
// One job: draw the stadium, the pitch, the players, the ball and every
// screen (title, kick-off, goal, half-time, full-time) on one canvas.

import { CANVAS, PITCH, PHYSICS, TEAMS } from './config.js';
import { PHASE_TITLE, PHASE_KICKOFF, PHASE_GOAL, PHASE_HALFTIME, PHASE_FULLTIME, clockText, possessionPercent } from './world.js';
import { makeRng, range } from './random.js';

const crowd = [];
{
  const rng = makeRng(7);
  for (let i = 0; i < 900; i += 1) {
    crowd.push({
      x: range(rng, 8, CANVAS.width - 8),
      y: range(rng, 4, CANVAS.height - 4),
      color: ['#f2c14e', '#e5484d', '#3a7bd5', '#f5f0e6', '#7ec850', '#ff8c42'][Math.floor(rng() * 6)],
      size: range(rng, 2, 4.5),
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx) {
  ctx.fillStyle = '#0d2818';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  for (const dot of crowd) {
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(dot.x, dot.y, dot.size, dot.size);
  }
  ctx.globalAlpha = 1;
  // Advertising boards around the pitch.
  ctx.fillStyle = '#12233d';
  ctx.fillRect(PITCH.x - 14, PITCH.y - 14, PITCH.width + 28, 10);
  ctx.fillRect(PITCH.x - 14, PITCH.y + PITCH.height + 4, PITCH.width + 28, 10);
  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DERBI SENJA  •  STADION SENJA  •  MAKE.FUN', PITCH.x + PITCH.width / 2, PITCH.y - 6);
}

function drawPitch(ctx) {
  const stripeW = PITCH.width / PITCH.stripeCount;
  for (let i = 0; i < PITCH.stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3d';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and spots, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.width - PITCH.boxWidth;
    ctx.strokeRect(bx, PITCH.y + (PITCH.height - PITCH.boxHeight) / 2, PITCH.boxWidth, PITCH.boxHeight);
    const spotX = side === 0 ? PITCH.x + PITCH.spotDistance : PITCH.x + PITCH.width - PITCH.spotDistance;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.y + PITCH.height / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawGoal(ctx, 'home');
  drawGoal(ctx, 'away');
}

function drawGoal(ctx, side) {
  const top = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const gx = side === 'home' ? PITCH.x - PITCH.goalDepth : PITCH.x + PITCH.width;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(gx, side === 'home' ? PITCH.x : PITCH.x + PITCH.width), top, PITCH.goalDepth, PITCH.goalWidth);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(Math.min(gx, side === 'home' ? PITCH.x : PITCH.x + PITCH.width), top, PITCH.goalDepth, PITCH.goalWidth);
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let y = top + 12; y < top + PITCH.goalWidth; y += 12) {
    ctx.beginPath();
    ctx.moveTo(Math.min(gx, side === 'home' ? PITCH.x : PITCH.x + PITCH.width), y);
    ctx.lineTo(Math.min(gx, side === 'home' ? PITCH.x : PITCH.x + PITCH.width) + PITCH.goalDepth, y);
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, isControlled, world) {
  const team = TEAMS[player.teamId];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 9, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PHYSICS.playerRadius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PHYSICS.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.dirX * (PHYSICS.playerRadius + 4), player.y + player.dirY * (PHYSICS.playerRadius + 4));
  ctx.stroke();
  // Number.
  ctx.fillStyle = team.number;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Name under the controlled player, stamina bar above.
  if (isControlled) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(player.name, player.x, player.y + PHYSICS.playerRadius + 13);
    const barW = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(player.x - barW / 2, player.y - PHYSICS.playerRadius - 14, barW, 5);
    ctx.fillStyle = player.stamina > 30 ? '#69db7c' : '#ffa94d';
    ctx.fillRect(player.x - barW / 2, player.y - PHYSICS.playerRadius - 14, barW * (player.stamina / 100), 5);
  }
  // Keeper gloves: a lighter ring.
  if (player.isKeeper) {
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PHYSICS.playerRadius - 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + 5, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, PHYSICS.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#868e96';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#212529';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world) {
  // Top bar.
  ctx.fillStyle = '#101828';
  ctx.fillRect(0, 0, CANVAS.width, 88);
  ctx.fillStyle = '#1d2939';
  ctx.fillRect(0, 88, CANVAS.width, 4);
  // Home side.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillRect(24, 22, 14, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(TEAMS.home.name, 48, 36);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#98a2b3';
  ctx.fillText(`Tembakan ${world.stats.shots.home}  •  Tepat sasaran ${world.stats.onTarget.home}`, 48, 62);
  ctx.font = 'bold 44px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(String(world.score.home), 330, 46);
  // Clock in the middle.
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(clockText(world), CANVAS.width / 2, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(world.half === 1 ? 'BABAK 1' : 'BABAK 2', CANVAS.width / 2, 58);
  ctx.fillStyle = '#98a2b3';
  ctx.font = '12px sans-serif';
  ctx.fillText(`Taktik: ${world.tactic}  •  Penguasaan ${possessionPercent(world)}%`, CANVAS.width / 2, 76);
  // Away side.
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillRect(CANVAS.width - 38, 22, 14, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(TEAMS.away.name, CANVAS.width - 48, 36);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#98a2b3';
  ctx.fillText(`Tembakan ${world.stats.shots.away}  •  Tepat sasaran ${world.stats.onTarget.away}`, CANVAS.width - 48, 62);
  ctx.font = 'bold 44px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(String(world.score.away), CANVAS.width - 330, 46);
}

function drawBottomBar(ctx, world) {
  ctx.fillStyle = '#101828';
  ctx.fillRect(0, CANVAS.height - 56, CANVAS.width, 56);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const latest = world.events[0];
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('▶', 20, CANVAS.height - 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px sans-serif';
  ctx.fillText(latest !== undefined ? `${String(latest.minute).padStart(2, '0')}'  ${latest.text}` : 'Selamat datang di Derbi Senja.', 44, CANVAS.height - 28);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#98a2b3';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD/←↑→↓ gerak  •  X umpan  •  tahan Z tembak  •  Shift sprint  •  T taktik  •  M bisu', CANVAS.width - 20, CANVAS.height - 28);
  // Shoot power bar.
  if (world.shootCharging) {
    const barW = 220;
    const bx = CANVAS.width / 2 - barW / 2;
    const by = CANVAS.height - 96;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, bx - 8, by - 8, barW + 16, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#343a40';
    ctx.fillRect(bx, by, barW, 10);
    ctx.fillStyle = world.shootCharge > 0.6 ? '#e5484d' : '#ffd43b';
    ctx.fillRect(bx, by, barW * world.shootCharge, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TEMBAKAN', CANVAS.width / 2, by + 22);
  }
  // Transient message (tactic change).
  if (world.messageTime > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, CANVAS.width / 2, CANVAS.height - 76);
  }
}

function overlay(ctx, title, subtitle, hint) {
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(title, CANVAS.width / 2, CANVAS.height / 2 - 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText(subtitle, CANVAS.width / 2, CANVAS.height / 2 - 10);
  ctx.fillStyle = '#d0d5dd';
  ctx.font = '16px sans-serif';
  ctx.fillText(hint, CANVAS.width / 2, CANVAS.height / 2 + 40);
}

export function render(ctx, world) {
  drawStands(ctx);
  drawPitch(ctx);
  const ball = world.ball;
  const players = [...world.players].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, player, player === world.controlled && world.phase !== PHASE_TITLE, world);
  drawBall(ctx, ball);
  drawHud(ctx, world);
  drawBottomBar(ctx, world);

  if (world.phase === PHASE_TITLE) {
    overlay(ctx, 'DERBI SENJA', 'Merah Senja vs Biru Malam — 5 lawan 5, dua babak, satu derbi.', 'Tekan ENTER untuk kick-off  •  WASD gerak, X umpan, tahan Z tembak, Shift sprint');
  } else if (world.phase === PHASE_KICKOFF) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(world.half === 1 ? 'KICK-OFF!' : 'BABAK KEDUA!', CANVAS.width / 2, CANVAS.height / 2 - 40);
  } else if (world.phase === PHASE_GOAL && world.lastGoal !== null) {
    overlay(ctx, 'GOOOL!', `${TEAMS[world.lastGoal.team].name} — ${world.lastGoal.scorer} ${clockText(world)}`, `${TEAMS.home.name} ${world.score.home} - ${world.score.away} ${TEAMS.away.name}`);
  } else if (world.phase === PHASE_HALFTIME) {
    overlay(ctx, 'TURUN MINUM', `${TEAMS.home.name} ${world.score.home} - ${world.score.away} ${TEAMS.away.name}`, 'Babak kedua segera dimulai…');
  } else if (world.phase === PHASE_FULLTIME) {
    const winner = world.score.home > world.score.away ? TEAMS.home.name : world.score.away > world.score.home ? TEAMS.away.name : null;
    overlay(
      ctx,
      'PELUIT PANJANG',
      winner === null
        ? `Imbang ${world.score.home}-${world.score.away} — derbi berakhir tanpa pemenang.`
        : `${winner} menang ${world.score.home}-${world.score.away}!`,
      'Tekan R untuk main lagi  •  Tembakan, penyelamatan, dan penguasaan ada di papan atas',
    );
  }
}
