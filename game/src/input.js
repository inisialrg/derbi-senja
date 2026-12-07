// Derbi Senja — keyboard and mouse.
// One job: turn key presses and clicks into the verbs world.js understands
// (move, pass, shoot, sprint, tackle, tactic, mute, start, restart).

export function createInput() {
  return {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false,
    shootHeld: false,
    tacklePressed: false,
    mousePass: null,
    startPressed: false,
    restartPressed: false,
    tacticPressed: false,
    mutePressed: false,
  };
}

const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pass: ['KeyX', 'Space'],
  shoot: ['KeyZ', 'Enter'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  tackle: ['KeyC'],
  tactic: ['KeyT'],
  mute: ['KeyM'],
  start: ['Enter'],
  restart: ['KeyR'],
};

export function attachInput(input, canvas) {
  const held = new Set();

  function refreshMove() {
    input.moveX = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    input.moveY = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (KEYS.shoot.includes(event.code)) input.shootHeld = true;
      return;
    }
    for (const [name, codes] of Object.entries(KEYS)) {
      if (!codes.includes(event.code)) continue;
      if (name === 'pass') input.passPressed = true;
      else if (name === 'shoot') input.shootHeld = true;
      else if (name === 'sprint') input.sprint = true;
      else if (name === 'tackle') input.tacklePressed = true;
      else if (name === 'tactic') input.tacticPressed = true;
      else if (name === 'mute') input.mutePressed = true;
      else if (name === 'start') input.startPressed = true;
      else if (name === 'restart') input.restartPressed = true;
      else held.add(name);
    }
    refreshMove();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    for (const [name, codes] of Object.entries(KEYS)) {
      if (!codes.includes(event.code)) continue;
      if (name === 'shoot') input.shootHeld = false;
      else if (name === 'sprint') input.sprint = false;
      else held.delete(name);
    }
    refreshMove();
  });

  // Click on the pitch: pass toward that spot when we own the ball.
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.mousePass = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  });
}

/** Clear the one-shot verbs after a step has consumed them. */
export function clearEdgeInput(input) {
  input.passPressed = false;
  input.tacklePressed = false;
  input.startPressed = false;
  input.restartPressed = false;
  input.tacticPressed = false;
  input.mutePressed = false;
}
