# 86 Seconds to Dock

An orbital rescue game for Rice COMP 101, built with plain HTML, CSS, JavaScript, and Canvas. Bring drifting astronauts through your nose hatch, then return them to the rotating station before oxygen runs out.

## Play locally

From the project directory, run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000/). The game uses relative paths and requires no dependencies or build step.

| Key | Action |
| --- | --- |
| Left / Right | Rotate the ship |
| Up | Thrust along the nose |
| Space | Fire a rescue tether |
| P | Pause or resume |
| R | Retry the same layout and orientation, or repeat practice |

The game opens on the cover of the rescue flight manual. Choose **Open Instruction Manual** for a short illustrated guide, or start a flight directly from the cover. **Launch Mission** starts the oxygen clock immediately. **New Mission** chooses one of four hand-designed layouts and a random quarter turn. Ships, astronauts, debris, velocities, and the docking opening rotate together. **Retry This Layout** restores the same starting state, including full tanks and empty seats.

- **Shared drift** — the astronauts travel together.
- **Drifting apart** — the astronauts separate as you approach.
- **Crossing debris** — a fragment crosses the direct route to the crew.
- **Outbound survivor** — the second astronaut drifts away from the station.

Choose **Practice** for one astronaut, unlimited oxygen, a rotating port, and a clear flight area. The prompts respond to what your ship does. Build a little speed, release thrust to coast, turn against your velocity and thrust to brake, then match drift, latch, and dock. Use **Skip Practice** to launch a timed mission or **Repeat Practice** to start the lesson again.

The tether reaches 75 units. Match the astronaut’s velocity to latch at up to 18 units/s of relative speed. A missed shot retracts automatically.

The hollow markers show the ship’s and astronauts’ predicted coasting positions three seconds ahead. The amber marker at the striped port shows its predicted position after three seconds of station rotation. Velocity and acceleration headings are measured clockwise from right.

## Return to the station

Approach the striped opening nose-first. Bring the entire circular hull through the opening within 25° of the inward direction and at most 18 units/s relative to the port. Turn against your drift and thrust to slow down. A gentle misalignment bounces you away for another try. A fast station impact, debris strike, boundary crossing, empty oxygen tank, or loss of both astronauts ends the mission.

The tank starts with 86 oxygen units. It drains at 1 unit/s alone, 1.15 with one aboard, and 1.30 with both. The HUD shows percent full and the estimated seconds at the current rate. At 46 units, boarding the first astronaut changes the estimate from 46 to 40 seconds. Fuel burns only under thrust. With an empty fuel tank you can coast, turn, and fire the tether.

Dock with one survivor for **Rescue** or both for **Full Rescue**. Docking with empty seats ends the mission unsuccessfully. The report records the reason, crew returned, and remaining oxygen and fuel.

## Flight instruments and sound

The port approach instrument reports speed relative to the moving opening. It tells you when to brake, center your hull, turn inward, or coast through. A missed shot and an overspeed contact have separate messages.

The ship has a four-frame exhaust animation at 12 fps. Engine rumble follows thrust, the tether clicks on contact with a successful latch, and a two-note chirp marks boarding. In timed missions a warning ticks once per remaining estimated second from ten through one.

The timed mission plays an original 16-bar synth score at 96 BPM. Pausing preserves the playback position. Retry starts the score from its first bar. The title is silent and practice uses flight effects only. Use the **Sound** control to mute or restore output.

## Verify

Run `node --test` with Node 18 or newer. Tests cover inertial flight, tether and hull contact, oxygen rates, moving-port docking, hazards, all sixteen layout/orientation combinations, exact retries, paused state, and full practice and rescue flights using ordinary inputs. Physics runs in fixed 1/120-second steps. Tuning constants are in `physics.js`.
