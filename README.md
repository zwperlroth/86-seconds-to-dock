# 86 Seconds to Dock

An orbital rescue game built with plain HTML, CSS, JavaScript, and Canvas. Bring drifting astronauts through your nose hatch, then return them to the rotating station before oxygen runs out.

## Play locally

From the project directory, run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000/). The game uses relative paths and requires no dependencies or build step.

| Key | Action |
| --- | --- |
| Left / Right | Rotate the ship |
| Up | Thrust along the nose |
| Space | Fire a rescue tether |
| P | Pause or resume |
| R | Retry the same layout and orientation, or repeat the tutorial |

The game opens on the cover of the rescue flight manual. Choose **Open Instruction Manual** for a short illustrated guide, or start a flight directly from the cover. **Launch Mission** starts the oxygen clock immediately. **New Mission** chooses one of four hand-designed layouts and a random quarter turn. Ships, astronauts, debris, velocities, and the docking opening rotate together. **Retry This Layout** restores the same starting state, including full tanks and empty seats.

- **Shared drift** — the astronauts travel together.
- **Drifting apart** — the astronauts separate as you approach.
- **Crossing debris** — a fragment crosses the direct route to the crew.
- **Outbound survivor** — the second astronaut drifts away from the station.

Choose **TUTORIAL** for one astronaut, unlimited fuel and oxygen, a rotating port, and a clear flight area. The prompts respond to what your ship does. Build a little speed, release thrust to coast, turn against your velocity and thrust to brake, then match drift, latch, and dock. Use **Skip Tutorial** to launch a timed mission or **Repeat Tutorial** to start the lesson again.

The astronauts spawn with at least 250 units of clear space between their suits. The tether reaches 86.25 units (three ship lengths) beyond the nose. Match the astronaut’s velocity to latch at up to 18 units/s of relative speed. A missed shot retracts automatically.

The ship’s travel arrow points to its predicted position three seconds ahead. Dotted tracks show where the astronauts will drift in the same time. The amber marker at the striped port shows its predicted position after three seconds of station rotation. The velocity heading is measured clockwise from right. The speed line reaches its center notch at 18 u/s and gains less length per unit at higher speeds. For a latch or docking, the 18 u/s limit applies relative to the suit or port.

## Return to the station

Approach the striped opening nose-first. Bring the entire circular hull through the opening within 25° of the inward direction and at most 18 units/s relative to the port. Turn against your drift and thrust to slow down. A gentle misalignment bounces you away for another try. A fast station impact, debris strike, boundary crossing, empty oxygen tank, or loss of both astronauts ends the mission.

Every mission has 86 seconds of oxygen, regardless of crew aboard. The mission clock turns amber at 30 seconds and pulses red in the final ten. Pausing freezes the countdown. A full fuel tank provides 12.5 seconds of thrust. Coasting and turning are free. With an empty fuel tank you can coast, turn, and fire the tether.

Dock with one survivor for **Rescue** or both for **Full Rescue**. Docking with empty seats ends the mission unsuccessfully. Flight stops immediately at the end of a run. The report appears one second later with the reason, crew returned, and remaining oxygen and fuel.

## Flight instruments and sound

The port approach instrument reports speed relative to the moving opening. It tells you when to brake, center your hull, turn inward, or coast through. A missed shot and an overspeed contact have separate messages.

A fatal hull collision with an astronaut sends a brief spray of red droplets along the impact direction. A debris strike or high-speed station impact sends the capsule’s panels, engine and nose hatch tumbling apart.

The ship has a four-frame exhaust animation at 12 fps. Engine rumble follows thrust, the tether clicks on contact with a successful latch, and a two-note chirp marks boarding. In timed missions a warning ticks once per remaining second from ten through one.

The timed mission plays an original synth score that reaches its first peak at half oxygen. A new bass rhythm and synth-brass fanfare build to octave blasts and snare rolls in the final ten seconds. Pausing preserves the playback position. Retry starts the score from its first bar. When oxygen reaches zero, a descending brass phrase resolves into a low minor chord that rings out over the mission report. The tutorial loops the quiet opening four bars at a steady intensity. The title has button sounds only. Flight effects play in both modes. Use the **Sound** control to mute or restore output.

## Verify

Run `node --test` with Node 18 or newer. Tests cover inertial flight, tether and hull contact, the fixed oxygen clock, moving-port docking, hazards, all sixteen layout/orientation combinations, exact retries, paused state, and full tutorial and rescue flights using ordinary inputs. Physics runs in fixed 1/120-second steps. Tuning constants are in `physics.js`.
