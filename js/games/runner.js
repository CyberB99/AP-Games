// Park Dash: the kid runs forward. Jump over logs, move away from rocks, collect stars.
GAMES.push({
  id: 'runner', name: 'Park Dash', help: 'Raise hand to jump, move to change lane', color: '#2f9e44',

  // ===== SETTINGS =====
  startSpeed: 0.32,    // how fast things approach; lower = easier
  maxSpeed: 0.6,
  jumpSeconds: 0.95,   // time in the air
  jumpLine: 0.35,      // hand above this part of the screen = jump

  start: function () {
    this.lane = 1; this.pos = 1; this.air = 0; this.wasUp = true; this.items = [];
    this.lives = 3; this.score = 0; this.stars = 0; this.distance = 0;
    this.speed = this.startSpeed; this.wait = 0.5; this.safe = 0; this.clock = 0; this.over = false;
  },

  jump: function () { if (this.air <= 0) { this.air = this.jumpSeconds; Sound.play(520, 0.12); } },

  // 0 on the ground, 1 at the top of a jump
  height: function () {
    if (this.air <= 0) return 0;
    var t = 1 - this.air / this.jumpSeconds;
    return 4 * t * (1 - t);
  },

  // one row: 1 or 2 obstacles, so at least one lane is always free of them
  addRow: function () {
    var lanes = [0, 1, 2].sort(function () { return Math.random() - 0.5; });
    var blocked = Math.random() < 0.4 ? 2 : 1;
    for (var i = 0; i < blocked; i++)
      this.items.push({ lane: lanes[i], z: 1, type: Math.random() < 0.65 ? 'log' : 'rock' });
    if (Math.random() < 0.7) this.items.push({ lane: lanes[2], z: 1, type: 'star' });
  },

  update: function (dt, W, H) {
    var line = H * this.jumpLine;
    var up = Input.raised(line);
    if (up && !this.wasUp) this.jump();     // lower the hand before the next jump
    this.wasUp = up;

    var x = Input.laneX(line);
    if (x !== null) this.lane = x < W * 0.38 ? 0 : x > W * 0.62 ? 2 : 1;
    this.pos += (this.lane - this.pos) * Math.min(1, dt * 12);

    this.clock += dt; this.air -= dt; this.safe -= dt; this.wait -= dt;
    this.speed = Math.min(this.maxSpeed, this.speed + dt * 0.004);
    this.distance += this.speed * dt * 30;
    if (this.wait <= 0) { this.addRow(); this.wait = 0.55 / this.speed; }

    for (var i = this.items.length - 1; i >= 0; i--) {
      var o = this.items[i], before = o.z;
      o.z -= this.speed * dt;
      if (before > 0 && o.z <= 0 && o.lane === this.lane) {      // reached the kid
        if (o.type === 'star') { this.stars++; this.items.splice(i, 1); Sound.play(1100); continue; }
        var cleared = o.type === 'log' && this.height() > 0.3;
        if (!cleared && this.safe <= 0) { this.lives--; this.safe = 1.2; Sound.play(120, 0.35); }
      }
      if (o.z < -0.12) this.items.splice(i, 1);
    }
    this.score = Math.floor(this.distance) + this.stars * 10;
    if (this.lives <= 0) this.over = true;
  },

  // turns lane (0..2) and depth (0 near .. 1 far) into a screen position and size
  place: function (lane, z, W, H) {
    var s = 1 / (1 + z * 4), horizon = H * 0.3, ground = H * 0.84;
    var laneWidth = Math.min(W * 0.27, H * 0.35);
    return { x: W / 2 + (lane - 1) * laneWidth * s, y: horizon + (ground - horizon) * s, s: s, w: laneWidth * s };
  },

  draw: function (ctx, W, H) {
    var self = this, horizon = H * 0.3;
    ctx.fillStyle = '#8fd3ff'; ctx.fillRect(0, 0, W, horizon);
    ctx.fillStyle = '#58b368'; ctx.fillRect(0, horizon, W, H - horizon);
    circle(ctx, W * 0.18, H * 0.16, H * 0.05, '#ffe066');

    // path and lane lines
    var farL = this.place(-0.5, 1.6, W, H), farR = this.place(2.5, 1.6, W, H);
    var nearL = this.place(-0.5, -0.15, W, H), nearR = this.place(2.5, -0.15, W, H);
    this.shape(ctx, '#d9b382', [farL, farR, nearR, nearL]);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
    [0.5, 1.5].forEach(function (lane) {
      var a = self.place(lane, 1.6, W, H), b = self.place(lane, -0.15, W, H);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    // bushes on both sides show movement
    for (var k = 5; k >= 0; k--) {
      var z = (k - (this.distance / 8) % 1) / 4.5;
      [-1.25, 3.25].forEach(function (lane) {
        var p = self.place(lane, z, W, H);
        circle(ctx, p.x, p.y - p.w * 0.25, p.w * 0.3, '#2b8a3e');
      });
    }

    var sorted = this.items.slice().sort(function (a, b) { return b.z - a.z; });
    sorted.forEach(function (o) { if (o.z > 0) self.drawItem(ctx, o, W, H); });
    this.drawKid(ctx, W, H);
    sorted.forEach(function (o) { if (o.z <= 0) self.drawItem(ctx, o, W, H); });

    // jump line
    ctx.fillStyle = this.wasUp ? 'rgba(255,204,0,0.9)' : 'rgba(255,255,255,0.6)';
    for (var x = 0; x < W; x += 40) ctx.fillRect(x, H * this.jumpLine, 22, 3);
    text(ctx, 'JUMP: raise hand above line', 14, H * this.jumpLine - 18, Math.min(W * 0.028, 18), 'left');
  },

  shape: function (ctx, color, points) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
    for (var i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath(); ctx.fill();
  },

  drawItem: function (ctx, o, W, H) {
    var p = this.place(o.lane, o.z, W, H), w = p.w;
    if (o.type === 'log') {
      ctx.fillStyle = '#8d5524'; ctx.fillRect(p.x - w * 0.4, p.y - w * 0.24, w * 0.8, w * 0.24);
      circle(ctx, p.x - w * 0.4, p.y - w * 0.12, w * 0.12, '#e0ac69');
      circle(ctx, p.x - w * 0.4, p.y - w * 0.12, w * 0.05, '#8d5524');
    } else if (o.type === 'rock') {
      this.shape(ctx, '#6c757d', [
        { x: p.x - w * 0.42, y: p.y }, { x: p.x - w * 0.34, y: p.y - w * 0.65 }, { x: p.x - w * 0.05, y: p.y - w * 0.9 },
        { x: p.x + w * 0.32, y: p.y - w * 0.7 }, { x: p.x + w * 0.42, y: p.y }]);
      text(ctx, '!', p.x, p.y - w * 0.4, w * 0.35);
    } else {
      var points = [];
      for (var i = 0; i < 10; i++) {
        var a = i * Math.PI / 5 - Math.PI / 2, r = w * (i % 2 ? 0.09 : 0.2);
        points.push({ x: p.x + Math.cos(a) * r, y: p.y - w * 0.3 + Math.sin(a) * r });
      }
      this.shape(ctx, '#ffd43b', points);
    }
  },

  drawKid: function (ctx, W, H) {
    var p = this.place(this.pos, 0, W, H), u = p.w * 0.16;
    var lift = this.height() * u * 5, y = p.y - lift;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(p.x - u * 1.5, p.y - u * 0.1, u * 3, u * 0.35);      // shadow
    if (this.safe > 0 && Math.floor(this.safe * 10) % 2) return;      // blink after a hit

    var step = this.air > 0 ? 0.5 : Math.sin(this.clock * 14);
    function limb(x1, y1, x2, y2, color) {
      ctx.strokeStyle = color; ctx.lineWidth = u * 0.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    var hip = y - u * 2, neck = y - u * 4.4, raise = this.air > 0 ? u * 2.4 : 0;
    limb(p.x - u * 0.5, hip, p.x - u * 0.7, y - u * 0.3 - Math.max(0, step) * u, '#364fc7');
    limb(p.x + u * 0.5, hip, p.x + u * 0.7, y - u * 0.3 - Math.max(0, -step) * u, '#364fc7');
    limb(p.x - u * 0.8, neck + u * 0.5, p.x - u * 1.8, neck + u * 1.8 + step * u * 0.5 - raise, '#f1c27d');
    limb(p.x + u * 0.8, neck + u * 0.5, p.x + u * 1.8, neck + u * 1.8 - step * u * 0.5 - raise, '#f1c27d');
    ctx.fillStyle = '#ff6b6b'; ctx.fillRect(p.x - u, neck, u * 2, u * 2.5);      // shirt
    ctx.fillStyle = '#ffd43b'; ctx.fillRect(p.x - u * 0.65, neck + u * 0.4, u * 1.3, u * 1.5); // bag
    circle(ctx, p.x, neck - u, u * 1.05, '#3b2314');                             // head seen from behind
  },

  hud: function () { return 'Score ' + this.score + '   Stars ' + this.stars + '   Lives ' + Math.max(0, this.lives); }
});
