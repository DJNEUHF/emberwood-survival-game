// input.js — keyboard + mouse state. The game reads this, never DOM events
// directly, so playtests and screenshot scenes can drive the same input.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0, mouseY: 0, // screen (canvas CSS) pixels
    mouseDown: false,
    clicked: false, // set on mousedown, consumed by the game loop each frame
    clickX: 0, clickY: 0,
    wheel: 0,
  };

  const updateMouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  };

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', updateMouse);
  canvas.addEventListener('mousedown', (e) => {
    updateMouse(e);
    input.mouseDown = true;
    input.clicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { input.wheel += e.deltaY; e.preventDefault(); }, { passive: false });

  return input;
}

/** WASD / arrow-key movement vector, normalised. */
export function moveVector(input) {
  let x = 0, y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

/** True on the frame a key was first pressed (the game clears `pressed` each frame). */
export function createKeyPressTracker(input) {
  const seen = new Set();
  return {
    pressed(code) {
      const down = input.keys.has(code);
      const was = seen.has(code);
      if (down) seen.add(code); else seen.delete(code);
      return down && !was;
    },
  };
}
