/**
 * High-DPI HTML5 Canvas European Roulette Wheel with orbiting ball physics.
 */
class RouletteWheel {
  static NUMBERS = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
  ];

  static RED_NUMBERS = new Set([
    1, 3, 5, 7, 9, 12, 14, 16, 18,
    19, 21, 23, 25, 27, 30, 32, 34, 36
  ]);

  static getColor(num) {
    if (num === 0) return 'green';
    return RouletteWheel.RED_NUMBERS.has(num) ? 'red' : 'black';
  }

  constructor(canvas, { onTick } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onTick = onTick || (() => {});
    this.wheelAngle = -Math.PI / 2;
    this.ballAngle = -Math.PI / 2;
    this.ballRadiusFactor = 0.62; // 0.84 = outer track, 0.62 = pocket rest
    this.showBall = false;
    this.isSpinning = false;

    this._setupDPI();
    this.draw();

    window.addEventListener('resize', () => {
      this._setupDPI();
      this.draw();
    });
  }

  _setupDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 440;
    this.canvas.width = size * dpr;
    this.canvas.height = size * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.size = size;
    this.cx = size / 2;
    this.cy = size / 2;
    this.radius = size / 2 - 8;
  }

  spinTo(targetNumber, durationMs = 4800) {
    if (this.isSpinning) return Promise.resolve(targetNumber);

    const targetIndex = RouletteWheel.NUMBERS.indexOf(targetNumber);
    if (targetIndex === -1) return Promise.reject(new Error('Invalid roulette number'));

    this.isSpinning = true;
    this.showBall = true;

    const slice = (Math.PI * 2) / RouletteWheel.NUMBERS.length;
    const startWheelAngle = this.wheelAngle;
    const wheelTurns = 3 + Math.random() * 1.5;
    const endWheelAngle = startWheelAngle + wheelTurns * Math.PI * 2;

    const totalBallOrbits = 7 + Math.floor(Math.random() * 2);
    const initialOffset = (Math.random() - 0.5) * Math.PI;
    const startTime = performance.now();
    let lastTickStep = -1;

    const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    return new Promise((resolve) => {
      const frame = (now) => {
        const elapsed = now - startTime;
        const t = Math.min(elapsed / durationMs, 1);

        // Wheel rotates clockwise smoothly
        this.wheelAngle = startWheelAngle + (endWheelAngle - startWheelAngle) * easeOutCubic(t);

        // Ball orbits counter-clockwise and converges exactly to target pocket
        const pocketWorldAngle = this.wheelAngle + targetIndex * slice;
        const orbitProgress = easeOutQuart(t);
        const remainingOrbit = (1 - orbitProgress) * (-totalBallOrbits * Math.PI * 2 + initialOffset);
        this.ballAngle = pocketWorldAngle + remainingOrbit;

        // Ball drops from outer track (0.85) into pocket (0.61) between t=0.58 and t=0.88
        if (t < 0.58) {
          this.ballRadiusFactor = 0.85;
        } else if (t < 0.88) {
          const dropT = (t - 0.58) / 0.30;
          const easedDrop = easeOutCubic(dropT);
          this.ballRadiusFactor = 0.85 - (0.85 - 0.61) * easedDrop;
        } else {
          // Subtle pocket bounce
          const bounceT = (t - 0.88) / 0.12;
          const bounce = Math.sin(bounceT * Math.PI * 2) * 0.015 * (1 - bounceT);
          this.ballRadiusFactor = 0.61 + bounce;
        }

        // Trigger tick sound as ball crosses pocket frets
        const relAngle = Math.abs(remainingOrbit);
        const tickStep = Math.floor(relAngle / slice);
        if (t < 0.92 && tickStep !== lastTickStep) {
          lastTickStep = tickStep;
          this.onTick();
        }

        this.draw();

        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          this.wheelAngle = endWheelAngle % (Math.PI * 2);
          this.ballAngle = this.wheelAngle + targetIndex * slice;
          this.ballRadiusFactor = 0.61;
          this.isSpinning = false;
          this.draw();
          resolve(targetNumber);
        }
      };

      requestAnimationFrame(frame);
    });
  }

  draw() {
    const { ctx, cx, cy, radius, size } = this;
    const nums = RouletteWheel.NUMBERS;
    const slice = (Math.PI * 2) / nums.length;

    ctx.clearRect(0, 0, size, size);

    // 1. Outer mahogany rim
    const rimGrad = ctx.createRadialGradient(cx, cy, radius * 0.78, cx, cy, radius);
    rimGrad.addColorStop(0, '#4a2210');
    rimGrad.addColorStop(0.65, '#6e3418');
    rimGrad.addColorStop(0.92, '#3a1a0b');
    rimGrad.addColorStop(1, '#d4af37');

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    // 2. Ball track groove
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = '#1b1410';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Numbered pockets
    const outerPocketR = radius * 0.78;
    const innerPocketR = radius * 0.50;

    for (let i = 0; i < nums.length; i++) {
      const num = nums[i];
      const startA = this.wheelAngle + (i - 0.5) * slice;
      const endA = this.wheelAngle + (i + 0.5) * slice;
      const midA = this.wheelAngle + i * slice;

      const color = RouletteWheel.getColor(num);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(startA) * innerPocketR, cy + Math.sin(startA) * innerPocketR);
      ctx.arc(cx, cy, outerPocketR, startA, endA);
      ctx.lineTo(cx + Math.cos(endA) * innerPocketR, cy + Math.sin(endA) * innerPocketR);
      ctx.arc(cx, cy, innerPocketR, endA, startA, true);
      ctx.closePath();

      if (color === 'green') ctx.fillStyle = '#147a44';
      else if (color === 'red') ctx.fillStyle = '#c82333';
      else ctx.fillStyle = '#151817';

      ctx.fill();

      // Gold pocket fret divider
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Number label
      ctx.save();
      ctx.translate(cx + Math.cos(midA) * (radius * 0.70), cy + Math.sin(midA) * (radius * 0.70));
      ctx.rotate(midA + Math.PI / 2);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), 0, 0);
      ctx.restore();
    }

    // 4. Inner pocket ring & cone
    const coneGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, innerPocketR);
    coneGrad.addColorStop(0, '#f5d76e');
    coneGrad.addColorStop(0.28, '#9c7a16');
    coneGrad.addColorStop(0.6, '#261409');
    coneGrad.addColorStop(1, '#120a05');

    ctx.beginPath();
    ctx.arc(cx, cy, innerPocketR, 0, Math.PI * 2);
    ctx.fillStyle = coneGrad;
    ctx.fill();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 5. Rotating turret spokes
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.wheelAngle);
    ctx.strokeStyle = 'rgba(245, 215, 110, 0.65)';
    ctx.lineWidth = 3;
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (radius * 0.36), Math.sin(a) * (radius * 0.36));
      ctx.stroke();
    }
    ctx.restore();

    // 6. Ball
    if (this.showBall) {
      const br = radius * this.ballRadiusFactor;
      const bx = cx + Math.cos(this.ballAngle) * br;
      const by = cy + Math.sin(this.ballAngle) * br;

      // Shadow
      ctx.beginPath();
      ctx.arc(bx + 2, by + 2, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fill();

      // Pearl ivory ball
      const ballGrad = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 7.5);
      ballGrad.addColorStop(0, '#ffffff');
      ballGrad.addColorStop(0.7, '#e2e6ea');
      ballGrad.addColorStop(1, '#9aa2ab');

      ctx.beginPath();
      ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();
    }
  }
}

window.RouletteWheel = RouletteWheel;
