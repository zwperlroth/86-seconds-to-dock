# 86 Seconds to Dock

A plain HTML, CSS, JavaScript, and Canvas flight prototype for Rice COMP 101.
This first milestone contains only flight: no astronauts, docking, or oxygen countdown.

## Run locally

From this folder, run `python3 -m http.server 8000`, then open http://localhost:8000.
No build or dependencies required. All asset imports are relative for future GitHub Pages hosting.

## Controls

- Left / Right: rotate the nose.
- Hold Up: thrust; release to coast without drag.
- P: pause / resume. Switching tabs or windows also pauses.
- Restart flight: reset after leaving the boundary (also available while paused).

The circular hull has radius 10 world units. Its forward pointer marks the nose.
Any part of the circular hull crossing the rectangle ends the run.
Velocity and acceleration directions use 0° right, 90° down, 180° left, 270° up;
zero vectors have no direction (—). Fuel burns only under thrust. Oxygen stays at 100%.
To brake, face against your velocity and thrust. There is no speed cap or automatic braking.

## Physics and verification

Tuning constants are together in `physics.js`. The game uses a 120 Hz fixed timestep,
independent of render frequency. Frames longer than 0.25 seconds are capped to avoid
large jumps after browser stalls. Pausing preserves velocity, position, fuel, and heading;
resume requires fresh control input. Restart resets the complete state and input.

Run `node --test` (Node 18+) for physics regression tests.
Manual test: hold Up while initially facing right, release Up, hold Left for one second.
The ship should face left while still drifting right. Apply Up to reduce rightward speed.
Press P to freeze the run and P again to continue. Fly across the boundary and select Restart flight.
