// ===== SETTINGS: change these to tune the console =====
var CONFIG = {
  holdSeconds: 1.5,      // hold your hand on a button this long to select it
  roundSeconds: 60,      // length of Balloon Pop and Fruit Slash
  reach: 1.3,            // above 1 = smaller hand movements reach the screen edges

  // simple motion mode (used when hand tracking is off or unavailable)
  pixelChange: 30,       // lower = detects smaller changes
  hitAmount: 0.18,       // share of an object's area that must move

  // hand tracking (Google MediaPipe)
  mediapipe: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',
  handModel: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  poseModel: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  loadTimeoutSeconds: 30
};
