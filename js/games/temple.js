// Temple Escape: a full-body runner. Jump, duck and step left or right in real life.
// Reuses drawing helpers from Park Dash, so load runner.js before this file.
(function () {
  var runner = GAMES.filter(function (g) { return g.id === 'runner'; })[0];

  GAMES.push(Object.assign({}, runner, {
    id: 'temple', name: 'Temple Escape', help: 'Use your body: jump, duck, step aside', color: '#8d5524',
    body: true,          // tells the console to use body tracking

    // ===== SETTINGS (moves are measured in shoulder widths) =====
    startSpeed: 0.3,
    maxSpeed: 0.48,
    jumpMove: 0.3,       // how far up counts as a jump; lower = easier
    duckMove: 0.55,      // how far down counts as a duck
    sideMove: 0.7,       // how far sideways changes lane

    start: function () {
      runner.start.call(this);
      this.speed = this.startSpeed; this.wait = 1; this.base = null; this.sample = null; this.still = 0;
      this.duck = 0; this.jumps = 0; this.ducks = 0; this.message = '';
    },

    // reads the player and returns false while the game should wait
    control: function (dt, W, H) {
      var state = Input.poseState();
      if (state === 'loading') { this.message = 'Loading body tracking...'; return false; }
      if (state !== 'ready') { this.touchControl(W, H); return true; }

      var b = Input.body();
      if (!b) { this.message = 'Step back so your head and shoulders are visible'; return false; }

      if (!this.base) {      // learn the standing position
        if (b.w > 0.4) { this.message = 'Step back a little'; this.still = 0; return false; }
        if (!this.sample || Math.hypot(b.x - this.sample.x, b.y - this.sample.y) > b.w * 0.2) { this.sample = b; this.still = 0; }
        this.still += dt;
        this.message = 'Stand in the middle and stay still ' + Math.min(100, Math.round(this.still / 1.5 * 100)) + '%';
        if (this.still >= 1.5) this.base = { x: b.x, y: b.y, w: b.w };
        return false;
      }

      var base = this.base, up = (base.y - b.y) / base.w, side = (b.x - base.x) / base.w;
      var jumping = up > this.jumpMove;
      if (jumping && !this.wasUp) this.doJump();
      this.wasUp = jumping;
      if (-up > this.duckMove && this.air <= 0) this.doDuck();
      this.lane = side < -this.sideMove ? 0 : side > this.sideMove ? 2 : 1;

      if (Math.abs(up) < 0.15) {      // slowly follow small changes in posture and distance
        base.y += (b.y - base.y) * Math.min(1, dt * 0.5);
        base.w += (b.w - base.w) * Math.min(1, dt * 0.2);
      }
      return true;
    },

    // used only if body tracking cannot load: touch top, bottom, left or right
    touchControl: function (W, H) {
      var p = Input.pointers()[0];
      var up = !!p && p.y < H * 0.35;
      if (up && !this.wasUp) this.doJump();
      this.wasUp = up;
      if (!p) return;
      if (p.y > H * 0.72) this.doDuck();
      else if (!up) this.lane = p.x < W * 0.38 ? 0 : p.x > W * 0.62 ? 2 : 1;
    },

    doJump: function () { if (this.air <= 0) { this.jumps++; this.duck = 0; this.jump(); } },
    doDuck: function () { if (this.duck <= 0) { this.ducks++; Sound.play(260, 0.12); } this.duck = Math.max(this.duck, 0.7); },

    // one kind of challenge at a time, so there is time to react
    addRow: function () {
      var pick = Math.random(), lanes = [0, 1, 2].sort(function () { return Math.random() - 0.5; });
      if (pick < 0.3) this.items.push({ lane: 1, z: 1, type: 'fire', all: true });
      else if (pick < 0.6) this.items.push({ lane: 1, z: 1, type: 'beam', all: true });
      else {
        this.items.push({ lane: lanes[0], z: 1, type: 'pillar' });
        if (Math.random() < 0.5) this.items.push({ lane: lanes[1], z: 1, type: 'pillar' });
      }
      if (pick >= 0.6) this.items.push({ lane: lanes[2], z: 1, type: 'coin' });
    },

    update: function (dt, W, H) {
      if (!this.control(dt, W, H)) return;
      this.message = '';
      this.pos += (this.lane - this.pos) * Math.min(1, dt * 12);
      this.clock += dt; this.air -= dt; this.duck -= dt; this.safe -= dt; this.wait -= dt;
      this.speed = Math.min(this.maxSpeed, this.speed + dt * 0.002);
      this.distance += this.speed * dt * 30;
      if (this.wait <= 0) { this.addRow(); this.wait = 0.75 / this.speed; }

      for (var i = this.items.length - 1; i >= 0; i--) {
        var o = this.items[i], before = o.z;
        o.z -= this.speed * dt;
        if (before > 0 && o.z <= 0 && (o.all || o.lane === this.lane)) {
          if (o.type === 'coin') { this.stars++; this.items.splice(i, 1); Sound.play(1100); continue; }
          var cleared = (o.type === 'fire' && this.height() > 0.2) || (o.type === 'beam' && this.duck > 0);
          if (!cleared && this.safe <= 0) { this.lives--; this.safe = 1.2; Sound.play(120, 0.35); }
        }
        if (o.z < -0.12) this.items.splice(i, 1);
      }
      this.score = Math.floor(this.distance) + this.stars * 10;
      if (this.lives <= 0) this.over = true;
    },

    // big instruction for the next obstacle
    prompt: function () {
      var next = this.items.filter(function (o) { return o.type !== 'coin' && o.z > 0 && o.z < 0.55; })
        .sort(function (a, b) { return a.z - b.z; })[0];
      if (!next) return '';
      if (next.type === 'fire') return 'JUMP!';
      if (next.type === 'beam') return 'DUCK!';
      var blocked = this.items.filter(function (o) { return o.type === 'pillar' && Math.abs(o.z - next.z) < 0.01; })
        .map(function (o) { return o.lane; });
      var lane = this.lane;
      if (blocked.indexOf(lane) < 0) return '';
      var free = [0, 1, 2].filter(function (l) { return blocked.indexOf(l) < 0; })
        .sort(function (a, b) { return Math.abs(a - lane) - Math.abs(b - lane); })[0];
      return ['STEP LEFT', 'GO TO MIDDLE', 'STEP RIGHT'][free];
    },

    draw: function (ctx, W, H) {
      var self = this, horizon = H * 0.3, t = this.clock || 0, frac = (this.distance / 8) % 1;
      var corner = function (lane, z) { return self.place(lane, z, W, H); };

      // sunset sky with a glowing sun
      var sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, '#2a1b47'); sky.addColorStop(0.55, '#7a3e6b'); sky.addColorStop(1, '#f08c4b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon);
      var sx = W * 0.5, sy = horizon * 0.7, sr = H * 0.055;
      var glow = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 6);
      glow.addColorStop(0, 'rgba(255,225,150,0.9)'); glow.addColorStop(1, 'rgba(255,150,70,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, horizon);
      circle(ctx, sx, sy, sr, '#ffe3a3');

      // distant temple silhouette
      var tx = W * 0.22, tw = W * 0.56, base = horizon - H * 0.03;
      ctx.fillStyle = '#3a2440';
      ctx.beginPath(); ctx.moveTo(tx - W * 0.02, base); ctx.lineTo(tx + tw * 0.5, base - H * 0.16);
      ctx.lineTo(tx + tw + W * 0.02, base); ctx.fill();
      ctx.fillRect(tx, base, tw, H * 0.03);
      for (var c = 0; c < 6; c++) ctx.fillRect(tx + tw * (0.1 + c * 0.16), base - H * 0.1, tw * 0.035, H * 0.1);

      // jungle trees on both sides
      [[0.03, 1], [0.13, 0.75], [0.87, 0.85], [0.97, 1.1]].forEach(function (tr) {
        var x = W * tr[0], h = H * 0.32 * tr[1], b = horizon + H * 0.02;
        ctx.fillStyle = '#12281b'; ctx.fillRect(x - W * 0.01, b - h * 0.7, W * 0.02, h * 0.7);
        circle(ctx, x, b - h * 0.8, h * 0.3, '#1b4429');
        circle(ctx, x - h * 0.2, b - h * 0.6, h * 0.22, '#153822');
        circle(ctx, x + h * 0.2, b - h * 0.6, h * 0.22, '#153822');
      });

      // jungle floor
      var ground = ctx.createLinearGradient(0, horizon, 0, H);
      ground.addColorStop(0, '#2c6b45'); ground.addColorStop(1, '#173b2a');
      ctx.fillStyle = ground; ctx.fillRect(0, horizon, W, H - horizon);

      // drifting leaves and dust
      for (var m = 0; m < 14; m++) {
        var mx = ((m * 0.618 + t * 0.03) % 1) * W;
        var my = H * (0.12 + (m * 0.37) % 0.6) + Math.sin(t * 2 + m) * H * 0.015;
        circle(ctx, mx, my, 2 + (m % 3), 'rgba(255,230,170,0.35)');
      }

      // stone path with tiles that scroll towards the player
      this.shape(ctx, '#b49a74', [corner(-0.5, 1.6), corner(2.5, 1.6), corner(2.5, -0.15), corner(-0.5, -0.15)]);
      for (var k = 0; k < 8; k++) {
        var za = (k - frac) / 5, zb = za + 0.2;
        if (za < -0.15) continue;
        var parity = (k + Math.floor(this.distance / 8)) % 2;
        this.shape(ctx, parity ? '#a58e6a' : '#bca37f',
          [corner(-0.5, za), corner(2.5, za), corner(2.5, zb), corner(-0.5, zb)]);
      }

      // torches with flickering flames
      [-0.9, 2.9].forEach(function (lane) {
        for (var j = 0; j < 7; j++) {
          var z = (j - frac) / 5;
          if (z < -0.1) continue;
          var p = corner(lane, z), w = p.w;
          var fx = p.x + Math.sin(t * 9 + j) * w * 0.03, fy = p.y - w * 1.0 + Math.cos(t * 13 + j) * w * 0.03;
          ctx.fillStyle = '#4a3a2c'; ctx.fillRect(p.x - w * 0.08, p.y - w * 0.8, w * 0.16, w * 0.8);
          ctx.fillStyle = '#2b2119'; ctx.fillRect(p.x - w * 0.2, p.y - w * 0.85, w * 0.4, w * 0.1);
          var g = ctx.createRadialGradient(fx, fy, w * 0.05, fx, fy, w * 1.4);
          g.addColorStop(0, 'rgba(255,170,60,0.6)'); g.addColorStop(1, 'rgba(255,120,30,0)');
          ctx.fillStyle = g; ctx.fillRect(fx - w * 1.4, fy - w * 1.4, w * 2.8, w * 2.8);
          circle(ctx, fx, fy, w * 0.14, '#ff922b');
          circle(ctx, fx, fy + w * 0.02, w * 0.07, '#ffe066');
        }
      });

      var sorted = this.items.slice().sort(function (a, b) { return b.z - a.z; });
      sorted.forEach(function (o) { if (o.z > 0) self.drawItem(ctx, o, W, H); });
      var feet = this.place(this.pos, 0, W, H);
      ctx.save();
      if (this.duck > 0 && this.air <= 0) { ctx.translate(0, feet.y * 0.45); ctx.scale(1, 0.55); }
      this.drawKid(ctx, W, H);
      ctx.restore();
      sorted.forEach(function (o) { if (o.z <= 0) self.drawItem(ctx, o, W, H); });

      // darker edges for atmosphere
      var vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95);
      vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)');
      ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);

      var pw = Math.min(W * 0.22, 220);
      Input.drawPreview(ctx, W - pw - 10, H - pw * 0.75 - 10, pw, pw * 0.75);
      var words = this.message || this.prompt();
      if (words) text(ctx, words, W / 2, H * 0.2, this.message ? Math.min(W * 0.035, 26) : H * 0.1, 'center', '#ffe066');
      if (Input.poseState() === 'failed') text(ctx, 'Body tracking unavailable: touch top, bottom, left or right', W / 2, H * 0.95, Math.min(W * 0.028, 18));
    },

    // explorer kid seen from behind: hat, backpack, scarf, running legs
    drawKid: function (ctx, W, H) {
      var p = this.place(this.pos, 0, W, H), u = p.w * 0.16, t = this.clock || 0;
      var air = this.air > 0, skin = '#c68642', dark = '#2b1a10';
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, u * 1.8, u * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      if (this.safe > 0 && Math.floor(this.safe * 10) % 2) return;

      var run = air ? 0 : Math.sin(t * 16), bob = air ? 0 : Math.abs(Math.cos(t * 16)) * u * 0.3;
      var y = p.y - this.height() * u * 5 - bob;
      var hipY = y - u * 2.2, neckY = y - u * 4.6;

      function limb(x1, y1, x2, y2, w, color) {
        ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }

      // legs and boots
      var feet = air
        ? [[p.x - u * 0.2, y - u * 1.2], [p.x + u * 0.4, y - u * 0.8]]
        : [[p.x - u * 0.5 + run * u * 0.9, y - u * 0.3 - Math.max(0, run) * u * 0.9],
           [p.x + u * 0.5 - run * u * 0.9, y - u * 0.3 - Math.max(0, -run) * u * 0.9]];
      feet.forEach(function (f, i) {
        var hx = p.x + (i ? u * 0.5 : -u * 0.5);
        limb(hx, hipY, f[0], f[1], u * 0.7, '#5b4a3a');
        limb(f[0], f[1], f[0] + u * 0.15, f[1] + u * 0.25, u * 0.85, '#3b2314');
      });

      // backpack (behind the body)
      ctx.fillStyle = '#e8590c'; ctx.fillRect(p.x - u * 1.25, neckY + u * 0.1, u * 2.5, u * 2.4);
      ctx.fillStyle = '#c2410c'; ctx.fillRect(p.x - u * 1.25, neckY + u * 0.1, u * 2.5, u * 0.7);
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(p.x - u * 0.35, neckY + u * 0.9, u * 0.7, u * 0.5);

      // shirt and belt
      ctx.fillStyle = '#d9a441'; ctx.fillRect(p.x - u * 0.95, neckY, u * 1.9, hipY - neckY + u * 0.2);
      ctx.fillStyle = '#4a2c17'; ctx.fillRect(p.x - u * 0.95, hipY - u * 0.5, u * 1.9, u * 0.35);

      // arms: swing when running, up when jumping
      var sy = neckY + u * 0.5;
      var hands = air
        ? [[p.x - u * 1.8, neckY - u * 1.0], [p.x + u * 1.8, neckY - u * 1.0]]
        : [[p.x - u * 1.5 - run * u * 0.4, neckY + u * 1.9 + run * u * 0.3],
           [p.x + u * 1.5 + run * u * 0.4, neckY + u * 1.9 - run * u * 0.3]];
      hands.forEach(function (h, i) {
        limb(p.x + (i ? u * 0.95 : -u * 0.95), sy, h[0], h[1], u * 0.55, '#c9913d');
        circle(ctx, h[0], h[1], u * 0.3, skin);
      });

      // flowing red scarf
      var wave = Math.sin(t * 12) * u * 0.4;
      ctx.fillStyle = '#e03131';
      ctx.beginPath(); ctx.moveTo(p.x - u * 0.6, neckY + u * 0.1); ctx.lineTo(p.x + u * 0.6, neckY + u * 0.1);
      ctx.lineTo(p.x - u * 1.2 + wave, neckY + u * 0.9); ctx.lineTo(p.x - u * 1.6 + wave, neckY + u * 0.6);
      ctx.fill();

      // ponytail, head and hair
      var headY = neckY - u * 0.9;
      circle(ctx, p.x + Math.sin(t * 16) * u * 0.35, neckY - u * 0.4, u * 0.4, dark);
      circle(ctx, p.x, headY, u * 0.95, dark);

      // explorer hat
      var hatY = headY - u * 0.55;
      ctx.fillStyle = '#7a4a24'; ctx.beginPath(); ctx.ellipse(p.x, hatY, u * 1.5, u * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8d5524'; ctx.fillRect(p.x - u * 0.8, hatY - u * 1.0, u * 1.6, u * 1.05);
      ctx.fillStyle = '#e0a030'; ctx.fillRect(p.x - u * 0.8, hatY - u * 0.4, u * 1.6, u * 0.2);
    },

    drawItem: function (ctx, o, W, H) {
      var p = this.place(o.lane, o.z, W, H), w = p.w, t = this.clock || 0;
      if (o.type === 'fire') {
        var glowFire = ctx.createRadialGradient(p.x, p.y - w * 0.5, w * 0.1, p.x, p.y - w * 0.5, w * 2.2);
        glowFire.addColorStop(0, 'rgba(255,140,40,0.55)'); glowFire.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = glowFire; ctx.fillRect(p.x - w * 2.2, p.y - w * 2.7, w * 4.4, w * 2.9);
        ctx.fillStyle = '#4a3b30'; ctx.fillRect(p.x - w * 1.5, p.y - w * 0.2, w * 3, w * 0.2);
        for (var i = -3; i <= 3; i++) {
          var fx = p.x + i * w * 0.22, h = w * (0.45 + 0.18 * Math.sin(t * 12 + i * 1.7));
          var sway = Math.sin(t * 9 + i) * w * 0.05;
          this.shape(ctx, '#ff6b00', [{ x: fx - w * 0.14, y: p.y - w * 0.2 }, { x: fx + sway, y: p.y - w * 0.2 - h }, { x: fx + w * 0.14, y: p.y - w * 0.2 }]);
          this.shape(ctx, '#ffd43b', [{ x: fx - w * 0.07, y: p.y - w * 0.2 }, { x: fx + sway * 0.6, y: p.y - w * 0.2 - h * 0.6 }, { x: fx + w * 0.07, y: p.y - w * 0.2 }]);
        }
      } else if (o.type === 'beam') {
        var bh = w * 0.42, by = p.y - w * 1.25;
        ctx.fillStyle = '#3a2a1b';
        ctx.fillRect(p.x - w * 1.7, by - w * 0.05, w * 0.18, w * 1.3);
        ctx.fillRect(p.x + w * 1.52, by - w * 0.05, w * 0.18, w * 1.3);
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(p.x - w * 1.55, by, w * 3.1, bh);
        ctx.fillStyle = '#d4a72c';
        ctx.fillRect(p.x - w * 1.55, by + bh * 0.12, w * 3.1, bh * 0.12);
        ctx.fillRect(p.x - w * 1.55, by + bh * 0.72, w * 3.1, bh * 0.12);
        for (var s = -2; s <= 2; s++) {      // carved spikes hanging below the beam
          var sx = p.x + s * w * 0.6;
          this.shape(ctx, '#9c8f7e', [{ x: sx - w * 0.12, y: by + bh }, { x: sx + w * 0.12, y: by + bh }, { x: sx, y: by + bh + w * 0.3 }]);
        }
      } else if (o.type === 'pillar') {
        var g = ctx.createLinearGradient(p.x - w * 0.35, 0, p.x + w * 0.35, 0);
        g.addColorStop(0, '#5d5545'); g.addColorStop(0.5, '#a79c86'); g.addColorStop(1, '#6e6453');
        ctx.fillStyle = g; ctx.fillRect(p.x - w * 0.32, p.y - w * 1.2, w * 0.64, w * 1.2);
        ctx.fillStyle = '#c9bfa8';
        ctx.fillRect(p.x - w * 0.42, p.y - w * 1.32, w * 0.84, w * 0.16);
        ctx.fillRect(p.x - w * 0.42, p.y - w * 0.14, w * 0.84, w * 0.14);
        ctx.strokeStyle = 'rgba(40,35,25,0.45)'; ctx.lineWidth = Math.max(1, w * 0.03);
        for (var gi = -1; gi <= 1; gi++) {    // carved grooves
          ctx.beginPath(); ctx.moveTo(p.x + gi * w * 0.16, p.y - w * 1.1); ctx.lineTo(p.x + gi * w * 0.16, p.y - w * 0.25); ctx.stroke();
        }
        circle(ctx, p.x - w * 0.2, p.y - w * 0.9, w * 0.07, '#2f7d3a');   // moss
        circle(ctx, p.x + w * 0.18, p.y - w * 0.5, w * 0.05, '#2f7d3a');
      } else {                               // coin
        var bob = Math.sin(t * 5 + o.z * 10) * w * 0.06, cy = p.y - w * 0.4 + bob;
        circle(ctx, p.x, cy, w * 0.2, '#e8a317');
        circle(ctx, p.x, cy, w * 0.15, '#ffd43b');
        ctx.strokeStyle = '#f59f00'; ctx.lineWidth = w * 0.03;
        ctx.beginPath(); ctx.arc(p.x, cy, w * 0.11, 0, Math.PI * 2); ctx.stroke();
        circle(ctx, p.x - w * 0.07, cy - w * 0.07, w * 0.035, 'rgba(255,255,255,0.8)');
      }
    },

    hud: function () { return 'Score ' + this.score + '   Coins ' + this.stars + '   Lives ' + Math.max(0, this.lives); },
    result: function () { return 'Score ' + this.score + '   Jumps ' + this.jumps + '   Ducks ' + this.ducks; }
  }));
})();
