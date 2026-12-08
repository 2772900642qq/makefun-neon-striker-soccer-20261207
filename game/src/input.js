// Keyboard and mouse input, mapped into the fixed 1280x720 view.
import { VIEW } from './config.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: VIEW.w / 2, y: VIEW.h / 2, down: false, clicked: false };
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => this.place(e, canvas));
    canvas.addEventListener('pointerdown', (e) => {
      this.place(e, canvas);
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    addEventListener('pointerup', () => { this.mouse.down = false; });
  }
  place(e, canvas) {
    const r = canvas.getBoundingClientRect();
    this.mouse.x = (e.clientX - r.left) * VIEW.w / r.width;
    this.mouse.y = (e.clientY - r.top) * VIEW.h / r.height;
  }
  axis() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const m = Math.hypot(x, y) || 1;
    return { x: x / m, y: y / m, active: x !== 0 || y !== 0 };
  }
  take(key) {
    if (!this.pressed.has(key)) return false;
    this.pressed.delete(key);
    return true;
  }
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
