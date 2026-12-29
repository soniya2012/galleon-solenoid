"use strict";

class Entity {
  constructor(x, y, width, height) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.active = true;
  }

  update(_dt) {}

  draw(_ctx) {}
}

class Galleon extends Entity {
  constructor(x, y) {
    super(x, y, 120, 48);
    this.bobPhase = 0;
  }

  update(dt) {
    this.bobPhase += dt * 1.4;
  }

  draw(ctx) {
    const bobY = this.y + Math.sin(this.bobPhase) * 6;
    const tilt = Math.sin(this.bobPhase * 0.7) * 0.03;

    ctx.save();
    ctx.translate(this.x, bobY);
    ctx.rotate(tilt);

    // Hull
    ctx.fillStyle = CONFIG.COLORS.hull;
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(68, 0);
    ctx.lineTo(48, 28);
    ctx.lineTo(-48, 28);
    ctx.closePath();
    ctx.fill();

    // Hull trim
    ctx.fillStyle = CONFIG.COLORS.hullLight;
    ctx.fillRect(-58, 2, 118, 6);

    // Mast
    ctx.fillStyle = CONFIG.COLORS.hullLight;
    ctx.fillRect(-4, -95, 8, 95);

    // Sail
    ctx.fillStyle = CONFIG.COLORS.sail;
    ctx.beginPath();
    ctx.moveTo(-2, -88);
    ctx.quadraticCurveTo(44, -52, -2, -16);
    ctx.closePath();
    ctx.fill();

    // Solenoid coil rings around the mast
    ctx.strokeStyle = CONFIG.COLORS.coilCyan;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const cy = -34 - i * 13;
      ctx.beginPath();
      ctx.ellipse(0, cy, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
