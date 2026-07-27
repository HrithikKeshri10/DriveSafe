import { Sample } from './detector';
import { EventType } from './events';
import { now } from './format';

/** Simulated stream cadence — 25 Hz, slightly faster than the real 20 Hz feed. */
const STEP_MS = 40;

type PartialSample = Omit<Sample, 't'>;

const ZERO: PartialSample = { ax: 0, ay: 0, az: 0, rx: 0, ry: 0, rz: 0 };

const noise = (amp: number) => (Math.random() - 0.5) * amp;

/**
 * Synthetic sensor source. It does not fake events — it fakes *motion*, and the
 * real detection pipeline decides whether that motion trips a threshold.
 */
export class Simulator {
  private queue: PartialSample[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastTick = 0;
  private demoTimer: ReturnType<typeof setTimeout> | null = null;

  start(onSample: (s: Sample) => void) {
    this.stop();
    this.lastTick = now();
    this.timer = setInterval(() => {
      const t = now();
      // Catch up if the JS thread was busy, so a stall doesn't shorten the burst.
      let steps = Math.max(1, Math.min(50, Math.round((t - this.lastTick) / STEP_MS)));
      this.lastTick = t;
      while (steps-- > 0) {
        const at = t - steps * STEP_MS;
        const queued = this.queue.shift();
        onSample(
          queued
            ? { t: at, ...queued }
            : // Idle cruise: gentle road noise, well under every threshold.
              {
                t: at,
                ax: noise(0.7),
                ay: noise(0.7),
                az: noise(0.7),
                rx: noise(10),
                ry: noise(10),
                rz: noise(10),
              }
        );
      }
    }, STEP_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stopAutoDemo();
    this.queue = [];
  }

  get running() {
    return this.timer !== null;
  }

  /** Queues a burst of motion shaped like the given maneuver. */
  inject(type: EventType) {
    const push = (ms: number, make: (i: number) => PartialSample) => {
      for (let i = 0; i < Math.round(ms / STEP_MS); i++) this.queue.push(make(i));
    };

    switch (type) {
      case 'brake':
        push(700, () => ({ ...ZERO, ay: -5.5 + noise(1), ax: noise(1), rx: noise(15) }));
        break;
      case 'accel':
        push(700, () => ({ ...ZERO, ay: 4.6 + noise(1), ax: noise(1), rx: noise(15) }));
        break;
      case 'turn': {
        const dir = Math.random() > 0.5 ? 1 : -1;
        push(800, () => ({ ...ZERO, ax: dir * (5.4 + noise(1)), ay: noise(1), ry: dir * 30 }));
        break;
      }
      case 'steer':
        // Swerve: yaw hard one way, settle, then hard back the other way.
        push(320, () => ({ ...ZERO, rz: 165 + noise(20), ax: 2.5 }));
        push(140, () => ({ ...ZERO }));
        push(320, () => ({ ...ZERO, rz: -165 + noise(20), ax: -2.5 }));
        break;
      case 'movement':
        // A loose phone rattles rather than pushes: the sign flips every sample, so |a|
        // stays high enough to clear the RMS threshold while the EMA-smoothed axes hover
        // near zero and leave the brake/accel/turn detectors alone.
        push(1400, (i) => {
          const dir = i % 2 ? 1 : -1;
          return {
            ...ZERO,
            ax: dir * (12 + noise(4)),
            ay: -dir * (12 + noise(4)),
            az: dir * (12 + noise(4)),
            rx: noise(40),
            ry: noise(40),
          };
        });
        break;
      case 'handling':
        push(1000, () => ({
          ...ZERO,
          rx: 85 + noise(20),
          ry: 80 + noise(20),
          rz: noise(30),
          ax: noise(4),
          ay: noise(4),
          az: noise(4),
        }));
        break;
    }
  }

  /** Fires a random maneuver every 4.5–8.5 s so the demo runs hands-free. */
  startAutoDemo(pick: () => EventType) {
    this.stopAutoDemo();
    const schedule = () => {
      this.demoTimer = setTimeout(
        () => {
          if (!this.running) return;
          this.inject(pick());
          schedule();
        },
        4500 + Math.random() * 4000
      );
    };
    schedule();
  }

  stopAutoDemo() {
    if (this.demoTimer) clearTimeout(this.demoTimer);
    this.demoTimer = null;
  }
}
