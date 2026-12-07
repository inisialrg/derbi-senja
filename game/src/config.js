// Derbi Senja — tuning and layout constants for the whole match.
// One job: every number the game balances on lives here, so the pitch,
// the teams, the clock and the physics can be read (and tuned) in one place.

export const CANVAS = { width: 1280, height: 720 };

// The pitch sits inside the stands; the HUD bar lives above it.
export const PITCH = {
  x: 48,
  y: 96,
  width: 1184,
  height: 560,
  stripeCount: 12,
  goalDepth: 26,
  goalWidth: 170,
  boxWidth: 150,
  boxHeight: 300,
  spotDistance: 96,
};

// A half lasts 90 real seconds; the clock shows 45 game-minutes per half,
// so one real second is half a game-minute.
export const MATCH = {
  halfRealSeconds: 90,
  gameMinutesPerHalf: 45,
  goalCelebrationSeconds: 3.5,
  halftimeSeconds: 6,
  kickoffCountdownSeconds: 1.2,
};

export const PHYSICS = {
  ballFriction: 0.985,
  ballMaxSpeed: 620,
  ballRadius: 7,
  playerRadius: 13,
  playerSpeed: 205,
  sprintMultiplier: 1.45,
  sprintDrainPerSecond: 34,
  staminaRegenPerSecond: 16,
  dribbleOffset: 20,
  passSpeed: 430,
  shootSpeed: 690,
  shootChargeSeconds: 0.6,
  tackleRadius: 26,
  tackleCooldownSeconds: 2,
  gkDiveSpeed: 110,
  gkAnticipation: 0.05,
  gkReach: 34,
};

// Original clubs for this game only — no real club names, kits or badges.
export const TEAMS = {
  home: {
    id: 'home',
    name: 'MERAH SENJA',
    short: 'MSJ',
    shirt: '#e5484d',
    shirtDark: '#a92e33',
    shorts: '#f5f0e6',
    socks: '#e5484d',
    number: '#ffffff',
    attacksRight: true,
  },
  away: {
    id: 'away',
    name: 'BIRU MALAM',
    short: 'BLM',
    shirt: '#3a7bd5',
    shirtDark: '#2456a6',
    shorts: '#101828',
    socks: '#3a7bd5',
    number: '#ffffff',
    attacksRight: false,
  },
};

// Formation anchors, as fractions of the pitch (x across, y down).
// Five-a-side: one keeper, two defenders, two forwards.
export const FORMATIONS = {
  balanced: {
    home: [
      { x: 0.06, y: 0.5 },
      { x: 0.28, y: 0.26 },
      { x: 0.28, y: 0.74 },
      { x: 0.55, y: 0.32 },
      { x: 0.55, y: 0.68 },
    ],
    away: [
      { x: 0.94, y: 0.5 },
      { x: 0.72, y: 0.26 },
      { x: 0.72, y: 0.74 },
      { x: 0.45, y: 0.32 },
      { x: 0.45, y: 0.68 },
    ],
  },
  attack: {
    home: [
      { x: 0.06, y: 0.5 },
      { x: 0.32, y: 0.3 },
      { x: 0.32, y: 0.7 },
      { x: 0.62, y: 0.28 },
      { x: 0.62, y: 0.72 },
    ],
    away: [
      { x: 0.94, y: 0.5 },
      { x: 0.68, y: 0.3 },
      { x: 0.68, y: 0.7 },
      { x: 0.38, y: 0.28 },
      { x: 0.38, y: 0.72 },
    ],
  },
  defend: {
    home: [
      { x: 0.06, y: 0.5 },
      { x: 0.2, y: 0.24 },
      { x: 0.2, y: 0.76 },
      { x: 0.42, y: 0.34 },
      { x: 0.42, y: 0.66 },
    ],
    away: [
      { x: 0.94, y: 0.5 },
      { x: 0.8, y: 0.24 },
      { x: 0.8, y: 0.76 },
      { x: 0.58, y: 0.34 },
      { x: 0.58, y: 0.66 },
    ],
  },
};

// Fictional player names, invented for this game.
export const SQUADS = {
  home: ['Arka', 'Bima', 'Cakra', 'Damar', 'Elang'],
  away: ['Fajar', 'Gilang', 'Hendra', 'Irfan', 'Jaka'],
};

export const TACTICS = ['Seimbang', 'Menyerang', 'Bertahan'];
