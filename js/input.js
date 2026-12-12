// Camera, hand tracking, simple motion detection and touch, behind one interface.
var Input = (function () {
  var video, cameraOn = false, problem = '';
  var tracker = null, trackerPromise = null, preferHand = true, errors = 0;
  var hands = [], touches = {};
  var view = { x: 0, y: 0, w: 1, h: 1 }, screenW = 1, screenH = 1;
  var pose = null, poseStatus = 'off', bodyOn = false, bodyData = null;
  var lastFrame = -1, nextDetect = 0;

  var MW = 80, MH = 60;
  var small = document.createElement('canvas'); small.width = MW; small.height = MH;
  var sctx = small.getContext('2d', { willReadFrequently: true });
  var previous = null, motion = new Uint8Array(MW * MH);

  function mode() {
    if (!cameraOn) return 'touch';
    return tracker && preferHand ? 'hand' : 'motion';
  }

  function startCamera() {
    video = document.getElementById('cam');
    return new Promise(function (done) {
      if (cameraOn) return done(true);
      function fail(err) {
        var name = (err && err.name) || '';
        if (window.isSecureContext === false) problem = 'Open the game from an https:// link';
        else if (/NotAllowed|Security/.test(name)) problem = 'Camera permission is blocked';
        else if (/NotFound/.test(name)) problem = 'No camera found';
        else if (/NotReadable/.test(name)) problem = 'Camera is busy, close other apps';
        else problem = 'Camera unavailable ' + name;
        done(false);
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail();
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false })
        .then(function (stream) {
          video.srcObject = stream;
          var p = video.play(); if (p) p.catch(function () {});
          cameraOn = true; problem = ''; done(true);
        }, fail);
    });
  }

  function loadTracker() {
    if (trackerPromise) return trackerPromise;
    var load = import(CONFIG.mediapipe + '/vision_bundle.mjs').then(function (vision) {
      return vision.FilesetResolver.forVisionTasks(CONFIG.mediapipe + '/wasm').then(function (files) {
        function create(delegate) {
          return vision.HandLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: CONFIG.handModel, delegate: delegate },
            runningMode: 'VIDEO', numHands: 2
          });
        }
        return create('GPU').catch(function () { return create('CPU'); });
      });
    });
    var timeout = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('timeout')); }, CONFIG.loadTimeoutSeconds * 1000);
    });
    trackerPromise = Promise.race([load, timeout]).then(function (t) { tracker = t; return true; })
      .catch(function (e) { console.warn('Hand tracking unavailable:', e); return false; });
    return trackerPromise;
  }

  // body tracking, loaded only when a game needs it
  function loadPose() {
    if (poseStatus === 'loading' || poseStatus === 'ready') return;
    if (!cameraOn) { poseStatus = 'failed'; return; }
    poseStatus = 'loading';
    var load = import(CONFIG.mediapipe + '/vision_bundle.mjs').then(function (vision) {
      return vision.FilesetResolver.forVisionTasks(CONFIG.mediapipe + '/wasm').then(function (files) {
        function create(delegate) {
          return vision.PoseLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: CONFIG.poseModel, delegate: delegate },
            runningMode: 'VIDEO', numPoses: 1
          });
        }
        return create('GPU').catch(function () { return create('CPU'); });
      });
    });
    var timeout = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('timeout')); }, CONFIG.loadTimeoutSeconds * 1000);
    });
    Promise.race([load, timeout]).then(function (t) { pose = t; poseStatus = 'ready'; })
      .catch(function (e) { console.warn('Body tracking unavailable:', e); poseStatus = 'failed'; });
  }

  function useBody(on) {
    if (on !== bodyOn) { hands = []; bodyData = null; previous = null; motion.fill(0); }
    bodyOn = on;
    if (on) loadPose();
  }

  // reads shoulder position and counts raised hands
  function detectPose(now) {
    try {
      var person = (pose.detectForVideo(video, now).landmarks || [])[0];
      var seen = function (p) { return p && (p.visibility === undefined || p.visibility > 0.5); };
      if (person && seen(person[11]) && seen(person[12])) {
        var a = person[11], b = person[12], aspect = video.videoWidth / video.videoHeight;
        var shoulderY = (a.y + b.y) / 2;
        var up = [person[15], person[16]].filter(function (p) { return seen(p) && p.y < shoulderY; }).length;
        bodyData = { up: up, x: (1 - (a.x + b.x) / 2) * aspect, y: (a.y + b.y) / 2,      // mirrored
                     w: Math.hypot((a.x - b.x) * aspect, a.y - b.y), t: now };
      }
      errors = 0;
    } catch (e) {
      if (++errors > 5) { console.warn(e); pose = null; poseStatus = 'failed'; hands = []; }
    }
  }

  function body() { return bodyData && performance.now() - bodyData.t < 700 ? bodyData : null; }

  function drawPreview(ctx, x, y, w, h) {
    if (!cameraOn || !video.videoWidth) return;
    ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h); ctx.restore();
  }

  function resize(w, h) { screenW = w; screenH = h; }

  // draws the mirrored camera picture so that it fills the screen
  function drawCamera(ctx) {
    if (!cameraOn || !video.videoWidth) return false;
    var s = Math.max(screenW / video.videoWidth, screenH / video.videoHeight);
    view.w = video.videoWidth * s; view.h = video.videoHeight * s;
    view.x = (screenW - view.w) / 2; view.y = (screenH - view.h) / 2;
    ctx.save(); ctx.translate(screenW, 0); ctx.scale(-1, 1);
    ctx.drawImage(video, view.x, view.y, view.w, view.h); ctx.restore();
    return true;
  }

  function clamp(v, max) { return Math.max(0, Math.min(max, v)); }

  // turns fingertip points (0..1 in the camera picture) into screen pointers
  function setHands(tips, now) {
    var old = hands.slice();
    hands = tips.map(function (tip) {
      var nx = 0.5 + (0.5 - tip.x) * CONFIG.reach;     // mirrored
      var ny = 0.5 + (tip.y - 0.5) * CONFIG.reach;
      var x = clamp(view.x + view.w * nx, screenW);
      var y = clamp(view.y + view.h * ny, screenH);
      var best = -1, bestD = screenH * 0.5;            // match to the same hand as before
      for (var i = 0; i < old.length; i++) {
        var d = Math.hypot(old[i].x - x, old[i].y - y);
        if (d < bestD) { best = i; bestD = d; }
      }
      var prev = best >= 0 ? old.splice(best, 1)[0] : null;
      var dt = prev ? Math.max(0.01, (now - prev.t) / 1000) : 1;
      return { x: x, y: y, px: prev ? prev.x : x, py: prev ? prev.y : y, t: now,
               speed: prev ? bestD / screenH / dt : 0 };
    });
  }

  function detectHands(now) {
    try {
      var result = tracker.detectForVideo(video, now);
      setHands((result.landmarks || []).map(function (hand) { return hand[8]; }), now);   // 8 = index fingertip
      errors = 0;
    } catch (e) {
      if (++errors > 5) { console.warn(e); tracker = null; hands = []; }
    }
  }

  function detectMotion() {
    sctx.save(); sctx.translate(MW, 0); sctx.scale(-1, 1);
    sctx.drawImage(video, 0, 0, MW, MH); sctx.restore();
    var data = sctx.getImageData(0, 0, MW, MH).data;
    var now = new Uint8Array(MW * MH), changed = 0;
    for (var i = 0; i < MW * MH; i++) {
      var j = i * 4;
      now[i] = (data[j] + data[j + 1] + data[j + 2]) / 3;
      motion[i] = previous && Math.abs(now[i] - previous[i]) > CONFIG.pixelChange ? 1 : 0;
      changed += motion[i];
    }
    if (changed > MW * MH * 0.5) motion.fill(0);   // tablet bumped or lights switched
    previous = now;
  }

  // call once per screen frame, before the game update
  function update(dt) {
    for (var id in touches) {
      var t = touches[id];
      t.speed = Math.hypot(t.x - t.px, t.y - t.py) / screenH / Math.max(dt, 0.01);
    }
    if (!cameraOn || video.readyState < 2 || video.currentTime === lastFrame) return;
    var now = performance.now();
    if (bodyOn && pose) {
      if (now < nextDetect) return;
      lastFrame = video.currentTime;
      detectPose(now);
      nextDetect = now + Math.max(40, (performance.now() - now) * 1.5);
    } else if (mode() === 'hand') {
      if (now < nextDetect) return;
      lastFrame = video.currentTime;
      detectHands(now);
      var cost = performance.now() - now;
      nextDetect = now + Math.max(40, cost * 1.8);   // slower tablets check less often
    } else {
      lastFrame = video.currentTime;
      detectMotion();
    }
  }

  // call once per screen frame, after the game update
  function endFrame() {
    for (var id in touches) {
      var t = touches[id];
      if (t.up) delete touches[id]; else { t.px = t.x; t.py = t.y; }
    }
  }

  function pointers() {
    var list = mode() === 'hand' ? hands.slice() : [];
    for (var id in touches) list.push(touches[id]);
    return list;
  }

  function segmentDistance(x, y, p) {
    var dx = p.x - p.px, dy = p.y - p.py, len = dx * dx + dy * dy;
    var k = len ? Math.max(0, Math.min(1, ((x - p.px) * dx + (y - p.py) * dy) / len)) : 0;
    return Math.hypot(x - p.px - k * dx, y - p.py - k * dy);
  }

  // share of moving pixels inside a screen rectangle
  function motionIn(x, y, w, h) {
    var x1 = Math.max(0, Math.floor((x - view.x) / view.w * MW));
    var x2 = Math.min(MW, Math.ceil((x + w - view.x) / view.w * MW));
    var y1 = Math.max(0, Math.floor((y - view.y) / view.h * MH));
    var y2 = Math.min(MH, Math.ceil((y + h - view.y) / view.h * MH));
    var hit = 0, total = 0;
    for (var my = y1; my < y2; my++)
      for (var mx = x1; mx < x2; mx++) { hit += motion[my * MW + mx]; total++; }
    return total ? hit / total : 0;
  }

  // did the player touch a circle? minSpeed is in screen heights per second
  function hit(x, y, r, minSpeed) {
    var list = pointers();
    for (var i = 0; i < list.length; i++)
      if (list[i].speed >= (minSpeed || 0) && segmentDistance(x, y, list[i]) <= r) return true;
    return mode() === 'motion' && motionIn(x - r, y - r, r * 2, r * 2) > CONFIG.hitAmount;
  }

  // is the player hovering over a rectangle?
  function over(b) {
    var inside = pointers().some(function (p) {
      return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    });
    return inside || (mode() === 'motion' && motionIn(b.x, b.y, b.w, b.h) > 0.07);
  }

  // horizontal position of the player, or null if nothing is detected
  function paddleX() {
    for (var id in touches) return touches[id].x;
    if (mode() === 'hand') return hands.length ? hands[0].x : null;
    if (mode() === 'motion') {
      var sum = 0, count = 0;
      for (var i = 0; i < motion.length; i++) if (motion[i]) { sum += i % MW; count++; }
      if (count < 25) return null;
      var nx = 0.5 + (sum / count / MW - 0.5) * CONFIG.reach * 1.3;
      return clamp(view.x + view.w * nx, screenW);
    }
    return null;
  }

  // is the player's hand (or movement) above this height, or flicking upwards?
  function raised(lineY) {
    var up = pointers().some(function (p) { return p.y < lineY || p.py - p.y > screenH * 0.12; });
    return up || (mode() === 'motion' && motionIn(0, 0, screenW, lineY) > 0.06);
  }

  // left/right position used for lanes; ignores a hand that is raised to jump
  function laneX(lineY) {
    var low = pointers().filter(function (p) { return p.y >= lineY; });
    if (low.length) return low[0].x;
    return mode() === 'motion' && !raised(lineY) ? paddleX() : null;
  }

  function touchStart(id, x, y) { touches[id] = { x: x, y: y, px: x, py: y, speed: 0 }; }
  function touchMove(id, x, y) { if (touches[id]) { touches[id].x = x; touches[id].y = y; } }
  function touchEnd(id) { if (touches[id]) touches[id].up = true; }

  return {
    startCamera: startCamera, loadTracker: loadTracker, resize: resize, drawCamera: drawCamera,
    update: update, endFrame: endFrame, pointers: pointers, hit: hit, over: over, paddleX: paddleX,
    raised: raised, laneX: laneX,
    useBody: useBody, body: body, drawPreview: drawPreview, poseState: function () { return poseStatus; },
    touchStart: touchStart, touchMove: touchMove, touchEnd: touchEnd, setHands: setHands,
    mode: mode, problem: function () { return problem; },
    hasTracker: function () { return !!tracker; },
    toggleMode: function () { preferHand = !preferHand; previous = null; motion.fill(0); }
  };
})();
