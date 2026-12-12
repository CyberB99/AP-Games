GAMES.push({
  id: 'rally', name: 'Air Rally', help: 'Move left and right to return the ball', color: '#1c9cd8',
  target: 5,   // points needed to win

  start: function (W, H) {
    this.me = this.cpu = W / 2; this.points = 0; this.cpuPoints = 0;
    this.rally = 0; this.score = 0; this.over = false; this.serve(W, H);
  },

  serve: function (W, H) {
    this.ball = { x: W / 2, y: H * 0.4, vx: (Math.random() - 0.5) * W * 0.3, vy: H * 0.4 };
    this.pause = 1; this.rally = 0;
  },

  size: function (W, H) { return { w: W * 0.22, h: H * 0.03, r: Math.min(W, H) * 0.035, top: H * 0.17, bottom: H * 0.86 }; },

  update: function (dt, W, H) {
    var s = this.size(W, H), b = this.ball, target = Input.paddleX();
    if (target !== null) this.me += (target - this.me) * Math.min(1, dt * 14);
    if (this.pause > 0) { this.pause -= dt; return; }

    var reach = W * 0.32 * dt;     // computer speed: raise to make it harder
    this.cpu += Math.max(-reach, Math.min(reach, b.x - this.cpu));

    var oldY = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < s.r) { b.x = s.r; b.vx = Math.abs(b.vx); }
    if (b.x > W - s.r) { b.x = W - s.r; b.vx = -Math.abs(b.vx); }

    var mine = s.bottom - s.r, theirs = s.top + s.h + s.r;
    if (b.vy > 0 && oldY <= mine && b.y >= mine && Math.abs(b.x - this.me) < s.w / 2 + s.r) {
      this.bounce(b, this.me, s, W, -1); b.y = mine;
      this.rally++; this.score = Math.max(this.score, this.rally);
    } else if (b.vy < 0 && oldY >= theirs && b.y <= theirs && Math.abs(b.x - this.cpu) < s.w / 2 + s.r) {
      this.bounce(b, this.cpu, s, W, 1); b.y = theirs;
    }

    if (b.y > H + s.r) { this.cpuPoints++; Sound.play(150, 0.3); this.serve(W, H); }
    if (b.y < -s.r) { this.points++; Sound.play(1000, 0.25); this.serve(W, H); }
    if (this.points >= this.target || this.cpuPoints >= this.target) this.over = true;
  },

  bounce: function (b, paddle, s, W, direction) {
    b.vy = direction * Math.abs(b.vy) * 1.05;
    b.vx = (b.x - paddle) / (s.w / 2) * W * 0.32;
    Sound.play(direction < 0 ? 600 : 400);
  },

  draw: function (ctx, W, H) {
    var s = this.size(W, H);
    ctx.fillStyle = '#ff6b6b'; ctx.fillRect(this.cpu - s.w / 2, s.top, s.w, s.h);
    ctx.fillStyle = '#ffcc00'; ctx.fillRect(this.me - s.w / 2, s.bottom, s.w, s.h);
    circle(ctx, this.ball.x, this.ball.y, s.r, '#fff');
  },

  hud: function () { return 'You ' + this.points + '   Computer ' + this.cpuPoints; },
  result: function () { return (this.points > this.cpuPoints ? 'You win!' : 'Computer wins') + '  Longest rally: ' + this.score; }
});
