# Wave Console

Turn an old tablet into a motion game console. It runs in the browser and uses the front camera.

## Games
| Game | How to play |
|---|---|
| Balloon Pop | Wave to pop balloons |
| Fruit Slash | Swipe fruit, avoid bombs |
| Air Rally | Move your hand left and right; first to 5 wins |
| Park Dash | Raise your hand above the line to jump; move left or right to change lane. Jump over logs, avoid rocks |
| Sky Hopper | Move your hand left and right to steer. Bounce up platforms, stomp monsters, watch for breaking platforms. Springs launch higher |
| Sky Dash | Raise your hand to jump, move to change lane. Grab rings, bounce on springs, jump over crabs and gaps. 10 rings in a row = boost |
| Temple Escape | Full body: jump over fire, duck under beams, step left or right past pillars |

For Temple Escape, stand 2 to 3 metres away with head and shoulders visible, and keep still until it reaches 100%. Clear the floor around you and supervise children. Thresholds are at the top of `js/games/temple.js`.

## Controls
- **Hand:** your index fingertip is the pointer. Hold it on a button to select.
- **Motion:** simple movement detection, lighter for slow tablets. Used automatically if hand tracking cannot load; you can also switch in the menu.
- **Touch:** always works, including without a camera.

## Put it online with GitHub Pages
1. Create a new **public** repository on GitHub, for example `wave-console`.
2. Choose **Add file > Upload files**. Unzip this project on your computer, then drag in everything *inside* the folder, so `index.html` is at the top level. Commit.
3. Open **Settings > Pages**. Under *Build and deployment* choose **Deploy from a branch**, then `main` and `/ (root)`. Save.
4. After a few minutes open `https://YOUR-USERNAME.github.io/wave-console/` on the tablet.
5. Tap **Start** and allow the camera. In the browser menu, **Add to Home screen** gives you a console-like shortcut.

## Tune it
Edit `js/config.js` for timing, sensitivity and reach.

## Add your own game
Copy `js/games/balloons.js`, change `id` and `name`, and add a `<script>` line for it in `index.html`.
A game needs `start`, `update`, `draw`, `hud`, plus `score` and `over`.
Useful inputs: `Input.hit(x, y, radius, minSpeed)` and `Input.paddleX()`.
The menu fits about 6 games; more would need a second page.

## Privacy and requirements
- The game code does not record or upload camera video; processing happens in the browser.
- Needs HTTPS and a reasonably modern browser.
- Needs internet to load: hand tracking is downloaded from jsDelivr and Google's model storage.

## Credits and licence
Code: MIT (see `LICENSE`).
Hand tracking: [MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google, Apache 2.0. See its [privacy notice](https://goo.gle/mediapipe-privacy).
