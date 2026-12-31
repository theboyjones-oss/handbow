# Handbow

An archery game for Android where the phone is the bow. Hold it at arm's length, grab the string in front of the selfie camera, pull your hand back, and open your fingers to shoot. Six rounds: a still target or one rolling side to side, each at 10, 25 and 50 metres. Play alone, against one of eleven opponents, or in a knockout World Championship. Set in an autumn mountain clearing at golden hour.

**Download the latest version:** https://github.com/theboyjones-oss/handbow/releases/latest/download/Handbow.apk

The camera picture is only ever looked at on the phone. The app refuses every outside web address.

## What is where

- `www/js/hand.js`: turns 21 hand points into grab, pull and release, and an optional pull measurement. A fist, a hook or a pinch all count as grabbing. No screen code
- `www/js/tracker.js`, `www/js/worker.js`: the selfie camera and Google's hand tracker, running off the main thread
- `www/js/mover.js`: where the rolling target is
- `www/js/archers.js`: the eleven opponents, drawn and animated
- `www/js/cup.js`: how steady each opponent is, and the World Championship: the draw, the rounds and who goes through
- `www/js/wind.js`: the breeze, 8 mph at most
- `www/js/scene.js`: the range, bow, arrow flight, and the player's hand as a leather glove
- `www/art`: the pictures and materials it uses
- `art/range.py`: builds the range in Blender and renders it (needs `pip install bpy`). `art/textures.py`: wood, leather, feather, cloth. `art/glove.py`: the glove. `art/mover.py`: the trolley, track, wheel and shadow. `art/finish.py`: final grade
- `www/js/main.js`: aiming, scoring, screens and options
- `www/js/sound.js`: all sounds, made on the spot
- `www/vision`: Google's hand tracker (MediaPipe) and its two hand models
- `app/`: the Android app
- `tests/string.mjs`: thousands of made-up shots. `tests/wind.mjs`, `tests/windy.py`: the breeze and how far it moves an arrow. `tests/moving.py`: leading the rolling target. `tests/dist.py`: a round at every distance. `tests/cup.mjs`: thousands of championships, to check the draw and your chances. `tests/versus.py`, `tests/cupplay.py`, `tests/handversus.py`: matches and a whole championship. `tests/faults.py`: awkward moments that once went wrong, such as leaving the app or losing the camera mid-round. `tests/foeaim.py`: opponents' arrows land where meant. `tests/hand.py`: a full game played from a filmed hand, made by `tests/film.py`. `tests/grips.py`: the same with six different ways of closing a hand

`build.sh 2 0.2` bundles `www` and makes a signed `Handbow.apk` with version code 2, version 0.2. Pushing a new `Handbow.apk` to `main` publishes it as a release. It needs npm packages `three@0.188 esbuild @mediapipe/tasks-vision@1.5.0` in `node_modules`.

The signing key is private and must never be added here: anyone holding it could publish fake updates.
