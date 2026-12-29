"use strict";

class InputHandler {
  constructor(canvas) {
    this.canvas = canvas || null;
    this.keys = new Set();
    this.justPressed = new Set();
    this.clicks = [];

    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onBlur = this.reset.bind(this);

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);

    if (this.canvas) {
      this.canvas.addEventListener("pointerdown", this.onPointerDown);
    }
  }

  handleKeyDown(event) {
    if (!event.repeat && !this.keys.has(event.code)) {
      this.justPressed.add(event.code);
    }
    this.keys.add(event.code);
  }

  handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  handlePointerDown(event) {
    if (!this.canvas || event.button !== 0) {
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    this.clicks.push({
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    });
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  consumeClicks() {
    if (this.clicks.length === 0) {
      return [];
    }
    const pending = this.clicks.slice();
    this.clicks.length = 0;
    return pending;
  }

  clearPressed() {
    this.justPressed.clear();
    this.clicks.length = 0;
  }

  reset() {
    this.keys.clear();
    this.justPressed.clear();
    this.clicks.length = 0;
  }

  destroy() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    if (this.canvas) {
      this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    }
    this.reset();
  }
}
