# DriveSafe

Turning phone motion sensors into a live driver-safety score.

DriveSafe records a driving session, streams the device's motion sensors at 20 Hz through a
detection pipeline, flags risky events as they happen, and scores the drive out of 100 with a
safety rating and coaching feedback.

- **Repository:** https://github.com/HrithikKeshri10/DriveSafe
- **Demo video:** https://drive.google.com/file/d/1uT_uUgiIoqn2nO8Z8ChDEeziylaaUN10/view?usp=sharing

## Project overview

Every sensor sample runs through the same pipeline — **smooth → sustain → cooldown**. A signal has
to exceed its threshold *and* hold it for a required duration before an event fires, after which
that event type enters a cooldown so a single maneuver is never counted twice. Six event types are
detected; each deducts points from a starting score of 100.

The app has five screens:

| Screen | What it does |
| --- | --- |
| **Drive** | Sensor availability, simulation toggle, last drive, Start Drive |
| **Live Drive** | Full-screen recording view — live score, g-force pad, rolling acceleration trace, raw readouts for all four sensors, live event feed |
| **Summary** | Score ring, safety rating, duration, total events, event breakdown, timeline, coaching |
| **History** | Every stored drive with score deltas, plus average and best |
| **Thresholds** | Every detection rule with its live threshold values, sensitivity control, scoring model, assumptions, performance notes |

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Expo SDK 55, React Native 0.83, React 19.2 |
| Language | TypeScript (strict) |
| Navigation | expo-router (file-based, typed routes) |
| Sensors | expo-sensors |
| Storage | @react-native-async-storage/async-storage |
| Graphics | react-native-svg (score ring, acceleration chart, g-force pad), expo-linear-gradient |
| Animation | react-native-reanimated |
| Fonts | @expo-google-fonts/space-grotesk |
| Tooling | ESLint (eslint-config-expo) |

## Sensors used

All four are subscribed for the duration of a drive and torn down when it ends.

| Sensor | Native units | Role |
| --- | --- | --- |
| **Device Motion** | m/s² (gravity excluded), °/s | Primary detection source — the fused stream the pipeline runs on |
| **Accelerometer** | g (gravity included) | Raw live readout; **becomes the detection source** (fused with the gyroscope) if Device Motion is unavailable |
| **Gyroscope** | rad/s | Raw live readout; supplies rotation rate to the fallback detection path |
| **Magnetometer** *(optional)* | µT | Raw live readout only — not used for detection |

Availability is probed with `isAvailableAsync()` on launch and shown on the Drive screen. Each
subscription is guarded individually, so one unsupported sensor cannot take down the drive.

### Sensor lifecycle

Subscriptions are created in `startDrive()` and removed in `teardown()`, which runs on **End
Drive**, on switching to simulation, and on screen unmount (the Android back button). Every handle
is collected in one array so teardown cannot miss one.

### Permissions

`DeviceMotion.requestPermissionsAsync()` does **not** request what the sensor actually needs: on
iOS it asks for `CMPedometer` (*Motion & Fitness*), on Android for `ACTIVITY_RECOGNITION`. Both are
activity/step-counting permissions. The motion stream itself starts on `OnStartObserving` with no
permission check at all.

So the app requests the permission — it is a genuine gate on mobile web — but never blocks on the
answer. A 2.5 s no-data watchdog is the source of truth: if samples flow, the drive proceeds; if
they don't, the drive screen offers a one-tap switch to Simulation mode.

## Event detection strategy

Detection is deliberately isolated in `src/engine/detector.ts` — plain TypeScript with no React and
no sensor imports. Real samples and simulated bursts both enter through `processSample()`, so the
two paths cannot drift apart.

Each sample is:

1. **Smoothed** — an exponential moving average (α = 0.25) on the lateral and longitudinal axes.
   Heavier smoothing would blunt a real 250 ms brake; lighter would fire on road noise.
2. **Sustained** — the condition must hold for a minimum duration, accumulated in milliseconds so
   the rule is sample-rate independent. `dt` is capped at 100 ms so a stalled sensor cannot satisfy
   a window in one sample.
3. **Cooled down** — after firing, that event type is suppressed for a fixed period.

Two rules need more than a threshold:

- **Aggressive steering** looks for a *swerve*: two yaw-rate spikes of opposite sign within 1.5 s.
- **Excessive movement** uses the RMS deviation of total acceleration magnitude over a 1.2 s rolling
  window, which separates a rattling phone from a steady directional force.

**Phone handling suppresses the other five** while active. Picking a phone up looks like braking,
turning and swerving all at once, so counting them together would multi-penalize one action.

## Threshold values

At **Normal** sensitivity. The in-app Thresholds screen shows these live and recalculates them when
sensitivity changes (**Lenient** ×1.25, **Strict** ×0.8).

| Event | Signal | Rule | Cooldown | Penalty |
| --- | --- | --- | --- | --- |
| Harsh Braking | Smoothed longitudinal accel | `aᵧ < −3.5 m/s²` for 250 ms | 4 s | −5 |
| Harsh Acceleration | Smoothed longitudinal accel | `aᵧ > +3.0 m/s²` for 250 ms | 4 s | −5 |
| Sharp Turn | Smoothed lateral accel | `\|aₓ\| > 4.0 m/s²` for 300 ms | 4 s | −3 |
| Aggressive Steering | Gyroscope yaw rate | two opposite-sign spikes `> 120 °/s` within 1.5 s | 5 s | −4 |
| Excessive Movement | RMS deviation of `\|a\|` over 1.2 s | `RMS > 5.0 m/s²` for 900 ms | 10 s | −2 |
| Phone Handling | Total gyro rotation `√(α²+β²+γ²)` | `> 80 °/s` for 700 ms | 8 s | −10 |

These thresholds were tuned by hand. Each maneuver can be injected through **Simulation mode**,
which runs the exact same `processSample` pipeline as real sensor data, so a rule can be exercised
repeatably without driving. There is no automated test suite yet — the detector is deliberately
isolated and React-free, which makes one straightforward to add.

## Driving score calculation

```
score = 100
for each detected event:
    score = max(0, score − penalty)
```

The score updates live during the drive and is stored with the session at the end.

| Score | Rating |
| --- | --- |
| 90–100 | Excellent |
| 75–89 | Good |
| 60–74 | Fair |
| 40–59 | Risky |
| 0–39 | Dangerous |

The summary also compares the drive against the average of all previous drives
("3 pts above your 87-pt average") and generates coaching lines from the event mix, ordered by how
much each behaviour cost.

## How to run locally

Requires Node 18+ and the Expo Go app (or a development build).

```bash
git clone https://github.com/HrithikKeshri10/DriveSafe.git
```

```bash
cd DriveSafe && npm install
```

```bash
npx expo start
```

Then press `i` for iOS, `a` for Android, or `w` for web — or scan the QR code with Expo Go.

**Real sensors need a physical device.** Simulators, emulators and desktop browsers expose no motion
hardware; the app detects that and starts in **Simulation mode**, where each maneuver can be
injected by hand and runs through the identical detection pipeline. There's also an *Auto demo*
toggle that fires random maneuvers hands-free.

## Assumptions

- The phone is mounted in portrait with its top toward the front of the car, so accelerometer Y ≈
  longitudinal (braking/acceleration) and X ≈ lateral (turns). Production telematics fuse device
  orientation to rotate readings into the vehicle frame; that is out of scope here.
- Gravity-excluded linear acceleration is used when the platform supplies it; otherwise gravity is
  estimated with a low-pass filter (α = 0.92) and subtracted.
- Real and simulated data run through the exact same pipeline — simulation only replaces the sensor
  source, never the detection logic.
- GPS is intentionally not used, so speed context, route replay and heatmaps are out of scope.
- Thresholds are tuned for ordinary passenger-car driving, not motorsport or off-road.

## Performance and battery

- Sensor callbacks never touch React state. They write into the detector and a plain object; a
  separate timer publishes a snapshot to the UI at a configurable rate (default 4 Hz, adjustable
  2–10 Hz on the Thresholds screen).
- State is split into two independently-subscribable slices — `meta` (changes on user action) and
  `live` (changes on the UI clock) — so the 20 Hz stream re-renders only views that show telemetry.
- Rolling buffers are capped (1.2 s stats window, 190-sample chart), so memory stays flat on long
  drives.
- Sensors run at 20 Hz rather than the maximum available rate.
- All listeners and timers are removed when the drive ends or the screen unmounts.

## Project structure

```
src/
  engine/      detector, simulator, scoring, event config, formatting — no React
  store/       drive lifecycle, sensor subscriptions, persistence
  components/  screen shell, UI kit, SVG visuals (chart, ring, g-force pad), tab bar
  app/         expo-router screens
  theme.ts     dark palette, spacing/radius/type tokens
```

## Stretch goals

| Goal | Status |
| --- | --- |
| Event Timeline | Done — plotted on the summary against drive duration |
| Historical drive comparison | Done — per-drive deltas in History, and vs-average on the summary |
| AI-generated driving feedback | Partial — coaching is rule-based heuristics, not a model |
| Route Replay | Not done — needs GPS, deliberately out of scope |
| Event Heatmap | Not done — needs GPS |
