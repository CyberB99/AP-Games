GAMES.push({
  id: 'fruit', name: 'Fruit Slash', help: 'Swipe fruit, avoid bombs', color: '#f28c28',

  start: function () {
    this.items = []; this.bits = []; this.score = 0; this.lives = 3;
    this.time = CONFIG.roundSeconds; this.wait = 0; this.over = false;
  },

  throwOne: function (W, H, r) {
    var kinds = [['#2f9e44', '#ff6b6b'], ['#f08c00', '#ffd8a8'], ['#e03131', '#fff3bf'], ['#7048e8', '#d0bfff'], ['#f2c200', '#fff9db']];
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    var x = W * (0.15 + Math.random() * 0.7), g = H * 0.6;
    this.items.push({
      x: x, y: H + r, vx: (W / 2 - x) * (0.1 + Math.random() * 0.2),
      vy: -Math.sqrt(2 * g * H * (0.55 + Math.random() * 0.3)),
      bomb: Math.random() < 0.16, skin: kind[0], inside: kind[1]
    });
  },

  update: function (dt, W, H) {
    var r = Math.min(W, H) * 0.085, g = H * 0.6, i, f;
    this.time -= dt; this.wait -= dt;
    if (this.wait <= 0) { this.throwOne(W, H, r); this.wait = 0.8 + Math.random() * 0.6; }

    for (i = this.items.length - 1; i >= 0; i--) {
      f = this.items[i];
      f.vy += g * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y > H + r * 2 && f.vy > 0) { this.items.splice(i, 1); continue; }
      if (f.y < H - r && Input.hit(f.x, f.y, r, 0.35)) {
        this.items.splice(i, 1);
        if (f.bomb) { this.lives--; Sound.play(110, 0.4); this.burst(f.x, f.y, r, '#ff4400', '#ffcc00'); }
        else { this.score++; Sound.play(700 + Math.random() * 300); this.burst(f.x, f.y, r, f.skin, f.inside); }
      }
    }
    for (i = this.bits.length - 1; i >= 0; i--) {
      f = this.bits[i];
      f.vy += g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
      if (f.life <= 0) this.bits.splice(i, 1);
    }
    if (this.time <= 0 || this.lives <= 0) this.over = true;
  },

  // two halves plus a splash of drops
  burst: function (x, y, r, skin, inside) {
    for (var side = -1; side <= 1; side += 2)
      this.bits.push({ x: x, y: y, vx: side * r * 3, vy: -r * 2, r: r, side: side, skin: skin, inside: inside, life: 1.2 });
    for (var i = 0; i < 8; i++)
      this.bits.push({ x: x, y: y, vx: (Math.random() - 0.5) * r * 12, vy: (Math.random() - 0.7) * r * 10, r: r * 0.12, skin: inside, life: 0.7 });
  },

  draw: function (ctx, W, H) {
    var r = Math.min(W, H) * 0.085;
    this.items.forEach(function (f) {
      if (f.bomb) {
        circle(ctx, f.x, f.y, r * 0.9, '#16161d');
        ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = r * 0.12; ctx.stroke();
        circle(ctx, f.x + r * 0.7, f.y - r * 0.9, r * 0.18, '#ffcc00');
        text(ctx, '!', f.x, f.y, r, 'center', '#ff3b30');
      } else {
        circle(ctx, f.x, f.y, r, f.skin);
        circle(ctx, f.x - r * 0.35, f.y - r * 0.35, r * 0.2, 'rgba(255,255,255,0.45)');
      }
    });
    this.bits.forEach(function (b) {
      if (!b.side) return circle(ctx, b.x, b.y, b.r, b.skin);
      var a = b.side < 0 ? Math.PI / 2 : -Math.PI / 2;
      ctx.fillStyle = b.skin; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, a, a + Math.PI); ctx.fill();
      ctx.fillStyle = b.inside; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.78, a, a + Math.PI); ctx.fill();
    });
  },

  hud: function () { return 'Score ' + this.score + '   Lives ' + Math.max(0, this.lives) + '   Time ' + Math.max(0, Math.ceil(this.time)); }
});
