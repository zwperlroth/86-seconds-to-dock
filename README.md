# 86 Seconds to Dock

A single timed orbital rescue mission for Rice COMP 101, built with plain HTML, CSS, JavaScript, and Canvas. Bring drifting astronauts through your nose hatch, then return them to the rotating station before oxygen runs out.

## Play locally

From the project directory, run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000/). The game uses relative paths and requires no dependencies or build step.

| Key | Action |
| --- | --- |
| Left / Right | Rotate the ship |
| Up | Thrust along the nose |
| Space | Fire a rescue tether |
| P | Pause or resume |
| R | Reset the mission to standby |

Your first flight input starts the clock. Press Space at the default start to fire at the nearest astronaut. Wait for the seat to fill, then rotate toward the other astronaut. The tether can extend 75 units. Match the astronaut’s velocity to latch at up to 18 units/s of relative speed. A missed shot retracts automatically.

The hollow markers show the ship’s and astronauts’ predicted coasting positions three seconds ahead. The amber marker at the striped port shows its predicted position after three seconds of station rotation. Velocity and acceleration headings are measured clockwise from right.

## Return to the station

Approach the striped opening nose-first. Bring the entire circular hull through the opening within 25° of the inward direction and at most 18 units/s relative to the port. Turn against your drift and thrust to slow down. A gentle misalignment bounces you away for another try. A fast station impact, debris strike, boundary crossing, empty oxygen tank, or loss of both astronauts ends the mission.

The tank starts with 86 oxygen units. It drains at 1 unit/s alone, 1.15 with one aboard, and 1.30 with both. The HUD shows percent full and the estimated seconds at the current rate. At 46 units, boarding the first astronaut changes the estimate from 46 to 40 seconds. Fuel burns only under thrust. With an empty fuel tank you can coast, turn, and fire the tether.

Dock with one survivor for **Rescue** or both for **Full Rescue**. Docking with empty seats ends the mission unsuccessfully. The report records the reason, crew returned, and remaining oxygen and fuel.

## Verify

Run `node --test` with Node 18 or newer. Tests cover inertial flight, tether and hull contact, oxygen rates, moving-port docking, hazards, and a full two-person rescue from the default starting state using ordinary flight inputs. Physics runs in fixed 1/120-second steps. Tuning constants are in `physics.js`.
