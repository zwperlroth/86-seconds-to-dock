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

**Launch Mission** opens the Mission Roster. Selecting a level starts the flight. The level’s music begins with the sector survey and continues into flight. Press Enter to skip the survey. You start with the full 86 seconds of oxygen either way. In the playtest all five entries are open. The sequential-release setting (`PLAYTEST = false` in `campaign.js`) unlocks each level after all preceding quotas have been met. The roster remembers the most crew actually returned in this browser, including partial rescues.

| Level | Crew to return | Thrust (u/s²) | Full burn time | Station speed |
| --- | --- | --- | --- | --- |
| First Contact | 1 of 1 | 35 | 12.5 s | Base |
| Rescue Pair | 2 of 2 | 35 | 12.5 s | Base |
| The Crossing | 2 of 2 | 55 | 10.5 s | +10% |
| Broken Orbit | 4 of 5 | 100 | 6.5 s | +30% |
| Long Range | 4 of 5 | 100 | 6.5 s | +30% |

Rescue Pair draws from four layouts with different astronaut and debris drifts. The Crossing has a moving stream of broken panels. Broken Orbit places five suits along an arc around the station. In every mission the survey zooms toward the station, then pans to the rescue vessel. The camera follows your ship while the navigation chart shows the route home. In Long Range the station has lost its stabilizers and drifts across the larger sector. Its projected course passes near the fifth survivor. You can dock with four or intercept the fifth first. You can fly past the starting sector and use the navigation chart to find the station again. Nearby stars move faster than the distant field. Every flight draws a quarter-turn orientation. **Retry This Layout** repeats the exact starting configuration.

Choose **TUTORIAL** for an untimed flight with one astronaut, unlimited propellant, and a gently drifting and rotating station. The survey and sector chart identify the vessel, suit, and station course. Follow the key diagrams at the top of the map to coast, brake, reel in the suit, and intercept the amber three-second port marker. Use **Skip Tutorial** to launch a timed mission or **Repeat Tutorial** to start the lesson again.

The astronauts spawn with at least 250 units of clear space between their suits. The tether reaches 86.25 units (three ship lengths) beyond the nose. Match the astronaut’s velocity to latch at up to 18 units/s of relative speed. A missed shot retracts automatically.

The ship’s travel arrow points to its predicted position three seconds ahead. Dotted tracks show where the astronauts will drift in the same time. The amber marker at the striped port shows its predicted position after three seconds of station rotation and, in Long Range, station drift. The velocity heading is measured clockwise from right. The speed line reaches its center notch at 18 u/s and gains less length per unit at higher speeds. For a latch or docking, the 18 u/s limit applies relative to the suit or port.

## Return to the station

Approach the striped opening nose-first. Bring the entire circular hull through the opening within 25° of the inward direction and at most 18 units/s relative to the port. Turn against your drift and thrust to slow down. A gentle misalignment bounces you away for another try. A fast station impact, debris strike, empty oxygen tank, or loss of every astronaut ends the mission.

Every mission has 86 seconds of oxygen, regardless of crew aboard. The mission clock turns amber at 30 seconds and pulses red in the final ten. Pausing freezes the countdown. Each roster entry lists the full tank’s burn time. Coasting and turning are free. With an empty fuel tank you can coast, turn, and fire the tether.

Docking with survivors earns **Rescue**, or **Full Rescue** when everyone returns. Meeting the listed quota clears the level and offers the next flight. Docking with empty seats ends the mission unsuccessfully. Flight stops immediately at the end of a run. The report appears one second later with the reason, crew returned, and remaining oxygen and fuel.

## Flight instruments and sound

The port approach instrument reports speed relative to the moving opening. It tells you when to brake, center your hull, turn inward, or coast through. A missed shot and an overspeed contact have separate messages.

A fatal hull collision with an astronaut sends a brief spray of red droplets along the impact direction. A debris strike or high-speed station impact sends the capsule’s panels, engine and nose hatch tumbling apart.

The ship has a four-frame exhaust animation at 12 fps. Engine rumble follows thrust, the tether clicks on contact with a successful latch, and a two-note chirp marks boarding. In timed missions a warning ticks once per remaining second from ten through one.

First Contact plays the original launch theme. The other four missions have stereo scores with distinct melodies. Rescue Pair trades a four-note tune between electric piano and reed. The Crossing sets a clipped melody against a syncopated bass figure. Broken Orbit uses a lilting G-minor theme and a string refrain. In Long Range, a distant bell and a horn answer each other, then join in a single melody. Each score builds toward the oxygen deadline and resolves with a short ending over the mission report. Pausing preserves playback position. Retry starts the score from its first bar. The tutorial loops the quiet opening four bars at a steady intensity. The title has button sounds only. Flight effects play in both modes. Use the **Sound** control to mute or restore output.

## Verify

Run `node --test` with Node 18 or newer. Tests cover inertial flight, tether and hull contact, the fixed oxygen clock, moving-port docking, hazards, campaign progress, layout orientations, exact retries, paused state, and full tutorial and rescue flights using ordinary inputs. Physics runs in fixed 1/120-second steps. Tuning constants are in `physics.js`.
