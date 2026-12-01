# 86 Seconds to Dock

A plain HTML, CSS, JavaScript, and Canvas flight prototype for Rice COMP 101.
Practice intercepting one drifting astronaut and bringing them aboard with a nose-mounted tether. Oxygen stays full throughout practice.

## Run locally

From this folder, run `python3 -m http.server 8000`, then open http://localhost:8000.
No build or dependencies required. All asset imports are relative for future GitHub Pages hosting.

## Controls

- Left / Right: rotate the nose.
- Hold Up: thrust; release to coast without drag.
- P: pause / resume. Switching tabs or windows also pauses.
- Space: fire from the nose. A missed shot retracts before the next shot.
- R: instantly reset the same practice encounter.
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
Press R and immediately tap Space for a repeatable first pickup. The astronaut starts 40 units
ahead and drifts right at 2 units/s. Watch the astronaut reel to the hatch and the seat fill on arrival.
Try resetting and turning away before firing to see a miss. The dotted tracks and hollow rings
show where each freely coasting body will be in three seconds at its current velocity.

Each ship length is 25 units from stern to nose. The tether reaches 75 units beyond the hatch.
The moving tip must touch the astronaut. Latching depends on the difference between their
velocity vectors. A fast approach releases the tether. Direct hull contact has a separate
collision check and can nudge or kill the astronaut.
