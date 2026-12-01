// Input for Emberkeeper: held keys, fresh presses and the pointer.
//
// The keeper answers in the same frame it is told to move, so input is
// polled, never queued: `axis()` reads the keys held right now, and
// `pressed` collects the keys that went down since the game last looked
// (used for Enter-to-start and R-to-restart, where a held key must not
// retrigger).

const TRACKED = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'Enter', 'KeyR', 'KeyP',
]);

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.pointer = { x: -1, y: -1, down: false, active: false };

    window.addEventListener('keydown', (event) => {
      if (!TRACKED.has(event.code)) return;
      event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    window.addEventListener('blur', () => this.held.clear());

    const toGame = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * (canvas.width / rect.width),
        y: (event.clientY - rect.top) * (canvas.height / rect.height),
      };
    };
    canvas.addEventListener('pointermove', (event) => {
      const p = toGame(event);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.active = true;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const p = toGame(event);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.down = true;
      this.pointer.active = true;
      this.pressed.add('Pointer');
    });
    window.addEventListener('pointerup', () => {
      this.pointer.down = false;
    });
  }

  // Steering from the keys: -1, 0 or 1 on each axis, diagonals normalised
  // by the caller. The pointer wins when it is inside the arena and no
  // key is held, which `wantsPointer` reports.
  axis() {
    let x = 0;
    let y = 0;
    if (this.held.has('ArrowLeft') || this.held.has('KeyA')) x -= 1;
    if (this.held.has('ArrowRight') || this.held.has('KeyD')) x += 1;
    if (this.held.has('ArrowUp') || this.held.has('KeyW')) y -= 1;
    if (this.held.has('ArrowDown') || this.held.has('KeyS')) y += 1;
    return { x, y };
  }

  get keysActive() {
    const a = this.axis();
    return a.x !== 0 || a.y !== 0;
  }

  // True once per physical press; reading it consumes it.
  take(code) {
    const had = this.pressed.has(code);
    this.pressed.delete(code);
    return had;
  }

  takeAny() {
    const had = this.pressed.size > 0;
    this.pressed.clear();
    return had;
  }
}
