// Small helpers shared by all games. Games add themselves to the GAMES list.
var GAMES = [];

var Sound = (function () {
  var audio = null;
  return {
    unlock: function () {
      var A = window.AudioContext || window.webkitAudioContext;
      if (A && !audio) audio = new A();
      if (audio && audio.resume) audio.resume();
    },
    play: function (freq, seconds) {
      if (!audio) return;
      var o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; g.gain.value = 0.15;
      o.connect(g); g.connect(audio.destination);
      o.start(0); o.stop(audio.currentTime + (seconds || 0.08));
    }
  };
})();

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function text(ctx, value, x, y, size, align, color) {
  ctx.font = 'bold ' + Math.round(size) + 'px sans-serif';
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 8); ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color || '#fff'; ctx.fillText(value, x, y);
}
