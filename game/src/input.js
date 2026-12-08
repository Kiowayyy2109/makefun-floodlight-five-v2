// Floodlight Five — keyboard and mouse state.
// One job: turn DOM events into a plain state object the match reads.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 640, y: 400, down: false };
    this.anyKey = false;

    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.anyKey = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    };
    canvas.addEventListener('mousemove', toLocal);
    canvas.addEventListener('mousedown', (e) => { toLocal(e); this.mouse.down = true; this.anyKey = true; });
    addEventListener('mouseup', () => { this.mouse.down = false; });
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // Movement axis from WASD or arrows, normalised.
  axis() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y -= 1;
    if (this.down('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  get sprint() { return this.down('ShiftLeft', 'ShiftRight', 'KeyL'); }
  get pass() { return this.down('KeyJ', 'KeyZ'); }
  get shoot() { return this.down('KeyK', 'KeyX', 'Space'); }
  get start() { return this.down('Enter', 'Space'); }
  get pause() { return this.down('KeyP'); }
  get restart() { return this.down('KeyR'); }
}
