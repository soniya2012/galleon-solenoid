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
    this.nextOrder = 1;
    this.waterLevel = 0;
    this.waterTimer = 0;
    this.waterWarning = false;
    this.lives = CONFIG.MAX_LIVES;
    this.score = 0;
    this.selectedLevelIndex = 0;
    this.unlockedLevel = 1;
    this.bestScores = new Array(CONFIG.MAX_LEVELS).fill(0);
    this.loadProgress();
    this.levelTimeLeft = CONFIG.LEVEL_TIME_LIMIT;
    this.loseReason = "";
    this.hintText = "Pulse the highlighted #order lever on the cyan beat.";
    this.hitFlash = 0;
    this.showHelp = false;
    this.audioCtx = null;
    this.muted = false;
    this.ballast = {
      x: CONFIG.WIDTH / 2,
      y: CONFIG.HEIGHT - 210,
      width: 78,
      height: 22,
      minX: 120,
      maxX: CONFIG.WIDTH - 120,
      speed: 135,
      dir: 1
    };
    this.bubbles = [];
    this.initBubbles(18);
    this.loadLevelLocks();
  }

  initBubbles(count) {
    this.bubbles = [];
    for (let i = 0; i < count; i++) {
      this.bubbles.push({
        x: 60 + Math.random() * (CONFIG.WIDTH - 120),
        y: CONFIG.HEIGHT - Math.random() * 180,
        r: 2 + Math.random() * 3.5,
        speed: 18 + Math.random() * 28,
        wobble: Math.random() * Math.PI * 2
      });
    }
  }

  resetBallast() {
    const level = getLevel(this.currentLevelIndex);
    this.ballast.x = CONFIG.WIDTH / 2;
    this.ballast.dir = 1;
    this.ballast.speed =
      typeof level.ballastSpeed === "number" ? level.ballastSpeed : 135;
    this.hitFlash = 0;
  }

  isBlockedByBallast(lever) {
    const cx = lever.x + lever.width / 2;
    const halfW = this.ballast.width / 2 + 12;
    return cx >= this.ballast.x - halfW && cx <= this.ballast.x + halfW;
  }

  loadLevelLocks() {
    const level = getLevel(this.currentLevelIndex);
    this.levers = this.createLevers(level.leverCount || 6);
    this.nextOrder = 1;
    this.levelTimeLeft = level.timeLimit || CONFIG.LEVEL_TIME_LIMIT;
    this.timingTolerance = level.timingTolerance || CONFIG.TIMING_TOLERANCE;
    this.hintText = level.hints || "";
    this.pumpLeverIndex =
      typeof level.pumpLeverIndex === "number" ? level.pumpLeverIndex : -1;
    this.pumpUsed = false;
    this.ballast.speed =
      typeof level.ballastSpeed === "number" ? level.ballastSpeed : 135;

    for (let i = 0; i < this.levers.length; i++) {
      const lockDef = level.locks[i] || { order: 0, interval: 1.5, phase: 0 };
      const lever = this.levers[i];
      lever.order = lockDef.order;
      lever.hasLock = lockDef.order > 0 && lockDef.order <= level.lockCount;
      lever.interval = lockDef.interval;
      lever.phase = lockDef.phase;
      lever.unlocked = !lever.hasLock;
      lever.openAnim = lever.unlocked ? 1 : 0;
      lever.errorFlash = 0;
    }
  }

  getBeatDistance(lever) {
    const interval = lever.interval || 1.5;
    const raw = (this.playTime + (lever.phase || 0)) % interval;
    const cycle = raw < 0 ? raw + interval : raw;
    return Math.min(cycle, interval - cycle);
  }

  createLevers(count) {
    const levers = [];
    const leverWidth = 92;
    const leverHeight = 76;
    const gap = 22;
    const totalWidth = count * leverWidth + (count - 1) * gap;
    const startX = (CONFIG.WIDTH - totalWidth) / 2;
    const baseY = CONFIG.HEIGHT - leverHeight - 36;
    // Slight deck slope so lowest levers are visually distinct
    const yOffsets = [16, 8, 0, 0, 8, 16];

    for (let i = 0; i < count; i++) {
      levers.push({
        id: i + 1,
        x: startX + i * (leverWidth + gap),
        y: baseY + (yOffsets[i] || 0),
        width: leverWidth,
        height: leverHeight,
        active: false,
        disabled: false,
        pulseTime: 0,
        pulseStrength: 0,
        cooldown: 0
      });
    }
    return levers;
  }

  resetWater() {
    this.waterLevel = 0;
    this.waterTimer = 0;
    this.waterWarning = false;
  }

  disableLowestLever() {
    let lowestY = -Infinity;
    for (let i = 0; i < this.levers.length; i++) {
      const lever = this.levers[i];
      if (!lever.disabled) {
        const bottom = lever.y + lever.height;
        if (bottom > lowestY) {
          lowestY = bottom;
        }
      }
    }

    if (lowestY === -Infinity) {
      return;
    }

    for (let i = 0; i < this.levers.length; i++) {
      const lever = this.levers[i];
      if (!lever.disabled && lever.y + lever.height === lowestY) {
        lever.disabled = true;
        lever.active = false;
        lever.pulseTime = 0;
        lever.pulseStrength = 0;
        lever.cooldown = 0;
      }
    }

    const neededFlooded = this.levers.some((l) => l.disabled && !l.unlocked);
    if (neededFlooded) {
      this.loseReason = "Needed lever flooded!";
      this.setState(CONFIG.STATES.LOSE);
      return;
    }

    const anyEnabled = this.levers.some((l) => !l.disabled);
    if (!anyEnabled) {
      this.loseReason = "All levers flooded!";
      this.setState(CONFIG.STATES.LOSE);
    }
  }

  resetLevers() {
    this.nextOrder = 1;
    for (let i = 0; i < this.levers.length; i++) {
      const lever = this.levers[i];
      lever.active = false;
      lever.disabled = false;
      lever.pulseTime = 0;
      lever.pulseStrength = 0;
      lever.cooldown = 0;
      lever.unlocked = false;
      lever.errorFlash = 0;
    }
  }

  triggerPulse(index) {
    if (index < 0 || index >= this.levers.length) {
      return;
    }
    const lever = this.levers[index];
    if (lever.disabled || lever.cooldown > 0 || lever.pulseTime > 0) {
      return;
    }
    lever.pulseTime = CONFIG.PULSE_DURATION;
    lever.pulseStrength = 0;
    lever.cooldown = CONFIG.PULSE_COOLDOWN;
    lever.active = true;

    if (index === this.pumpLeverIndex && !this.pumpUsed) {
      this.pumpUsed = true;
      this.waterLevel = Math.max(0, this.waterLevel - 1);
      this.waterTimer = 0;
      this.waterWarning = false;
      this.hintText = "Pump used! Water lowered.";
      this.playSuccess();
      return;
    }

    if (lever.unlocked) {
      this.playAction();
      return;
    }

    if (this.isBlockedByBallast(lever)) {
      this.lives = Math.max(0, this.lives - 1);
      this.hitFlash = 0.4;
      lever.errorFlash = 0.45;
      this.playDamage();
      if (this.lives <= 0) {
        this.loseReason = "No lives remaining!";
        this.setState(CONFIG.STATES.LOSE);
      }
      return;
    }

    const beatDist = this.getBeatDistance(lever);
    const rightOrder = lever.order === this.nextOrder;
    const rightRhythm =
      beatDist <= (this.timingTolerance || CONFIG.TIMING_TOLERANCE);

    if (rightOrder && rightRhythm) {
      lever.unlocked = true;
      this.score += 100;
      this.nextOrder += 1;
      const level = getLevel(this.currentLevelIndex);
      if (this.nextOrder > level.lockCount) {
        this.score += 250 + Math.round(this.levelTimeLeft * 5);
        if (this.score > this.bestScores[this.currentLevelIndex]) {
          this.bestScores[this.currentLevelIndex] = this.score;
        }
        if (this.currentLevelIndex + 1 < CONFIG.MAX_LEVELS) {
          this.playSuccess();
          this.unlockedLevel = Math.max(
            this.unlockedLevel,
            this.currentLevelIndex + 2
          );
          this.saveProgress();
          this.currentLevelIndex += 1;
          this.playTime = 0;
          this.resetWater();
          this.resetBallast();
          this.resetLevers();
          this.loadLevelLocks();
        } else {
          this.playWin();
          this.saveProgress();
          this.setState(CONFIG.STATES.WIN);
        }
      } else {
        this.playSuccess();
      }
    } else {
      // Wrong pulse resets that lock
      lever.unlocked = false;
      lever.errorFlash = 0.45;
      this.playDamage();
    }
  }

  toggleLever(index) {
    this.triggerPulse(index);
  }

  start() {
    if (this.rafId !== null) {
      return;
    }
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

  unlockAudio() {
    try {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
        }
      }
      if (this.audioCtx && this.audioCtx.state === "suspended") {
        this.audioCtx.resume().catch(() => {});
      }
    } catch (_err) {
      // Ignore audio init errors
    }
  }

  playTone(freq, duration, type, volume, delay) {
    if (this.muted || !this.audioCtx) {
      return;
    }
    try {
      const now = this.audioCtx.currentTime + (delay || 0);
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_err) {
      // Ignore playback errors
    }
  }

  playAction() {
    this.playTone(520, 0.06, "triangle", 0.07, 0);
  }

  playSuccess() {
    this.playTone(587, 0.09, "sine", 0.09, 0);
    this.playTone(880, 0.14, "sine", 0.09, 0.07);
  }

  playDamage() {
    this.playTone(170, 0.18, "sawtooth", 0.08, 0);
  }

  playWin() {
    this.playTone(523, 0.12, "triangle", 0.09, 0);
    this.playTone(659, 0.12, "triangle", 0.09, 0.1);
    this.playTone(784, 0.22, "triangle", 0.1, 0.2);
  }

  getHelpButton() {
    return {
      x: CONFIG.WIDTH / 2 - 80,
      y: CONFIG.HEIGHT * 0.67,
      width: 160,
      height: 36
    };
  }

  getSaveKey() {
    return "galleon_solenoid_save_v1";
  }

  loadProgress() {
    try {
      const raw = window.localStorage.getItem(this.getSaveKey());
      if (!raw) {
        return;
      }
      const data = JSON.parse(raw);
      if (data && typeof data.unlockedLevel === "number") {
        this.unlockedLevel = Math.max(
          1,
          Math.min(CONFIG.MAX_LEVELS, Math.floor(data.unlockedLevel))
        );
      }
      if (data && Array.isArray(data.bestScores)) {
        for (let i = 0; i < CONFIG.MAX_LEVELS; i++) {
          const val = Number(data.bestScores[i]);
          if (Number.isFinite(val) && val > 0) {
            this.bestScores[i] = Math.floor(val);
          }
        }
      }
    } catch (_err) {
      // Ignore storage access or parse errors
    }
  }

  saveProgress() {
    try {
      window.localStorage.setItem(
        this.getSaveKey(),
        JSON.stringify({
          unlockedLevel: this.unlockedLevel,
          bestScores: this.bestScores
        })
      );
    } catch (_err) {
      // Ignore storage quota or access errors
    }
  }

  getLevelButtons() {
    const buttons = [];
    const btnW = 112;
    const btnH = 56;
    const gap = 16;
    const totalW = CONFIG.MAX_LEVELS * btnW + (CONFIG.MAX_LEVELS - 1) * gap;
    const startX = (CONFIG.WIDTH - totalW) / 2;
    const y = CONFIG.HEIGHT * 0.54;

    for (let i = 0; i < CONFIG.MAX_LEVELS; i++) {
      buttons.push({
        index: i,
        id: i + 1,
        x: startX + i * (btnW + gap),
        y,
        width: btnW,
        height: btnH
      });
    }
    return buttons;
  }

  startLevel(index) {
    if (index < 0 || index >= CONFIG.MAX_LEVELS) {
      return;
    }
    if (index + 1 > this.unlockedLevel) {
      return;
    }
    this.selectedLevelIndex = index;
    this.currentLevelIndex = index;
    this.playTime = 0;
    this.score = 0;
    this.levelTimeLeft = CONFIG.LEVEL_TIME_LIMIT;
    this.loseReason = "";
    this.hintText = "Pulse the highlighted #order lever on the cyan beat.";
    this.lives = CONFIG.MAX_LIVES;
    this.resetWater();
    this.resetBallast();
    this.resetLevers();
    this.loadLevelLocks();
    this.setState(CONFIG.STATES.PLAYING);
  }

  startGame() {
    this.startLevel(this.selectedLevelIndex);
  }

  restartLevel() {
    this.playTime = 0;
    this.levelTimeLeft = CONFIG.LEVEL_TIME_LIMIT;
    this.loseReason = "";
    this.hintText = "Pulse the highlighted #order lever on the cyan beat.";
    this.lives = CONFIG.MAX_LIVES;
    this.resetWater();
    this.resetBallast();
    this.resetLevers();
    this.loadLevelLocks();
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
    const mutePressed = this.input.wasPressed("KeyM");
    const helpPressed =
      this.input.wasPressed("KeyH") || this.input.wasPressed("Escape");
    const clicks = this.input.consumeClicks();

    if (
      enterPressed ||
      pausePressed ||
      resetPressed ||
      mutePressed ||
      helpPressed ||
      clicks.length > 0
    ) {
      this.unlockAudio();
    }

    if (mutePressed) {
      this.muted = !this.muted;
    }

    if (helpPressed && this.state === CONFIG.STATES.MENU) {
      this.showHelp = !this.showHelp;
      return;
    }

    if (this.showHelp) {
      if (clicks.length > 0 || enterPressed) {
        this.showHelp = false;
      }
      return;
    }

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
        this.state === CONFIG.STATES.PAUSED ||
        this.state === CONFIG.STATES.WIN ||
        this.state === CONFIG.STATES.LOSE)
    ) {
      this.restartLevel();
      return;
    }

    if (this.state === CONFIG.STATES.MENU) {
      // Allow keys 1-5 to pick & start an unlocked level
      for (let i = 0; i < CONFIG.MAX_LEVELS; i++) {
        const digit = i + 1;
        if (
          this.input.wasPressed(`Digit${digit}`) ||
          this.input.wasPressed(`Numpad${digit}`)
        ) {
          this.startLevel(i);
          return;
        }
      }
      // Allow clicking level select buttons or How to Play button
      const helpBtn = this.getHelpButton();
      const buttons = this.getLevelButtons();
      for (let c = 0; c < clicks.length; c++) {
        const pt = clicks[c];
        if (
          pt.x >= helpBtn.x &&
          pt.x <= helpBtn.x + helpBtn.width &&
          pt.y >= helpBtn.y &&
          pt.y <= helpBtn.y + helpBtn.height
        ) {
          this.showHelp = true;
          return;
        }
        for (let i = 0; i < buttons.length; i++) {
          const btn = buttons[i];
          if (
            pt.x >= btn.x &&
            pt.x <= btn.x + btn.width &&
            pt.y >= btn.y &&
            pt.y <= btn.y + btn.height
          ) {
            this.startLevel(btn.index);
            return;
          }
        }
      }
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
      this.levelTimeLeft = Math.max(0, this.levelTimeLeft - dt);
      if (this.levelTimeLeft <= 0) {
        this.loseReason = "Time ran out!";
        this.setState(CONFIG.STATES.LOSE);
        return;
      }
      this.waterTimer += dt;
      const timeLeft = CONFIG.WATER_RISE_INTERVAL - this.waterTimer;
      this.waterWarning = timeLeft <= CONFIG.WATER_WARNING_TIME;

      if (this.waterTimer >= CONFIG.WATER_RISE_INTERVAL) {
        this.waterTimer -= CONFIG.WATER_RISE_INTERVAL;
        this.waterLevel += 1;
        this.waterWarning = false;
        this.disableLowestLever();
      }

      // Slide ballast along visible tracks
      this.ballast.x += this.ballast.speed * this.ballast.dir * dt;
      if (this.ballast.x >= this.ballast.maxX) {
        this.ballast.x = this.ballast.maxX;
        this.ballast.dir = -1;
      } else if (this.ballast.x <= this.ballast.minX) {
        this.ballast.x = this.ballast.minX;
        this.ballast.dir = 1;
      }

      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt);
      }

      // Update ambient rising bubbles
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        b.y -= b.speed * dt;
        b.wobble += dt * 3;
        b.x += Math.sin(b.wobble) * 10 * dt;
        if (b.y < CONFIG.HEIGHT - 235) {
          b.y = CONFIG.HEIGHT - 4;
          b.x = 60 + Math.random() * (CONFIG.WIDTH - 120);
        }
      }

      for (let i = 0; i < this.levers.length; i++) {
        const lever = this.levers[i];
        if (lever.unlocked && lever.openAnim < 1) {
          lever.openAnim = Math.min(1, lever.openAnim + dt * 3.5);
        }
        if (lever.pulseTime > 0) {
          lever.pulseTime = Math.max(0, lever.pulseTime - dt);
          const progress = 1 - lever.pulseTime / CONFIG.PULSE_DURATION;
          lever.pulseStrength = Math.sin(progress * Math.PI);
          if (lever.pulseTime === 0) {
            lever.pulseStrength = 0;
            lever.active = false;
          }
        }
        if (lever.cooldown > 0) {
          lever.cooldown = Math.max(0, lever.cooldown - dt);
        }
        if (lever.errorFlash > 0) {
          lever.errorFlash = Math.max(0, lever.errorFlash - dt);
        }
      }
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

  renderSunkenDeck(ctx) {
    const { WIDTH, HEIGHT } = CONFIG;
    const deckY = HEIGHT - 238;
    const deckH = HEIGHT - deckY;

    ctx.save();

    // Main sunken timber deck base
    const deckGrad = ctx.createLinearGradient(0, deckY, 0, HEIGHT);
    deckGrad.addColorStop(0, "#1d3a45");
    deckGrad.addColorStop(0.18, "#2a3538");
    deckGrad.addColorStop(1, "#141d22");
    ctx.fillStyle = deckGrad;
    ctx.fillRect(40, deckY, WIDTH - 80, deckH);

    // Horizontal deck planks
    const plankCount = 5;
    const plankH = deckH / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const py = deckY + i * plankH;
      ctx.strokeStyle = "rgba(10, 18, 24, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, py);
      ctx.lineTo(WIDTH - 40, py);
      ctx.stroke();

      // Vertical plank joints staggered per row
      const offset = (i % 2) * 90 + 130;
      for (let x = 40 + offset; x < WIDTH - 60; x += 180) {
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.lineTo(x, py + plankH);
        ctx.stroke();

        // Nail rivets
        ctx.fillStyle = "rgba(180, 150, 95, 0.45)";
        ctx.beginPath();
        ctx.arc(x - 8, py + 9, 2, 0, Math.PI * 2);
        ctx.arc(x + 8, py + 9, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Top deck rail / brass beam
    ctx.fillStyle = "#5a4628";
    ctx.fillRect(36, deckY - 6, WIDTH - 72, 12);
    ctx.strokeStyle = "#b08a46";
    ctx.lineWidth = 2;
    ctx.strokeRect(36, deckY - 6, WIDTH - 72, 12);

    // Side deck border frame
    ctx.strokeStyle = "#3a5a68";
    ctx.lineWidth = 3;
    ctx.strokeRect(40, deckY, WIDTH - 80, deckH);

    ctx.restore();
  }

  renderPinLocks(ctx) {
    const { COLORS } = CONFIG;

    ctx.save();
    for (let i = 0; i < this.levers.length; i++) {
      const lever = this.levers[i];
      const cx = lever.x + lever.width / 2;
      const topY = lever.y - 118;
      const housingW = 46;
      const housingH = 38;

      const isNext = !lever.unlocked && lever.order === this.nextOrder;
      const beatDist = this.getBeatDistance(lever);
      const inWindow =
        !lever.unlocked &&
        beatDist <= (this.timingTolerance || CONFIG.TIMING_TOLERANCE);
      const rhythmProgress =
        1 - Math.min(1, beatDist / ((lever.interval || 1.5) * 0.5));

      // Order badge above lock housing
      ctx.fillStyle = lever.unlocked
        ? COLORS.win
        : isNext
        ? COLORS.title
        : COLORS.muted;
      ctx.font = "700 13px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(`#${lever.order}`, cx, topY - 12);

      // Rhythm timing bar above housing
      const barW = 46;
      ctx.fillStyle = "rgba(10, 18, 24, 0.78)";
      ctx.fillRect(cx - barW / 2, topY - 9, barW, 5);
      ctx.fillStyle = lever.unlocked
        ? COLORS.win
        : inWindow
        ? COLORS.coilCyan
        : isNext
        ? COLORS.title
        : "#6d8898";
      const fillW = lever.unlocked ? barW : barW * rhythmProgress;
      ctx.fillRect(cx - fillW / 2, topY - 9, fillW, 5);

      // Brass lock housing
      ctx.fillStyle =
        lever.errorFlash > 0
          ? "#5e2226"
          : lever.unlocked
          ? "#204a3f"
          : lever.active
          ? "#2d4c49"
          : "#2d3136";
      ctx.strokeStyle =
        lever.errorFlash > 0
          ? COLORS.lose
          : lever.unlocked
          ? COLORS.win
          : isNext
          ? COLORS.title
          : "#8a7549";
      ctx.lineWidth = isNext || lever.errorFlash > 0 ? 2.5 : 2;
      ctx.fillRect(cx - housingW / 2, topY, housingW, housingH);
      ctx.strokeRect(cx - housingW / 2, topY, housingW, housingH);

      // Pin slot
      ctx.fillStyle = "#0e151a";
      ctx.fillRect(cx - 7, topY + 6, 14, housingH - 12);

      // Moving pin-lock bolt (smoothly animates up when unlocked)
      const openEase = lever.unlocked ? (lever.openAnim || 1) : 0;
      const pinOffset = lever.unlocked
        ? 4 - openEase * 18
        : 4 - lever.pulseStrength * 16;
      ctx.fillStyle =
        lever.unlocked || lever.pulseStrength > 0.15 ? COLORS.win : "#d9b45a";
      ctx.fillRect(cx - 5, topY + 10 + pinOffset, 10, 22);
      ctx.strokeStyle = "#1a1f24";
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 5, topY + 10 + pinOffset, 10, 22);

      // Lock opening burst ring
      if (lever.unlocked && openEase < 1) {
        ctx.save();
        ctx.strokeStyle = `rgba(92, 225, 163, ${1 - openEase})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, topY + housingH / 2, 18 + openEase * 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Small keyhole indicator dot
      ctx.fillStyle = lever.unlocked
        ? COLORS.win
        : lever.errorFlash > 0
        ? COLORS.lose
        : inWindow
        ? COLORS.coilCyan
        : "#ff6b6b";
      ctx.beginPath();
      ctx.arc(cx, topY + 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderSolenoids(ctx) {
    const { COLORS } = CONFIG;

    ctx.save();
    for (let i = 0; i < this.levers.length; i++) {
      const lever = this.levers[i];
      const cx = lever.x + lever.width / 2;
      const topY = lever.y - 68;
      const bodyW = 54;
      const bodyH = 44;

      // Conduit wire linking solenoid to lever
      ctx.strokeStyle = lever.active ? COLORS.coilCyan : "#425a66";
      ctx.lineWidth = lever.active ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(cx, topY + bodyH);
      ctx.lineTo(cx, lever.y);
      ctx.stroke();

      // Conduit wire linking solenoid to pin-lock above
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx, topY - 12);
      ctx.stroke();

      // Glow and magnetic pulse ring when firing
      if (lever.pulseStrength > 0.01) {
        ctx.shadowColor = COLORS.coilCyan;
        ctx.shadowBlur = 16 * lever.pulseStrength;
        ctx.save();
        ctx.strokeStyle = `rgba(75, 225, 236, ${0.65 * lever.pulseStrength})`;
        ctx.lineWidth = 2.5;
        const ringRadius = 18 + lever.pulseStrength * 28;
        ctx.beginPath();
        ctx.arc(cx, topY + bodyH / 2, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Iron core inside solenoid
      ctx.fillStyle = "#3c4a54";
      ctx.fillRect(cx - bodyW / 2 - 4, topY + 12, bodyW + 8, bodyH - 24);

      // Solenoid outer frame caps
      ctx.fillStyle = "#6e5530";
      ctx.fillRect(cx - bodyW / 2, topY, 8, bodyH);
      ctx.fillRect(cx + bodyW / 2 - 8, topY, 8, bodyH);

      // Copper coil windings
      const coilCount = 5;
      const coilStartX = cx - bodyW / 2 + 11;
      const coilStep = (bodyW - 22) / (coilCount - 1);
      for (let w = 0; w < coilCount; w++) {
        const wx = coilStartX + w * coilStep;
        ctx.strokeStyle = lever.active ? COLORS.coilCyan : "#c97a3e";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(wx, topY + 5);
        ctx.lineTo(wx, topY + bodyH - 5);
        ctx.stroke();
      }

      ctx.shadowBlur = 0;

      // Center core status strip
      ctx.fillStyle = lever.active ? COLORS.coilCyan : "#1e2e38";
      ctx.fillRect(cx - 14, topY + bodyH / 2 - 3, 28, 6);

      // Electric arcs across active solenoid during pulse
      if (lever.pulseStrength > 0.15) {
        ctx.save();
        ctx.strokeStyle = "#d7fcff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const arcY = topY + bodyH / 2;
        ctx.moveTo(cx - bodyW / 2 + 4, arcY);
        for (let s = 1; s < 5; s++) {
          const ax = cx - bodyW / 2 + 4 + (s * (bodyW - 8)) / 5;
          const ay = arcY + (Math.random() - 0.5) * 20 * lever.pulseStrength;
          ctx.lineTo(ax, ay);
        }
        ctx.lineTo(cx + bodyW / 2 - 4, arcY);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  renderLevers(ctx) {
    const { COLORS } = CONFIG;

    this.renderSunkenDeck(ctx);
    this.renderPinLocks(ctx);
    this.renderSolenoids(ctx);

    ctx.save();
    for (let i = 0; i < this.levers.length; i++) {
      const lever = this.levers[i];
      const cx = lever.x + lever.width / 2;

      // Panel baseplate (dimmed when submerged/disabled)
      ctx.fillStyle = lever.disabled
        ? "rgba(18, 30, 38, 0.72)"
        : lever.active
        ? "rgba(18, 56, 78, 0.94)"
        : "rgba(15, 29, 40, 0.92)";
      ctx.strokeStyle = lever.disabled
        ? "#3d5563"
        : lever.active
        ? COLORS.coilCyan
        : "#8a7549";
      ctx.lineWidth = 2;
      ctx.fillRect(lever.x, lever.y, lever.width, lever.height);
      ctx.strokeRect(lever.x, lever.y, lever.width, lever.height);

      // Corner bolts
      ctx.fillStyle = "#b08a46";
      const boltOffsets = [
        [8, 8],
        [lever.width - 8, 8],
        [8, lever.height - 8],
        [lever.width - 8, lever.height - 8]
      ];
      for (let b = 0; b < boltOffsets.length; b++) {
        ctx.beginPath();
        ctx.arc(
          lever.x + boltOffsets[b][0],
          lever.y + boltOffsets[b][1],
          2.5,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Lever slot track
      ctx.fillStyle = "#0b141c";
      ctx.fillRect(cx - 5, lever.y + 12, 10, lever.height - 34);
      ctx.strokeStyle = "rgba(158, 194, 218, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 5, lever.y + 12, 10, lever.height - 34);

      // Lever handle knob (moves up and back with pulseStrength)
      const restY = lever.y + lever.height - 28;
      const topHandleY = lever.y + 20;
      const handleY = restY - (restY - topHandleY) * lever.pulseStrength;
      ctx.fillStyle = lever.pulseStrength > 0.15 ? COLORS.coilCyan : "#b08a46";
      ctx.fillRect(cx - 16, handleY - 5, 32, 10);
      ctx.strokeStyle = lever.pulseStrength > 0.15 ? "#d7fcff" : "#5e4621";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 16, handleY - 5, 32, 10);

      // 0.3s cooldown bar
      if (lever.cooldown > 0) {
        const ratio = lever.cooldown / CONFIG.PULSE_COOLDOWN;
        ctx.fillStyle = "rgba(75, 225, 236, 0.25)";
        ctx.fillRect(lever.x + 8, lever.y + lever.height - 19, lever.width - 16, 4);
        ctx.fillStyle = COLORS.coilCyan;
        ctx.fillRect(
          lever.x + 8,
          lever.y + lever.height - 19,
          (lever.width - 16) * ratio,
          4
        );
      }

      // Label (1-6, FLOOD, or PUMP)
      const isPump = i === this.pumpLeverIndex;
      ctx.fillStyle = lever.disabled
        ? "#5d7685"
        : isPump && !this.pumpUsed
        ? COLORS.coilCyan
        : lever.active
        ? COLORS.title
        : COLORS.text;
      ctx.font = "700 13px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      const labelText = lever.disabled
        ? "FLOOD"
        : isPump
        ? this.pumpUsed
          ? "USED"
          : `${lever.id}:PUMP`
        : String(lever.id);
      ctx.fillText(labelText, cx, lever.y + lever.height - 4);
    }
    ctx.restore();

    this.renderRisingWater(ctx);
    this.renderBallast(ctx);
  }

  renderBallast(ctx) {
    const b = this.ballast;
    const trackLeft = b.minX - b.width / 2 - 10;
    const trackRight = b.maxX + b.width / 2 + 10;
    const trackW = trackRight - trackLeft;

    ctx.save();

    // Visible twin iron rail tracks
    ctx.fillStyle = "#18242b";
    ctx.fillRect(trackLeft, b.y - 4, trackW, 4);
    ctx.fillRect(trackLeft, b.y + b.height, trackW, 4);

    // Rail support brackets
    ctx.fillStyle = "#485963";
    for (let x = trackLeft; x <= trackRight; x += 68) {
      ctx.fillRect(x - 3, b.y - 6, 6, b.height + 12);
    }

    // Heavy iron ballast block
    const bx = b.x - b.width / 2;
    ctx.fillStyle = this.hitFlash > 0 ? "#8a282e" : "#404952";
    ctx.strokeStyle = this.hitFlash > 0 ? CONFIG.COLORS.lose : "#9aa5b1";
    ctx.lineWidth = 2;
    ctx.fillRect(bx, b.y, b.width, b.height);
    ctx.strokeRect(bx, b.y, b.width, b.height);

    // Warning stripe trim
    ctx.fillStyle = "#d9a441";
    ctx.fillRect(bx + 6, b.y + 4, 14, b.height - 8);
    ctx.fillRect(bx + b.width - 20, b.y + 4, 14, b.height - 8);

    // Center rivet bar
    ctx.fillStyle = "#222930";
    ctx.fillRect(bx + 26, b.y + 6, b.width - 52, b.height - 12);

    ctx.restore();
  }

  renderRisingWater(ctx) {
    const { WIDTH, HEIGHT, COLORS } = CONFIG;
    const riseHeight = this.waterLevel * CONFIG.WATER_RISE_STEP;

    if (riseHeight > 0) {
      const surfaceY = Math.max(HEIGHT - 240, HEIGHT - 12 - riseHeight);
      ctx.save();
      ctx.fillStyle = "rgba(14, 72, 108, 0.56)";
      ctx.beginPath();
      ctx.moveTo(40, HEIGHT);
      for (let x = 40; x <= WIDTH - 40; x += 24) {
        const wy = surfaceY + Math.sin(x * 0.025 + this.elapsedTime * 3.0) * 3;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(WIDTH - 40, HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(75, 225, 236, 0.72)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 40; x <= WIDTH - 40; x += 20) {
        const wy = surfaceY + Math.sin(x * 0.025 + this.elapsedTime * 3.2) * 4;
        if (x === 40) {
          ctx.moveTo(x, wy);
        } else {
          ctx.lineTo(x, wy);
        }
      }
      ctx.stroke();

      // Secondary foam crest wave
      ctx.strokeStyle = "rgba(215, 252, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 40; x <= WIDTH - 40; x += 24) {
        const wy =
          surfaceY + 4 + Math.cos(x * 0.03 + this.elapsedTime * 2.4) * 3;
        if (x === 40) {
          ctx.moveTo(x, wy);
        } else {
          ctx.lineTo(x, wy);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Rising bubbles
    ctx.save();
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      ctx.strokeStyle = "rgba(180, 240, 255, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (this.state === CONFIG.STATES.PLAYING) {
      const timeLeft = Math.max(0, CONFIG.WATER_RISE_INTERVAL - this.waterTimer);
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      if (this.waterWarning) {
        const pulse = 0.65 + 0.35 * Math.sin(this.elapsedTime * 14);
        ctx.globalAlpha = pulse;
        ctx.font = "700 18px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        ctx.fillStyle = COLORS.lose;
        ctx.fillText(
          `WARNING: WATER RISING IN ${timeLeft.toFixed(1)}s`,
          WIDTH / 2,
          64
        );
      } else {
        ctx.font = "600 14px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(`Water rise in: ${timeLeft.toFixed(1)}s`, WIDTH / 2, 64);
      }
      ctx.restore();
    }
  }

  renderOverlay(ctx, heading, headingColor, subtext, footer) {
    const { WIDTH, HEIGHT, COLORS } = CONFIG;
    const cardW = 520;
    const cardH = 220;
    const cardX = (WIDTH - cardW) / 2;
    const cardY = (HEIGHT - cardH) / 2;

    ctx.save();
    ctx.fillStyle = COLORS.overlay;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Framed overlay card
    ctx.fillStyle = "rgba(10, 24, 38, 0.92)";
    ctx.strokeStyle = headingColor;
    ctx.lineWidth = 2.5;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 50px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = headingColor;
    ctx.fillText(heading, WIDTH / 2, cardY + 66);

    if (subtext) {
      ctx.font = "500 20px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.text;
      ctx.fillText(subtext, WIDTH / 2, cardY + 128);
    }

    if (footer) {
      ctx.font = "500 15px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(footer, WIDTH / 2, cardY + 178);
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
      ctx.fillText("Press ENTER to Start  •  Select Level", WIDTH / 2, HEIGHT * 0.44);

      const buttons = this.getLevelButtons();
      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        const unlocked = btn.id <= this.unlockedLevel;
        const selected = btn.index === this.selectedLevelIndex;
        const best = this.bestScores[btn.index] || 0;

        ctx.fillStyle = unlocked
          ? selected
            ? "rgba(22, 66, 92, 0.94)"
            : "rgba(12, 34, 52, 0.9)"
          : "rgba(12, 22, 32, 0.72)";
        ctx.strokeStyle = unlocked
          ? selected
            ? COLORS.title
            : COLORS.border
          : "#364957";
        ctx.lineWidth = selected ? 2.5 : 1.5;
        ctx.fillRect(btn.x, btn.y, btn.width, btn.height);
        ctx.strokeRect(btn.x, btn.y, btn.width, btn.height);

        ctx.font = "700 16px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        ctx.fillStyle = unlocked ? COLORS.title : "#607786";
        ctx.fillText(`L${btn.id}`, btn.x + btn.width / 2, btn.y + 20);

        ctx.font = "500 12px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        ctx.fillStyle = unlocked ? COLORS.muted : "#4f6370";
        ctx.fillText(
          unlocked ? (best > 0 ? `BEST: ${best}` : "READY") : "LOCKED",
          btn.x + btn.width / 2,
          btn.y + 40
        );
      }
      // How to Play button
      const helpBtn = this.getHelpButton();
      ctx.fillStyle = "rgba(12, 34, 52, 0.9)";
      ctx.strokeStyle = COLORS.coilCyan;
      ctx.lineWidth = 1.5;
      ctx.fillRect(helpBtn.x, helpBtn.y, helpBtn.width, helpBtn.height);
      ctx.strokeRect(helpBtn.x, helpBtn.y, helpBtn.width, helpBtn.height);
      ctx.font = "600 14px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.coilCyan;
      ctx.fillText(
        "HOW TO PLAY (H)",
        helpBtn.x + helpBtn.width / 2,
        helpBtn.y + helpBtn.height / 2
      );

      if (this.showHelp) {
        const cw = 560;
        const ch = 280;
        const cx = (WIDTH - cw) / 2;
        const cy = (HEIGHT - ch) / 2;
        ctx.fillStyle = COLORS.overlay;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.fillStyle = "rgba(10, 24, 38, 0.96)";
        ctx.strokeStyle = COLORS.coilCyan;
        ctx.lineWidth = 2.5;
        ctx.fillRect(cx, cy, cw, ch);
        ctx.strokeRect(cx, cy, cw, ch);

        ctx.fillStyle = COLORS.title;
        ctx.font = "700 28px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        ctx.fillText("HOW TO PLAY", WIDTH / 2, cy + 40);

        ctx.fillStyle = COLORS.text;
        ctx.font = "500 17px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        const lines = [
          "1-6 or Click Levers: Pulse solenoid on the cyan beat",
          "P: Pause / Resume game",
          "R: Restart level (water, levers, locks, lives, ballast, hints)",
          "M: Mute / Unmute Web Audio beeps",
          "ENTER: Start or restart  •  H / Click: Close"
        ];
        for (let i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], WIDTH / 2, cy + 92 + i * 34);
        }
      }

      ctx.restore();
      return;
    }

    if (this.state === STATES.PLAYING) {
      const level = getLevel(this.currentLevelIndex);
      this.renderLevers(ctx);

      const unlockedCount = this.levers.filter((l) => l.unlocked).length;

      ctx.save();
      // Subtle top HUD backdrop for readability
      ctx.fillStyle = "rgba(7, 17, 27, 0.58)";
      ctx.fillRect(0, 0, WIDTH, 92);

      // Left column: Level, Lives, Locks
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = "600 17px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.text;
      ctx.fillText(
        `LEVEL ${level.id}/${CONFIG.MAX_LEVELS}: ${level.name}`,
        20,
        12
      );

      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 15px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`LIVES: ${this.lives}/${CONFIG.MAX_LIVES}`, 20, 38);
      for (let i = 0; i < CONFIG.MAX_LIVES; i++) {
        ctx.fillStyle = i < this.lives ? COLORS.lose : "rgba(255, 107, 107, 0.22)";
        ctx.beginPath();
        ctx.arc(106 + i * 16, 46, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = COLORS.win;
      ctx.fillText(`LOCKS: ${unlockedCount}/${this.levers.length}`, 20, 62);

      // Center column: Sequence strip (in lever order)
      const activeLockCount = level.lockCount || this.levers.length;
      ctx.textAlign = "center";
      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 13px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillText("SEQUENCE (ORDER TO PULSE)", WIDTH / 2, 12);

      const seqSpacing = 44;
      const seqStartX = WIDTH / 2 - ((activeLockCount - 1) * seqSpacing) / 2;
      for (let order = 1; order <= activeLockCount; order++) {
        const match = this.levers.find((l) => l.order === order);
        const sx = seqStartX + (order - 1) * seqSpacing;
        const isDone = match && match.unlocked;
        const isNext = order === this.nextOrder;
        ctx.fillStyle = isDone
          ? "rgba(92, 225, 163, 0.25)"
          : isNext
          ? "rgba(244, 211, 94, 0.25)"
          : "rgba(15, 29, 40, 0.72)";
        ctx.strokeStyle = isDone
          ? COLORS.win
          : isNext
          ? COLORS.title
          : COLORS.border;
        ctx.lineWidth = isNext ? 2 : 1;
        ctx.fillRect(sx - 16, 30, 32, 22);
        ctx.strokeRect(sx - 16, 30, 32, 22);
        ctx.fillStyle = isDone
          ? COLORS.win
          : isNext
          ? COLORS.title
          : COLORS.text;
        ctx.font = "700 13px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillText(match ? String(match.id) : "-", sx, 41);
      }

      // Right column: Score, Time, Controls
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.font = "700 17px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.title;
      ctx.fillText(`SCORE: ${this.score}`, WIDTH - 20, 12);

      ctx.font = "600 15px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = this.levelTimeLeft <= 10 ? COLORS.lose : COLORS.text;
      ctx.fillText(`TIME: ${this.levelTimeLeft.toFixed(1)}s`, WIDTH - 20, 38);

      ctx.font = "500 12px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(
        `1-6/Click: Pulse | P: Pause | R: Reset | M: ${this.muted ? "Muted" : "Mute"}`,
        WIDTH - 20,
        64
      );

      if (this.hintText) {
        ctx.textAlign = "center";
        ctx.fillStyle = COLORS.title;
        ctx.font = "500 14px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
        ctx.fillText(this.hintText, WIDTH / 2, 98);
      }

      ctx.restore();
      return;
    }

    if (this.state === STATES.PAUSED) {
      this.renderLevers(ctx);
      this.renderOverlay(
        ctx,
        "PAUSED",
        COLORS.title,
        `Level ${getLevel(this.currentLevelIndex).id}/${CONFIG.MAX_LEVELS}  •  Score: ${this.score}`,
        "P: Resume  |  R: Reset Level"
      );
      return;
    }

    if (this.state === STATES.WIN) {
      this.renderLevers(ctx);
      this.renderOverlay(
        ctx,
        "YOU WIN",
        COLORS.win,
        `Final Score: ${this.score}`,
        "ENTER: Play Again  |  R: Reset Level"
      );
      return;
    }

    if (this.state === STATES.LOSE) {
      this.renderLevers(ctx);
      const detail = this.loseReason
        ? `${this.loseReason}  •  Score: ${this.score}`
        : `Score: ${this.score}`;
      this.renderOverlay(
        ctx,
        "GAME OVER",
        COLORS.lose,
        detail,
        "ENTER: Restart  |  R: Reset Level"
      );
    }
  }
}
