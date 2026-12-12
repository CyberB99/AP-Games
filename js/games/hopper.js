// Sky Hopper: an original vertical jumper. Steer with your hand and bounce up the platforms.
// Art and characters are original.
GAMES.push({
  id: 'hopper', name: 'Sky Hopper', help: 'Move your hand left and right to steer', color: '#20c997',

  // ===== SETTINGS =====
  gravity: 2.4,         // how strongly the hopper falls (times screen height)
  bounce: 1.1,          // normal bounce on a platform
  springBounce: 1.7,    // bounce on a spring
  steer: 12,            // how quickly the hopper follows your hand
  gapMin: 0.12,         // space between platforms (times screen height)
  gapMax: 0.2,
  monsterChance: 0.08,  // chance of a monster on a platform, once high up

  start: function (W, H) {
    this.px = W / 2; this.ph = 0; this.vy = this.bounce * H; this.squash = 0; this.facing = 1;
    this.cam = 0; this.top = 0; this.best = 0; this.score = 0; this.over = false; this.clock = 0;
    this.platforms = [{ x: W / 2 - W * 0.12, h: 0, w: W * 0.24, type: 'static', alive: true, spring: false, monster: false, dir: 1 }];
    this.generate(W, H);
  },

  // adds platforms above the camera and removes the ones far below
  generate: function (W, H) {
    while (this.top < this.cam + H * 1.6) {
      this.top += H * (this.gapMin + Math.random() * (this.gapMax - this.gapMin));
      var h = this.top, r = Math.random(), type = 'static';
      if (h > H * 2 && r < 0.18) type = 'move';
      else if (h > H * 1.5 && r < 0.3) type = 'break';
      var spring = type === 'static' && Math.random() < 0.1;
      this.platforms.push({
        x: W * 0.06 + Math.random() * (W * 0.88 - W * 0.24), h: h, w: W * 0.24, type: type, alive: true, spring: spring,
        monster: h > H * 3 && type === 'static' && !spring && Math.random() < this.monsterChance,
        dir: Math.random() < 0.5 ? -1 : 1
      });
    }
    var cut = this.cam - H;
    this.platforms = this.platforms.filter(function (p) { return p.h > cut && p.alive; });
  },

  screenY: function (h, H) { return H * 0.8 - (h - this.cam); },

  update: function (dt, W, H) {
    this.clock += dt;
    var target = Input.paddleX();
    if (target !== null) {
      this.facing = target < this.px ? -1 : 1;
      this.px += (target - this.px) * Math.min(1, dt * this.steer);
    }
    this.px = Math.max(W * 0.04, Math.min(W * 0.96, this.px));

    var prevH = this.ph;
    this.vy -= this.gravity * H * dt;
    this.ph += this.vy * dt;
    this.squash = Math.max(0, this.squash - dt * 4);

    // moving platforms slide sideways
    this.platforms.forEach(function (p) {
      if (p.type !== 'move') return;
      p.x += p.dir * W * 0.18 * dt;
      if (p.x < 0) { p.x = 0; p.dir = 1; }
      if (p.x > W - p.w) { p.x = W - p.w; p.dir = -1; }
    });

    // landing on a platform while falling
    if (this.vy < 0) {
      for (var i = 0; i < this.platforms.length; i++) {
        var p = this.platforms[i];
        if (!p.alive) continue;
        if (prevH >= p.h && this.ph <= p.h && this.px >= p.x && this.px <= p.x + p.w) {
          this.ph = p.h;
          this.vy = (p.spring ? this.springBounce : this.bounce) * H;
          this.squash = 1;
          Sound.play(p.spring ? 1000 : 700, 0.08);
          if (p.type === 'break') p.alive = false;
          break;
        }
      }
    }

    // monsters: stomp them from above, or touching them from the side costs the game
    for (var j = 0; j < this.platforms.length; j++) {
      var m = this.platforms[j];
      if (!m.monster || !m.alive) continue;
      var mx = m.x + m.w / 2, mTop = m.h + H * 0.07;
      if (Math.abs(this.px - mx) < W * 0.09 && this.ph < mTop && this.ph > m.h - H * 0.01) {
        if (this.vy < 0 && prevH >= mTop) {
          m.monster = false; this.vy = this.bounce * H * 0.8; this.squash = 1; Sound.play(600, 0.15);
        } else {
          this.over = true;
        }
      }
    }

    // camera follows the hopper upwards only
    if (this.ph > this.cam + H * 0.4) this.cam = this.ph - H * 0.4;
    if (this.ph < this.cam - H * 0.2) this.over = true;     // fell off the bottom

    this.best = Math.max(this.best, this.ph);
    this.score = Math.round(this.best / H * 100);
    this.generate(W, H);
  },

  draw: function (ctx, W, H) {
    var self = this, t = this.clock;

    // sky and drifting clouds
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#74c0fc'); sky.addColorStop(1, '#d3f9d8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (var c = 0; c < 6; c++) {
      var cy = H * ((((c * 0.19 + this.cam / (H * 2.5)) % 1) + 1) % 1);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.ellipse(W * ((c * 0.37) % 1), cy, W * 0.1, H * 0.025, 0, 0, Math.PI * 2); ctx.fill();
    }

    // platforms, springs and monsters
    this.platforms.forEach(function (p) {
      if (!p.alive) return;
      var y = self.screenY(p.h, H), ph = H * 0.022;
      if (y > H + 60 || y < -60) return;
      var color = p.type === 'move' ? '#4dabf7' : p.type === 'break' ? '#a0724a' : '#51cf66';
      var top = p.type === 'move' ? '#1c7ed6' : p.type === 'break' ? '#7a5234' : '#2f9e44';
      ctx.fillStyle = color; ctx.fillRect(p.x, y - ph, p.w, ph);
      ctx.fillStyle = top; ctx.fillRect(p.x, y - ph, p.w, ph * 0.35);
      if (p.type === 'break') {
        ctx.strokeStyle = '#4a3320'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x + p.w * 0.3, y - ph); ctx.lineTo(p.x + p.w * 0.4, y); ctx.lineTo(p.x + p.w * 0.6, y - ph * 0.5); ctx.stroke();
      }
      if (p.type === 'move') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(p.x + p.w * 0.1, y - ph * 0.5); ctx.lineTo(p.x + p.w * 0.2, y - ph * 0.9); ctx.lineTo(p.x + p.w * 0.2, y - ph * 0.1); ctx.fill();
      }
      if (p.spring) {
        ctx.fillStyle = '#e03131'; ctx.fillRect(p.x + p.w * 0.4, y - ph - H * 0.02, p.w * 0.2, H * 0.02);
        ctx.fillStyle = '#ffd43b'; ctx.fillRect(p.x + p.w * 0.37, y - ph - H * 0.025, p.w * 0.26, H * 0.006);
      }
      if (p.monster) {
        var mx = p.x + p.w / 2, my = y - ph - H * 0.035, r = H * 0.03;
        circle(ctx, mx, my, r, '#9c36b5');
        circle(ctx, mx - r * 0.35, my - r * 0.2, r * 0.3, '#ffffff'); circle(ctx, mx + r * 0.35, my - r * 0.2, r * 0.3, '#ffffff');
        circle(ctx, mx - r * 0.3, my - r * 0.15, r * 0.13, '#000000'); circle(ctx, mx + r * 0.4, my - r * 0.15, r * 0.13, '#000000');
      }
    });

    this.drawHopper(ctx, W, H, t);
    var vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  },

  // Hopsy: an original orange creature with antennae and big eyes
  drawHopper: function (ctx, W, H, t) {
    var R = H * 0.035, x = this.px, y = this.screenY(this.ph, H);
    var sx = 1 + this.squash * 0.25, sy = 1 - this.squash * 0.2;
    ctx.save();
    ctx.translate(x, y); ctx.scale(sx, sy);
    ctx.fillStyle = '#4a3b2a';   // feet
    ctx.fillRect(-R * 0.6, -R * 0.1, R * 0.45, R * 0.2); ctx.fillRect(R * 0.15, -R * 0.1, R * 0.45, R * 0.2);
    ctx.strokeStyle = '#ff922b'; ctx.lineWidth = Math.max(2, R * 0.12); ctx.lineCap = 'round';
    var wave = Math.sin(t * 8) * R * 0.2;   // antennae wobble
    ctx.beginPath(); ctx.moveTo(-R * 0.4, -R * 1.9); ctx.lineTo(-R * 0.6 + wave, -R * 2.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(R * 0.4, -R * 1.9); ctx.lineTo(R * 0.6 - wave, -R * 2.5); ctx.stroke();
    circle(ctx, -R * 0.6 + wave, -R * 2.6, R * 0.14, '#ffd43b');
    circle(ctx, R * 0.6 - wave, -R * 2.6, R * 0.14, '#ffd43b');
    circle(ctx, 0, -R * 1.1, R, '#ff922b');   // body
    circle(ctx, -R * 0.35, -R * 1.3, R * 0.32, '#ffffff'); circle(ctx, R * 0.35, -R * 1.3, R * 0.32, '#ffffff');
    var look = this.facing * R * 0.12;        // pupils look where you are moving
    circle(ctx, -R * 0.35 + look, -R * 1.3, R * 0.15, '#222222'); circle(ctx, R * 0.35 + look, -R * 1.3, R * 0.15, '#222222');
    ctx.strokeStyle = '#7a2e0e'; ctx.lineWidth = Math.max(1, R * 0.08);
    ctx.beginPath(); ctx.arc(0, -R * 0.85, R * 0.35, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
  },

  hud: function () { return 'Height ' + this.score; },
  result: function () { return 'Height ' + this.score + '   Best ' + this.score; }
});
