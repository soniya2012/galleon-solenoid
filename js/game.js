"use strict";

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.input = new InputHandler(canvas);
    this.state = CONFIG.STATES.MENU;
    this.currentLevelIndex = 0;
    this.elapsedTime = 0;
    this.playTime = 0;
    this.lastDt = 0;
    this.lastTimestamp = 0;
    this.rafId = null;

    this.galleon = new Galleon(CONFIG.WIDTH / 2, CONFIG.HEIGHT * 0.62);
    this.levers = this.createLevers(6);
  }

  createLevers(count) {
    const levers = [];
    const leverWidth = 92;
    const leverHeight = 76;
    const gap = 22;
    const totalWidth = count * leverWidth + (count - 1) * gap;
    const startX = (CONFIG.WIDTH - totalWidth) / 2;
    const y = CONFIG.HEIGHT - leverHeight - 26;

    for (let i = 0; i < count; i++) {
      levers.push({
        id: i + 1,
        x: startX + i * (leverWidth + gap),
        y,
        width: leverWidth,
        height: leverHeight,
        active: false
      });
    }
    return levers;
  }

  resetLevers() {
    for (let i = 0; i < this.levers.length; i++) {
      this.levers[i].active = false;
    }
  }

  toggleLever(index) {
    if (index < 0 || index >= this.levers.length) {
      return;
    }
    this.levers[index].active = !this.levers[index].active;
  }

  start() {
    this.lastTimestamp = performance.now();
    const loop = (timestamp) => {
      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);
      this.lastTimestamp = timestamp;
      this.lastDt = dt;

      this.handleInput();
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
    this.resetLevers();
    this.setState(CONFIG.STATES.PLAYING);
  }

  restartLevel() {
    this.playTime = 0;
    this.resetLevers();
    this.setState(CONFIG.STATES.PLAYING);
  }

  togglePause() {
    if (this.state === CONFIG.STATES.PLAYING) {
      this.setState(CONFIG.STATES.PAUSED);
    } else if (this.state === CONFIG.STATES.PAUSED) {
      this.setState(CONFIG.STATES.PLAYING);
    }
  }

  handleInput() {
    const enterPressed =
      this.input.wasPressed("Enter") || this.input.wasPressed("NumpadEnter");
    const pausePressed = this.input.wasPressed("KeyP");
    const resetPressed = this.input.wasPressed("KeyR");
    const clicks = this.input.consumeClicks();

    if (enterPressed) {
      if (
        this.state === CONFIG.STATES.MENU ||
        this.state === CONFIG.STATES.WIN ||
        this.state === CONFIG.STATES.LOSE
      ) {
        this.startGame();
        return;
      }
    }

    if (pausePressed) {
      this.togglePause();
    }

    if (
      resetPressed &&
      (this.state === CONFIG.STATES.PLAYING ||
        this.state === CONFIG.STATES.PAUSED)
    ) {
      this.restartLevel();
      return;
    }

    if (this.state !== CONFIG.STATES.PLAYING) {
      return;
    }

    // Keys 1-6 toggle corresponding levers
    for (let i = 0; i < this.levers.length; i++) {
      const digit = i + 1;
      if (
        this.input.wasPressed(`Digit${digit}`) ||
        this.input.wasPressed(`Numpad${digit}`)
      ) {
        this.toggleLever(i);
      }
    }

    // Mapped canvas clicks toggle clicked lever
    for (let c = 0; c < clicks.length; c++) {
      const pt = clicks[c];
      for (let i = 0; i < this.levers.length; i++) {
        const lever = this.levers[i];
        if (
          pt.x >= lever.x &&
          pt.x <= lever.x + lever.width &&
          pt.y >= lever.y &&
          pt.y <= lever.y + lever.height
        ) {
          this.toggleLever(i);
          break;
        }
      }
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
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.66);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT * 0.66);

    // Subtle solenoid field arcs
    ctx.save();
    ctx.strokeStyle = "rgba(75, 225, 236, 0.14)";
    ctx.lineWidth = 2;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(
        WIDTH / 2,
        HEIGHT * 0.38,
        140 + r * 68 + Math.sin(this.elapsedTime + r) * 6,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();

    // Water gradient
    const waterY = HEIGHT * 0.66;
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

  renderLevers(ctx) {
    const { COLORS } = CONFIG;

    ctx.save();
    for (let i = 0; i < this.levers.length; i++) {
      const lever = this.levers[i];
      const cx = lever.x + lever.width / 2;

      // Panel base
      ctx.fillStyle = lever.active
        ? "rgba(22, 66, 92, 0.92)"
        : "rgba(10, 26, 40, 0.88)";
      ctx.strokeStyle = lever.active ? COLORS.coilCyan : COLORS.border;
      ctx.lineWidth = 2;
      ctx.fillRect(lever.x, lever.y, lever.width, lever.height);
      ctx.strokeRect(lever.x, lever.y, lever.width, lever.height);

      // Lever slot
      ctx.strokeStyle = "rgba(158, 194, 218, 0.35)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, lever.y + 18);
      ctx.lineTo(cx, lever.y + lever.height - 24);
      ctx.stroke();

      // Lever handle
      const handleY = lever.active ? lever.y + 22 : lever.y + lever.height - 28;
      ctx.fillStyle = lever.active ? COLORS.coilCyan : COLORS.muted;
      ctx.beginPath();
      ctx.arc(cx, handleY, 9, 0, Math.PI * 2);
      ctx.fill();

      // Label (1-6)
      ctx.fillStyle = lever.active ? COLORS.title : COLORS.text;
      ctx.font = "700 14px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(String(lever.id), cx, lever.y + lever.height - 5);
    }
    ctx.restore();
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
      this.renderLevers(ctx);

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
      ctx.fillText("1-6 / Click: Levers  |  R: Reset  |  P: Pause", WIDTH - 20, 18);
      ctx.restore();
      return;
    }

    if (this.state === STATES.PAUSED) {
      this.renderLevers(ctx);
      this.renderOverlay(ctx, "PAUSED", COLORS.title, "P: Resume  |  R: Reset");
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
