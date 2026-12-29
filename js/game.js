"use strict";

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.input = new InputHandler();
    this.phase = CONFIG.PHASES.TITLE;
    this.currentLevelIndex = 0;
    this.elapsedTime = 0;
    this.lastTimestamp = 0;
    this.rafId = null;

    this.galleon = new Galleon(CONFIG.WIDTH / 2, CONFIG.HEIGHT * 0.68);
  }

  start() {
    this.lastTimestamp = performance.now();
    const loop = (timestamp) => {
      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.lastTimestamp = timestamp;

      this.update(dt);
      this.render();
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
  }

  update(dt) {
    this.elapsedTime += dt;
    if (this.phase === CONFIG.PHASES.TITLE) {
      this.galleon.update(dt);
    }
  }

  render() {
    const ctx = this.ctx;
    const { WIDTH, HEIGHT, COLORS } = CONFIG;

    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // Background sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.72);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT * 0.72);

    // Subtle solenoid field arcs in the background
    ctx.save();
    ctx.strokeStyle = "rgba(75, 225, 236, 0.14)";
    ctx.lineWidth = 2;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(
        WIDTH / 2,
        HEIGHT * 0.42,
        140 + r * 68 + Math.sin(this.elapsedTime + r) * 6,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();

    // Water gradient
    const waterY = HEIGHT * 0.72;
    const water = ctx.createLinearGradient(0, waterY, 0, HEIGHT);
    water.addColorStop(0, COLORS.waterTop);
    water.addColorStop(1, COLORS.waterBottom);
    ctx.fillStyle = water;
    ctx.fillRect(0, waterY, WIDTH, HEIGHT - waterY);

    // Gentle wave line
    ctx.strokeStyle = "rgba(75, 225, 236, 0.32)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 24) {
      const y = waterY + Math.sin(x * 0.015 + this.elapsedTime * 1.8) * 4;
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Title galleon silhouette
    this.galleon.draw(ctx);

    // Title only
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 60px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
    ctx.shadowColor = COLORS.titleGlow;
    ctx.shadowBlur = 22;
    ctx.fillStyle = COLORS.title;
    ctx.fillText(CONFIG.TITLE, WIDTH / 2, HEIGHT * 0.34);
    ctx.restore();
  }
}
