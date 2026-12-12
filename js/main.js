// Console screens: menu, countdown, game, result.
(function () {
  var canvas = document.getElementById('screen'), ctx = canvas.getContext('2d');
  var intro = document.getElementById('intro'), status = document.getElementById('status');
  var startButton = document.getElementById('start');
  var state = 'intro', game = null, buttons = [], countdown = 0, cooldown = 0, last = 0, W = 1, H = 1;

  function resize() {
    W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight;
    Input.resize(W, H);
    if (state === 'menu') showMenu();
    if (state === 'result') showResult();
    if (state === 'play' || state === 'countdown') buttons = [exitButton()];
  }

  function best(id, score) {
    var value = 0;
    try {
      value = +localStorage.getItem('wave-' + id) || 0;
      if (score > value) { value = score; localStorage.setItem('wave-' + id, value); }
    } catch (e) {}
    return Math.max(value, score || 0);
  }

  function button(x, y, w, h, label, sub, color, action) {
    return { x: x, y: y, w: w, h: h, label: label, sub: sub, color: color, action: action, progress: 0 };
  }

  function showMenu() {
    state = 'menu'; game = null; cooldown = 1; Input.useBody(false);
    var wide = W > H, n = GAMES.length, gap = Math.min(W, H) * 0.04;
    var cols = wide ? Math.ceil(n / 2) : 1, rows = Math.ceil(n / cols);
    var w = (W - gap * (cols + 1)) / cols;
    var h = (H * 0.62 - gap * (rows - 1)) / rows;
    buttons = GAMES.map(function (g, i) {
      return button(gap + (i % cols) * (w + gap), H * 0.2 + Math.floor(i / cols) * (h + gap), w, h,
        g.name, g.help, g.color, function () { startGame(g); });
    });
    if (Input.hasTracker()) {
      var bw = Math.min(W - gap * 2, 320);
      buttons.push(button((W - bw) / 2, H * 0.84, bw, H * 0.11,
        'Control: ' + (Input.mode() === 'hand' ? 'Hand' : 'Motion'), 'Select to switch', '#555e7a',
        function () { Input.toggleMode(); showMenu(); }));
    }
  }

  function exitButton() {
    var w = Math.min(W * 0.2, 150), h = H * 0.1;
    return button(W - w - 10, 10, w, h, 'Menu', game && game.body ? 'Both hands up' : '', '#555e7a', showMenu);
  }

  function startGame(g) {
    game = g; Input.useBody(!!g.body); game.start(W, H); state = 'countdown'; countdown = 3; cooldown = 1;
    buttons = [exitButton()];
  }

  function showResult() {
    state = 'result'; cooldown = 1.5;
    var w = Math.min(W * 0.4, 280), h = H * 0.18, finished = game;
    buttons = [
      button(W / 2 - w - 12, H * 0.65, w, h, 'Play again', finished.body ? 'Raise one hand' : '', finished.color, function () { startGame(finished); }),
      button(W / 2 + 12, H * 0.65, w, h, 'Menu', finished.body ? 'Raise both hands' : '', '#555e7a', showMenu)
    ];
  }

  function press(b) { Sound.play(880, 0.1); b.progress = 0; b.action(); }

  function updateButtons(dt) {
    if (cooldown > 0) { cooldown -= dt; return; }
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      var on = Input.over(b), seconds = CONFIG.holdSeconds;
      var person = game && game.body && Input.body();
      if (person) {      // full-body games: choose by raising hands, as the player stands far away
        on = on || person.up === (state === 'result' ? i + 1 : 2);
        if (state !== 'result') seconds *= 2;
      }
      b.progress = on ? b.progress + dt / seconds : Math.max(0, b.progress - dt);
      if (b.progress >= 1) return press(b);
    }
  }

  function drawButtons() {
    buttons.forEach(function (b) {
      ctx.globalAlpha = 0.85; ctx.fillStyle = b.color; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff';
      ctx.fillRect(b.x, b.y + b.h - 8, b.w * Math.min(1, b.progress), 8);
      var size = Math.min(b.h * 0.3, b.w / b.label.length * 1.5, 34);
      text(ctx, b.label, b.x + b.w / 2, b.y + b.h * (b.sub ? 0.4 : 0.5), size);
      if (b.sub) text(ctx, b.sub, b.x + b.w / 2, b.y + b.h * 0.72, Math.min(size * 0.6, b.w / b.sub.length * 1.8));
    });
  }

  function drawPointers() {
    var r = Math.min(W, H) * 0.025;
    Input.pointers().forEach(function (p) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = r * 0.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
      circle(ctx, p.x, p.y, r, '#ffcc00');
    });
  }

  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (t - last) / 1000);
    if (dt < 0.028) return;     // about 30 frames per second is enough and saves battery
    last = t;

    ctx.fillStyle = '#101a33'; ctx.fillRect(0, 0, W, H);
    if (Input.drawCamera(ctx)) { ctx.fillStyle = 'rgba(10,15,35,0.35)'; ctx.fillRect(0, 0, W, H); }
    if (state === 'intro') return;
    Input.update(dt);

    if (state === 'countdown') { countdown -= dt; if (countdown <= 0) state = 'play'; }
    else if (state === 'play') { game.update(dt, W, H); if (game.over) { best(game.id, game.score); showResult(); } }
    updateButtons(dt);

    if (state === 'menu') {
      text(ctx, 'Wave Console', W / 2, H * 0.09, Math.min(W * 0.08, 48));
      var hint = Input.mode() === 'touch' ? Input.problem() + ' (touch mode)' : 'Hold your hand on a game to select it';
      text(ctx, hint, W / 2, H * 0.16, Math.min(W * 0.035, 20));
    } else if (state === 'countdown' || state === 'play') {
      game.draw(ctx, W, H);
      text(ctx, game.hud(), 14, H * 0.06, Math.min(W * 0.04, 28), 'left');
      if (state === 'countdown') {
        text(ctx, Math.ceil(countdown), W / 2, H / 2, H * 0.2);
        text(ctx, game.help, W / 2, H * 0.68, Math.min(W * 0.045, 28));
      }
    } else if (state === 'result') {
      text(ctx, game.name, W / 2, H * 0.18, Math.min(W * 0.07, 44));
      text(ctx, game.result ? game.result() : 'Score: ' + game.score, W / 2, H * 0.34, Math.min(W * 0.045, 34));
      text(ctx, 'Best: ' + best(game.id, game.score), W / 2, H * 0.46, Math.min(W * 0.045, 30));
    }
    drawButtons();
    drawPointers();
    Input.endFrame();
  }

  // touch and mouse
  canvas.addEventListener('pointerdown', function (e) {
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) return press(b);
    }
    Input.touchStart(e.pointerId, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', function (e) { Input.touchMove(e.pointerId, e.clientX, e.clientY); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (name) {
    canvas.addEventListener(name, function (e) { Input.touchEnd(e.pointerId); });
  });

  // keep the screen awake where the browser supports it
  function stayAwake() {
    if (navigator.wakeLock && state !== 'intro') navigator.wakeLock.request('screen').catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) stayAwake(); });

  startButton.onclick = function () {
    startButton.disabled = true; Sound.unlock();
    var el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
    status.textContent = 'Starting camera...';
    Input.startCamera().then(function (ok) {
      if (!ok) return false;
      status.textContent = 'Loading hand tracking (first time can take a while)...';
      return Input.loadTracker();
    }).then(function () {
      intro.style.display = 'none'; showMenu(); stayAwake();
    });
  };

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
