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
      var self = this, horizon = H * 0.3;
      ctx.fillStyle = '#2b1d3a'; ctx.fillRect(0, 0, W, horizon);
      ctx.fillStyle = '#1f4d36'; ctx.fillRect(0, horizon, W, H - horizon);
      circle(ctx, W * 0.82, H * 0.17, H * 0.05, '#f1e9d2');
      var corner = function (lane, z) { return self.place(lane, z, W, H); };
      this.shape(ctx, '#a8977a', [corner(-0.5, 1.6), corner(2.5, 1.6), corner(2.5, -0.15), corner(-0.5, -0.15)]);
      ctx.strokeStyle = 'rgba(60,45,30,0.5)'; ctx.lineWidth = 3;
      for (var k = 6; k >= 0; k--) {       // stone slabs and torches show movement
        var z = (k - (this.distance / 8) % 1) / 5;
        var a = corner(-0.5, z), b = corner(2.5, z);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        [-0.9, 2.9].forEach(function (lane) {
          var p = corner(lane, z);
          ctx.fillStyle = '#6b5a45'; ctx.fillRect(p.x - p.w * 0.08, p.y - p.w * 0.8, p.w * 0.16, p.w * 0.8);
          circle(ctx, p.x, p.y - p.w * 0.9, p.w * 0.13, '#ff922b');
        });
      }

      var sorted = this.items.slice().sort(function (a, b) { return b.z - a.z; });
      sorted.forEach(function (o) { if (o.z > 0) self.drawItem(ctx, o, W, H); });
      var feet = this.place(this.pos, 0, W, H);
      ctx.save();
      if (this.duck > 0 && this.air <= 0) { ctx.translate(0, feet.y * 0.45); ctx.scale(1, 0.55); }
      this.drawKid(ctx, W, H);
      ctx.restore();
      sorted.forEach(function (o) { if (o.z <= 0) self.drawItem(ctx, o, W, H); });

      var pw = Math.min(W * 0.22, 220);
      Input.drawPreview(ctx, W - pw - 10, H - pw * 0.75 - 10, pw, pw * 0.75);
      var words = this.message || this.prompt();
      if (words) text(ctx, words, W / 2, H * 0.2, this.message ? Math.min(W * 0.035, 26) : H * 0.1, 'center', '#ffe066');
      if (Input.poseState() === 'failed') text(ctx, 'Body tracking unavailable: touch top, bottom, left or right', W / 2, H * 0.95, Math.min(W * 0.028, 18));
    },

    drawItem: function (ctx, o, W, H) {
      var p = this.place(o.lane, o.z, W, H), w = p.w;
      if (o.type === 'fire') {
        ctx.fillStyle = '#3a2618'; ctx.fillRect(p.x - w * 1.5, p.y - w * 0.08, w * 3, w * 0.1);
        for (var i = -6; i <= 6; i++)
          this.shape(ctx, i % 2 ? '#ff922b' : '#ff5722', [
            { x: p.x + w * (i * 0.23 - 0.12), y: p.y - w * 0.05 }, { x: p.x + w * i * 0.23, y: p.y - w * (i % 2 ? 0.28 : 0.4) },
            { x: p.x + w * (i * 0.23 + 0.12), y: p.y - w * 0.05 }]);
      } else if (o.type === 'beam') {
        ctx.fillStyle = '#5c4630';
        ctx.fillRect(p.x - w * 1.5, p.y - w * 1.25, w * 3, w * 0.4);
        ctx.fillRect(p.x - w * 1.65, p.y - w * 1.25, w * 0.16, w * 1.25);
        ctx.fillRect(p.x + w * 1.49, p.y - w * 1.25, w * 0.16, w * 1.25);
      } else if (o.type === 'pillar') {
        ctx.fillStyle = '#7d7461'; ctx.fillRect(p.x - w * 0.32, p.y - w * 1.2, w * 0.64, w * 1.2);
        ctx.fillStyle = '#9c927c';
        ctx.fillRect(p.x - w * 0.42, p.y - w * 1.32, w * 0.84, w * 0.16);
        ctx.fillRect(p.x - w * 0.42, p.y - w * 0.14, w * 0.84, w * 0.14);
      } else {
        circle(ctx, p.x, p.y - w * 0.3, w * 0.15, '#ffd43b');
        circle(ctx, p.x, p.y - w * 0.3, w * 0.08, '#f59f00');
      }
    },

    hud: function () { return 'Score ' + this.score + '   Coins ' + this.stars + '   Lives ' + Math.max(0, this.lives); },
    result: function () { return 'Score ' + this.score + '   Jumps ' + this.jumps + '   Ducks ' + this.ducks; }
  }));
})();
