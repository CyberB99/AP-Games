// Sky Dash: an original endless runner. Grab rings, bounce on springs, jump over
// crabs and gaps, and change lanes. All art and characters are original.
GAMES.push({
  id: 'dash', name: 'Sky Dash', help: 'Grab rings, bounce on springs, dodge crabs', color: '#1c7ed6',

  // ===== SETTINGS =====
  startSpeed: 0.34,      // how fast things approach; lower = easier
  maxSpeed: 0.62,
  jumpSeconds: 0.9,      // normal jump time
  springSeconds: 1.6,    // a spring gives a higher, longer jump
  boostSeconds: 3,       // speed boost after 10 rings in a row
  jumpLine: 0.35,        // hand above this part of the screen = jump

  start: function () {
    this.lane = 1; this.pos = 1; this.air = 0; this.airTotal = 1; this.wasUp = true;
    this.items = []; this.lives = 3; this.rings = 0; this.combo = 0; this.score = 0;
    this.distance = 0; this.speed = this.startSpeed; this.wait = 0.6; this.safe = 0;
    this.boost = 0; this.clock = 0; this.over = false;
  },

  jump: function (seconds) { this.air = this.airTotal = seconds; Sound.play(520, 0.12); },

  // 0 on the ground, 1 at the top of a jump
  height: function () {
    if (this.air <= 0) return 0;
    var t = 1 - this.air / this.airTotal;
    return 4 * t * (1 - t);
  },

  // one row of challenge, so there is always a way through
  addRow: function () {
    var pick = Math.random(), lane = Math.floor(Math.random() * 3), i;
    if (pick < 0.35) for (i = 0; i < 5; i++) this.items.push({ lane: lane, z: 1 + i * 0.1, type: 'ring' });
    else if (pick < 0.47) this.items.push({ lane: lane, z: 1, type: 'spring' });
    else if (pick < 0.75) this.items.push({ lane: lane, z: 1, type: 'crab' });
    else if (pick < 0.87) this.items.push({ z: 1, type: 'gap', all: true });
    else {
      this.items.push({ lane: lane, z: 1, type: 'crab' });
      this.items.push({ lane: (lane + 1) % 3, z: 1, type: 'crab' });
    }
  },

  update: function (dt, W, H) {
    var line = H * this.jumpLine, up = Input.raised(line);
    if (up && !this.wasUp && this.air <= 0) this.jump(this.jumpSeconds);
    this.wasUp = up;

    var x = Input.laneX(line);
    if (x !== null) this.lane = x < W * 0.38 ? 0 : x > W * 0.62 ? 2 : 1;
    this.pos += (this.lane - this.pos) * Math.min(1, dt * 12);

    this.clock += dt; this.air -= dt; this.safe -= dt; this.wait -= dt; this.boost -= dt;
    this.speed = Math.min(this.maxSpeed, this.speed + dt * 0.004);
    var now = this.boost > 0 ? this.speed * 1.4 : this.speed;
    this.distance += now * dt * 30;
    if (this.wait <= 0) { this.addRow(); this.wait = 0.6 / this.speed; }

    for (var i = this.items.length - 1; i >= 0; i--) {
      var o = this.items[i], before = o.z;
      o.z -= now * dt;
      if (before > 0 && o.z <= 0 && (o.all || o.lane === this.lane)) {
        if (o.type === 'ring') {
          this.rings++; this.combo++; Sound.play(1200 + this.combo * 20, 0.05);
          if (this.combo >= 10) { this.combo = 0; this.boost = this.boostSeconds; Sound.play(1500, 0.3); }
          this.items.splice(i, 1); continue;
        }
        if (o.type === 'spring') {
          this.air = this.airTotal = this.springSeconds; Sound.play(900, 0.2);
          this.items.splice(i, 1); continue;
        }
        // crabs and gaps: must be in the air to get past
        if (this.height() < 0.3 && this.safe <= 0) {
          this.lives--; this.safe = 1.2; this.combo = 0; Sound.play(120, 0.35);
        }
      }
      if (o.z < -0.15) this.items.splice(i, 1);
    }
    this.score = Math.floor(this.distance) + this.rings * 5;
    if (this.lives <= 0) this.over = true;
  },

  // turns lane (0..2) and depth (0 near .. 1 far) into a screen position and size
  place: function (lane, z, W, H) {
    var s = 1 / (1 + z * 4), horizon = H * 0.3, ground = H * 0.84;
    var laneWidth = Math.min(W * 0.27, H * 0.35);
    return { x: W / 2 + (lane - 1) * laneWidth * s, y: horizon + (ground - horizon) * s, s: s, w: laneWidth * s };
  },

  draw: function (ctx, W, H) {
    var self = this, horizon = H * 0.3, t = this.clock, frac = (this.distance / 8) % 1;
    var corner = function (lane, z) { return self.place(lane, z, W, H); };

    // bright sky, sun, drifting clouds and floating islands
    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#339af0'); sky.addColorStop(1, '#a5d8ff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon);
    circle(ctx, W * 0.8, H * 0.12, H * 0.07, 'rgba(255,243,191,0.9)');
    for (var c = 0; c < 4; c++) {
      var cx = ((c * 0.29 + this.distance / 1200) % 1.2 - 0.1) * W, cy = H * (0.08 + (c % 2) * 0.1);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(cx, cy, W * 0.07, H * 0.03, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (var n = 0; n < 3; n++) {
      var ix = ((n * 0.4 + this.distance / 2500) % 1.3 - 0.15) * W, iy = horizon - H * 0.02;
      ctx.fillStyle = '#8d6e4f';
      ctx.beginPath(); ctx.moveTo(ix - H * 0.12, iy); ctx.lineTo(ix + H * 0.12, iy); ctx.lineTo(ix, iy + H * 0.12); ctx.fill();
      ctx.fillStyle = '#51cf66';
      ctx.beginPath(); ctx.ellipse(ix, iy, H * 0.13, H * 0.025, 0, 0, Math.PI * 2); ctx.fill();
    }

    // sea below the track
    var sea = ctx.createLinearGradient(0, horizon, 0, H);
    sea.addColorStop(0, '#4dabf7'); sea.addColorStop(1, '#1864ab');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, W, H - horizon);

    // track with scrolling tiles and golden rails
    this.shape(ctx, '#e7f5ff', [corner(-0.5, 1.6), corner(2.5, 1.6), corner(2.5, -0.15), corner(-0.5, -0.15)]);
    for (var k = 0; k < 8; k++) {
      var za = (k - frac) / 5, zb = za + 0.2;
      if (za < -0.15) continue;
      var parity = (k + Math.floor(this.distance / 8)) % 2;
      this.shape(ctx, parity ? '#a5d8ff' : '#f8fcff', [corner(-0.5, za), corner(2.5, za), corner(2.5, zb), corner(-0.5, zb)]);
    }
    ctx.strokeStyle = '#fcc419'; ctx.lineWidth = Math.max(3, H * 0.012); ctx.lineCap = 'round';
    [-0.5, 2.5].forEach(function (lane) {
      var a = corner(lane, 1.6), b = corner(lane, -0.15);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });

    // items behind the character, then the character, then items in front
    var sorted = this.items.slice().sort(function (a, b) { return b.z - a.z; });
    sorted.forEach(function (o) { if (o.z > 0) self.drawItem(ctx, o, W, H); });
    this.drawKid(ctx, W, H);
    sorted.forEach(function (o) { if (o.z <= 0) self.drawItem(ctx, o, W, H); });

    var pw = Math.min(W * 0.22, 220);
    Input.drawPreview(ctx, W - pw - 10, H - pw * 0.75 - 10, pw, pw * 0.75);
    if (this.boost > 0) text(ctx, 'BOOST!', W / 2, H * 0.15, Math.min(W * 0.06, 40), 'center', '#ffd43b');
    if (Input.poseState && Input.mode() === 'touch') text(ctx, 'Tap above the line to jump', W / 2, H * 0.95, Math.min(W * 0.028, 18));
  },

  // Zippy: an original blue bird, seen from behind
  drawKid: function (ctx, W, H) {
    var p = this.place(this.pos, 0, W, H), u = p.w * 0.16, t = this.clock;
    var air = this.air > 0, blue = '#1c7ed6', dark = '#1864ab';
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, u * 1.8, u * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    if (this.safe > 0 && Math.floor(this.safe * 10) % 2) return;

    var step = air ? 0 : Math.sin(t * 16);
    var y = p.y - this.height() * u * 6 - (air ? 0 : Math.abs(step) * u * 0.3);
    var bodyY = y - u * 2.4;

    // speed lines and glow while boosting
    if (this.boost > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = u * 0.15; ctx.lineCap = 'round';
      for (var i = 0; i < 4; i++) {
        var ly = y - u * (1 + i * 1.1);
        ctx.beginPath(); ctx.moveTo(p.x - u * 2.8, ly); ctx.lineTo(p.x - u * 4.2, ly); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p.x + u * 2.8, ly); ctx.lineTo(p.x + u * 4.2, ly); ctx.stroke();
      }
      circle(ctx, p.x, bodyY, u * 2.2, 'rgba(255,212,59,0.25)');
    }

    // orange feet that bounce while running
    var fl = air ? -u * 0.5 : -Math.max(0, step) * u * 0.5, fr = air ? -u * 0.5 : -Math.max(0, -step) * u * 0.5;
    ctx.fillStyle = '#ff922b';
    ctx.beginPath(); ctx.ellipse(p.x - u * 0.6, y + fl, u * 0.45, u * 0.25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + u * 0.6, y + fr, u * 0.45, u * 0.25, 0, 0, Math.PI * 2); ctx.fill();

    // wings flap, and lift up when jumping
    var flap = air ? -0.9 : Math.sin(t * 20) * 0.6;
    ctx.fillStyle = '#ffffff';
    [-1, 1].forEach(function (side) {
      ctx.save();
      ctx.translate(p.x + side * u * 1.1, bodyY - u * 0.2);
      ctx.rotate(side * (0.3 + flap));
      ctx.beginPath(); ctx.ellipse(side * u * 0.5, 0, u * 0.7, u * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // body, white tail and head spikes
    ctx.fillStyle = blue; ctx.beginPath(); ctx.ellipse(p.x, bodyY, u * 1.2, u * 1.4, 0, 0, Math.PI * 2); ctx.fill();
    circle(ctx, p.x, bodyY + u * 0.5, u * 0.6, '#e7f5ff');
    ctx.fillStyle = dark; ctx.beginPath();
    ctx.moveTo(p.x - u * 1.1, bodyY - u * 0.4); ctx.lineTo(p.x - u * 1.0, bodyY - u * 2.1); ctx.lineTo(p.x - u * 0.2, bodyY - u * 1.4);
    ctx.lineTo(p.x, bodyY - u * 2.5); ctx.lineTo(p.x + u * 0.3, bodyY - u * 1.5); ctx.lineTo(p.x + u * 1.0, bodyY - u * 2.2);
    ctx.lineTo(p.x + u * 1.1, bodyY - u * 0.4); ctx.fill();
  },

  drawItem: function (ctx, o, W, H) {
    var p = this.place(o.lane === undefined ? 1 : o.lane, o.z, W, H), w = p.w, t = this.clock;
    if (o.type === 'ring') {
      var ry = p.y - w * 0.5 + Math.sin(t * 6 + o.z * 8) * w * 0.05;
      ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = Math.max(2, w * 0.09);
      ctx.beginPath(); ctx.arc(p.x, ry, w * 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1, w * 0.03);
      ctx.beginPath(); ctx.arc(p.x, ry, w * 0.2, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
    } else if (o.type === 'spring') {
      ctx.fillStyle = '#e03131'; ctx.fillRect(p.x - w * 0.32, p.y - w * 0.32, w * 0.64, w * 0.3);
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(p.x - w * 0.42, p.y - w * 0.42, w * 0.84, w * 0.12);
      ctx.fillStyle = '#c92a2a'; ctx.fillRect(p.x - w * 0.22, p.y - w * 0.02, w * 0.44, w * 0.04);
    } else if (o.type === 'crab') {
      var claw = Math.sin(t * 8) * w * 0.05, cy = p.y - w * 0.3;
      ctx.strokeStyle = '#fa5252'; ctx.lineWidth = Math.max(1, w * 0.05); ctx.lineCap = 'round';
      [-1, 1].forEach(function (side) {
        for (var l = 0; l < 3; l++) {
          ctx.beginPath(); ctx.moveTo(p.x + side * w * 0.25, cy + w * 0.05 * l);
          ctx.lineTo(p.x + side * w * (0.5 + l * 0.05), p.y - 0.01 * w); ctx.stroke();
        }
      });
      ctx.fillStyle = '#fa5252'; ctx.beginPath(); ctx.ellipse(p.x, cy, w * 0.32, w * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      circle(ctx, p.x - w * 0.38, cy - w * 0.18 - claw, w * 0.14, '#ff8787');
      circle(ctx, p.x + w * 0.38, cy - w * 0.18 + claw, w * 0.14, '#ff8787');
      circle(ctx, p.x - w * 0.1, cy - w * 0.12, w * 0.07, '#ffffff');
      circle(ctx, p.x + w * 0.1, cy - w * 0.12, w * 0.07, '#ffffff');
    } else if (o.type === 'gap') {
      this.shape(ctx, '#1864ab', [this.place(-0.5, o.z + 0.05, W, H), this.place(2.5, o.z + 0.05, W, H), this.place(2.5, o.z - 0.05, W, H), this.place(-0.5, o.z - 0.05, W, H)]);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(2, w * 0.05);
      var a = this.place(-0.5, o.z, W, H), b = this.place(2.5, o.z, W, H);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  },

  shape: function (ctx, color, points) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
    for (var i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath(); ctx.fill();
  },

  hud: function () { return 'Score ' + this.score + '   Rings ' + this.rings + '   Lives ' + Math.max(0, this.lives); },
  result: function () { return 'Score ' + this.score + '   Rings ' + this.rings; }
});
