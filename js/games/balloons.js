GAMES.push({
  id: 'balloons', name: 'Balloon Pop', help: 'Wave to pop balloons', color: '#e8506e',

  start: function () { this.items = []; this.score = 0; this.time = CONFIG.roundSeconds; this.wait = 0; this.over = false; },

  update: function (dt, W, H) {
    var r = Math.min(W, H) * 0.09;
    this.time -= dt; this.wait -= dt;
    if (this.wait <= 0) {
      this.items.push({ x: r + Math.random() * (W - 2 * r), y: H + r, color: 'hsl(' + Math.floor(Math.random() * 360) + ',85%,58%)' });
      this.wait = 0.9;
    }
    for (var i = this.items.length - 1; i >= 0; i--) {
      var b = this.items[i];
      b.y -= H * 0.18 * dt;
      if (b.y < -r) this.items.splice(i, 1);
      else if (b.y < H - r && Input.hit(b.x, b.y, r)) {
        this.items.splice(i, 1); this.score++; Sound.play(500 + Math.random() * 400);
      }
    }
    if (this.time <= 0) this.over = true;
  },

  draw: function (ctx, W, H) {
    var r = Math.min(W, H) * 0.09;
    this.items.forEach(function (b) {
      circle(ctx, b.x, b.y, r, b.color);
      circle(ctx, b.x - r * 0.35, b.y - r * 0.35, r * 0.2, 'rgba(255,255,255,0.5)');
    });
  },

  hud: function () { return 'Score ' + this.score + '   Time ' + Math.max(0, Math.ceil(this.time)); }
});
