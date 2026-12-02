// Keyboard and mouse input, in one place. The game reads a plain state
// object each frame; nothing else touches the DOM events.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    // Keys pressed since the last frame was consumed. A quick tap lands
    // between two animation frames, so level checks alone would miss it.
    this.justPressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mouseClicked = false;
    this.clickX = 0;
    this.clickY = 0;
    this._canvas = canvas;
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      const name = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!e.repeat) this.justPressed.add(name);
      this.keys.add(name);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    };
    this._onMouseMove = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.mouseDown = true;
      this.mouseClicked = true;
      this.clickX = this.mouseX;
      this.clickY = this.mouseY;
    };
    this._onMouseUp = () => {
      this.mouseDown = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  held(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // True if the key was pressed since the last frame consumed presses.
  // Menu actions use this so a quick tap is never lost between frames.
  wasPressed(...names) {
    return names.some((n) => this.justPressed.has(n));
  }

  // Call once per frame, after the frame has read its presses.
  endFrame() {
    this.justPressed.clear();
  }

  // True once for the frame after a mouse press; the race loop clears it.
  // Clicks also clear on read, so a single press never fires twice.
  consumeClick() {
    if (!this.mouseClicked) return null;
    this.mouseClicked = false;
    return { x: this.clickX, y: this.clickY };
  }

  // True while the named key is held, for menu shortcuts (Enter, R, M, 1-3).
  pressed(name) {
    return this.keys.has(name);
  }

  // Steering and throttle for the player's car. Keyboard first: arrows or
  // WASD. If the mouse is held down, the mouse drives instead — steer toward
  // the cursor's side of the screen and hold to accelerate.
  driving() {
    let steer = 0;
    if (this.held('ArrowLeft', 'a')) steer -= 1;
    if (this.held('ArrowRight', 'd')) steer += 1;
    let throttle = this.held('ArrowUp', 'w') ? 1 : 0;
    let brake = this.held('ArrowDown', 's') ? 1 : 0;
    if (this.mouseDown) {
      const dx = (this.mouseX - 640) / 320;
      steer = Math.max(-1, Math.min(1, dx));
      throttle = 1;
    }
    return { steer, throttle, brake };
  }
}
