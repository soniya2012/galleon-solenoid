"use strict";

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.input = new InputHandler();
    this.state = CONFIG.STATES.MENU;
    this.currentLevelIndex = 0;
    this.elapsedTime = 0;
    this.playTime = 0;
    this.lastDt = 0;
    this.lastTimestamp = 0;
    this.rafId = null;

    this.galleon = new Galleon(CONFIG.WIDTH / 2, CONFIG.HEIGHT * 0.68);
  }

  start() {
    this.lastTimestamp = performance.now();
    const loop = (timestamp) => {
      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);
      this.lastTimestamp = timestamp;
      this.lastDt = dt;

      this.handleStateInput();
      this.update(dt);
      this.render();
      this.input.clearPressed();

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

  setState(nextState) {
    this.state = nextState;
  }

  startGame() {
    this.currentLevelIndex = 0;
    this.playTime = 0;
    this.setState(CONFIG.STATES.PLAYING);
  }

  togglePause() {
    if (this.state === CONFIG.STATES.PLAYING) {
      this.setState(CONFIG.STATES.PAUSED);
    } else if (this.state === CONFIG.STATES.PAUSED) {
      this.setState(CONFIG.STATES.PLAYING);
    }
  }

  handleStateInput() {
    const enterPressed =
      this.input.wasPressed("Enter") || this.input.wasPressed("NumpadEnter");
    const pausePressed = this.input.wasPressed("KeyP");

    if (enterPressed) {
      if (
        this.state === CONFIG.STATES.MENU ||
        this.state === CONFIG.STATES.WIN ||
        this.state === CONFIG.STATES.LOSE
      ) {
        this.startGame();
      }
    }

    if (pausePressed) {
      this.togglePause();
    }
  }

  update(dt) {
    if (this.state === CONFIG.STATES.PAUSED) {
      return;
    }

    this.elapsedTime += dt;
    this.galleon.update(dt);

    if (this.state === CONFIG.STATES.PLAYING) {
      this.playTime += dt;
    }
  }

  renderBackground(ctx) {
    const { WIDTH, HEIGHT, COLORS } = CONFIG;

    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.72);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT * 0.72);

    // Subtle solenoid field arcs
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

    this.galleon.draw(ctx);
  }

  renderOverlay(ctx, heading, headingColor, subtext) {
    const { WIDTH, HEIGHT, COLORS } = CONFIG;

    ctx.save();
    ctx.fillStyle = COLORS.overlay;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 56px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = headingColor;
    ctx.fillText(heading, WIDTH / 2, HEIGHT * 0.4);

    if (subtext) {
      ctx.font = "500 22px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.text;
      ctx.fillText(subtext, WIDTH / 2, HEIGHT * 0.52);
    }
    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    const { WIDTH, HEIGHT, COLORS, STATES } = CONFIG;

    this.renderBackground(ctx);

    if (this.state === STATES.MENU) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "700 60px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.shadowColor = COLORS.titleGlow;
      ctx.shadowBlur = 22;
      ctx.fillStyle = COLORS.title;
      ctx.fillText(CONFIG.TITLE, WIDTH / 2, HEIGHT * 0.34);

      ctx.shadowBlur = 0;
      ctx.font = "500 22px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.text;
      ctx.fillText("Press ENTER to Start", WIDTH / 2, HEIGHT * 0.46);
      ctx.restore();
      return;
    }

    if (this.state === STATES.PLAYING) {
      const level = getLevel(this.currentLevelIndex);
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = "600 18px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.text;
      ctx.fillText(
        `LEVEL ${level.id}/${CONFIG.MAX_LEVELS}: ${level.name}`,
        20,
        18
      );

      ctx.textAlign = "right";
      ctx.fillStyle = COLORS.muted;
      ctx.fillText("P: Pause", WIDTH - 20, 18);
      ctx.restore();
      return;
    }

    if (this.state === STATES.PAUSED) {
      this.renderOverlay(ctx, "PAUSED", COLORS.title, "Press P to Resume");
      return;
    }

    if (this.state === STATES.WIN) {
      this.renderOverlay(ctx, "YOU WIN", COLORS.win, "Press ENTER to Play Again");
      return;
    }

    if (this.state === STATES.LOSE) {
      this.renderOverlay(ctx, "GAME OVER", COLORS.lose, "Press ENTER to Retry");
    }
  }
}
